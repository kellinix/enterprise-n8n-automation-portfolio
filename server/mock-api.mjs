import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID,createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {catalog} from '../scripts/catalog.mjs';
import {loadFixture} from '../scripts/engine.mjs';
import {makeModel} from './model.mjs';
const projects=new Map(Object.entries(catalog).map(([folder,p])=>[p.slug,folder]));
const stable=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
const hash=v=>createHash('sha256').update(stable(v)).digest('hex');
const fail=(status,message)=>Object.assign(Error(message),{status});
const safeActionId=s=>typeof s==='string'&&s.length>0&&s.length<=1024&&!/[\r\n\0]/.test(s);
function obj(x){return !!x&&typeof x==='object'&&!Array.isArray(x);}
async function body(req){
 let size=0,parts=[];
 for await(const chunk of req){size+=chunk.length;if(size>2_000_000)throw fail(413,'Payload too large');parts.push(chunk);}
 try{return JSON.parse(Buffer.concat(parts).toString());}catch{throw fail(400,'Invalid JSON');}
}
export function createMockServer({dbPath=':memory:',model=makeModel()}={}){
 if(dbPath!==':memory:')fs.mkdirSync(path.dirname(dbPath),{recursive:true});
 const db=new DatabaseSync(dbPath);db.exec(fs.readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 const getState=project=>db.prepare('SELECT revision,state_json FROM project_state WHERE project=?').get(project);
 const commit=(project,data)=>{
  if(!obj(data)||data.project!==project||!safeActionId(data.run_id)||!Number.isSafeInteger(data.expected_revision)||data.expected_revision<0||!obj(data.state)||!obj(data.report)||!Array.isArray(data.actions)||data.actions.length>5000)throw fail(400,'Invalid commit envelope');
  const actions=new Set();
  for(const a of data.actions){if(!obj(a)||!safeActionId(a.id)||!safeActionId(a.type)||!obj(a.payload)||actions.has(a.id))throw fail(400,'Invalid or duplicate action in batch');actions.add(a.id);}
  const digest=hash(data),now=new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try{
   const existing=db.prepare('SELECT payload_hash,response_json FROM runs WHERE project=? AND run_id=?').get(project,data.run_id);
   if(existing){
    if(existing.payload_hash!==digest)throw fail(409,'Run ID reused with a different payload');
    db.exec('COMMIT');return {...JSON.parse(existing.response_json),replayed:true};
   }
   const rev=getState(project)?.revision??0;
   if(rev!==data.expected_revision)throw fail(409,'Stale state revision; fetch snapshot and re-evaluate');
   let queued=0,duplicate=0;
   const newActions=[];
   for(const a of data.actions){
    const fp=hash({type:a.type,payload:a.payload});
    const old=db.prepare('SELECT payload_hash FROM outbox WHERE project=? AND action_id=?').get(project,a.id);
    if(old){if(old.payload_hash!==fp)throw fail(409,'Action ID reused with a different payload: '+a.id);duplicate++;}
    else {newActions.push({...a,fp});queued++;}
   }
   const response={project,run_id:data.run_id,revision:rev+1,report:data.report,actions_queued:queued,actions_deduplicated:duplicate,replayed:false,status:'COMMITTED_SIMULATION'};
   db.prepare('INSERT INTO runs VALUES(?,?,?,?,?,?,?)').run(project,data.run_id,digest,rev+1,JSON.stringify(data.report),JSON.stringify(response),now);
   db.prepare('INSERT INTO project_state VALUES(?,?,?,?) ON CONFLICT(project) DO UPDATE SET revision=excluded.revision,state_json=excluded.state_json,updated_at=excluded.updated_at').run(project,rev+1,JSON.stringify(data.state),now);
   for(const a of newActions)db.prepare('INSERT INTO outbox(project,action_id,action_type,payload_json,payload_hash,run_id,created_at) VALUES(?,?,?,?,?,?,?)').run(project,a.id,a.type,JSON.stringify(a.payload),a.fp,data.run_id,now);
   db.exec('COMMIT');return response;
  }catch(e){db.exec('ROLLBACK');throw e;}
 };
 const server=http.createServer(async(req,res)=>{
  const send=(status,payload)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(payload));};
  try{
   const url=new URL(req.url,'http://localhost');
   if(req.method==='GET'&&url.pathname==='/health')return send(200,{status:'ok',mode:'local-simulation',projects:[...projects.keys()]});
   const [,version,project,route,...rest]=url.pathname.split('/');
   if(version!=='v1'||!projects.has(project)||rest.length)throw fail(404,'Unknown endpoint');
   const folder=projects.get(project);
   if(req.method==='GET'&&route==='input'){
    const input=loadFixture(folder),row=getState(project);
    return send(200,{project,run_id:randomUUID(),expected_revision:row?.revision??0,now:input.now,input,state:row?JSON.parse(row.state_json):{}});
   }
   if(req.method==='POST'&&route==='commit')return send(200,commit(project,await body(req)));
   if(req.method==='POST'&&route==='model')return send(200,await model(project,await body(req),folder));
   if(req.method==='GET'&&route==='outbox'){
    const rows=db.prepare('SELECT action_id,action_type,payload_json,run_id,status FROM outbox WHERE project=? ORDER BY created_at,action_id LIMIT 5000').all(project).map(({payload_json,...r})=>({...r,payload:JSON.parse(payload_json)}));
    return send(200,{project,actions:rows});
   }
   if(req.method==='GET'&&route==='runs'){
    const rows=db.prepare('SELECT run_id,revision,report_json,committed_at FROM runs WHERE project=? ORDER BY revision DESC LIMIT 100').all(project).map(({report_json,...r})=>({...r,report:JSON.parse(report_json)}));return send(200,{project,runs:rows});
   }
   throw fail(404,'Unknown endpoint');
  }catch(e){send(e.status??500,{error:e.status?e.message:'Internal mock service error'});}
 });
 server.on('close',()=>db.close());
 return server;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const port=Number(process.env.PORT||8787);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
 const server=createMockServer({dbPath:process.env.DB_PATH||'runtime/portfolio.db'});
 // Intentionally never bind 0.0.0.0 or expose this training server publicly.
 server.listen(port,'127.0.0.1',()=>console.log('Local portfolio mock API: http://127.0.0.1:'+port));
}
