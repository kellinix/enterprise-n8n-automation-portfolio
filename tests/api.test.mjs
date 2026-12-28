import test from 'node:test';
import assert from 'node:assert/strict';
import {createMockServer} from '../server/mock-api.mjs';
import {makeModel} from '../server/model.mjs';
import {catalog} from '../scripts/catalog.mjs';
import {execute,loadFixture} from '../scripts/engine.mjs';
async function withServer(fn){
 const server=createMockServer();
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{await fn(base);}finally{await new Promise(r=>server.close(r));}
}
async function json(base,route,opts={}){const r=await fetch(base+route,opts);return {status:r.status,body:await r.json()};}
const post=data=>({method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
for(const [folder,p] of Object.entries(catalog)){
 test(p.slug+' HTTP snapshot → exact Code-node engine → transactional persistence',()=>withServer(async base=>{
  const endpoint='/v1/'+p.slug;
  const snap=await json(base,endpoint+'/input');assert.equal(snap.status,200);assert.equal(snap.body.expected_revision,0);
  const outcome=execute(folder,snap.body);delete outcome.branch;
  const result=await json(base,endpoint+'/commit',post(outcome));assert.equal(result.status,200);assert.equal(result.body.actions_queued,outcome.actions.length);
  const replay=await json(base,endpoint+'/commit',post(outcome));assert.equal(replay.body.replayed,true);
  const runs=await json(base,endpoint+'/runs');assert.equal(runs.body.runs.length,1);
  const repeat=await json(base,endpoint+'/input');assert.equal(repeat.body.expected_revision,1);assert.deepEqual(repeat.body.state,outcome.state);
  const next=execute(folder,repeat.body);delete next.branch;
  const committed=await json(base,endpoint+'/commit',post(next));assert.equal(committed.status,200);assert.equal(committed.body.actions_queued,0);assert.ok(committed.body.actions_deduplicated>0);
  const outbox=await json(base,endpoint+'/outbox');assert.equal(outbox.body.actions.length,outcome.actions.length);assert.ok(outbox.body.actions.every(a=>a.status==='SIMULATED_NOT_DISPATCHED'));
 }));
}
test('Optimistic revision conflict rejects concurrent stale snapshot without writing',()=>withServer(async base=>{
 const p='/v1/data-quality',a=(await json(base,p+'/input')).body,b=(await json(base,p+'/input')).body;
 const x=execute('01-data-quality',a),y=execute('01-data-quality',b);delete x.branch;delete y.branch;
 assert.equal((await json(base,p+'/commit',post(x))).status,200);
 assert.equal((await json(base,p+'/commit',post(y))).status,409);
 assert.equal((await json(base,p+'/runs')).body.runs.length,1);
}));
test('Reused run ID with changed content rejects safely',()=>withServer(async base=>{
 const p='/v1/data-quality',a=(await json(base,p+'/input')).body,x=execute('01-data-quality',a);delete x.branch;
 assert.equal((await json(base,p+'/commit',post(x))).status,200);x.report.status='changed';
 assert.equal((await json(base,p+'/commit',post(x))).status,409);
}));
test('Action ID collision rolls back entire batch',()=>withServer(async base=>{
 const p='/v1/data-quality',a=(await json(base,p+'/input')).body,x=execute('01-data-quality',a);delete x.branch;
 assert.equal((await json(base,p+'/commit',post(x))).status,200);
 const b=(await json(base,p+'/input')).body,y=execute('01-data-quality',b);delete y.branch;
 y.actions[0].payload={changed:true};
 assert.equal((await json(base,p+'/commit',post(y))).status,409);
 assert.equal((await json(base,p+'/runs')).body.runs.length,1);
 assert.equal((await json(base,p+'/input')).body.expected_revision,1);
}));
test('Malformed commit and unknown route return errors',()=>withServer(async base=>{
 assert.equal((await json(base,'/v1/contract-intelligence/commit',post({foo:'bar'}))).status,400);
 assert.equal((await json(base,'/v1/no-such-project/input')).status,404);
}));
test('Mock model returns only requested documents',()=>withServer(async base=>{
 const f=loadFixture('03-contract-intelligence');
 const m=await json(base,'/v1/contract-intelligence/model',post({project:'contract-intelligence',documents:[f.documents[0]]}));
 assert.equal(m.body.provider,'mock');assert.equal(m.body.candidates.length,1);assert.equal(m.body.candidates[0].id,'C001');
}));
test('Optional Gemini adapter handles structured response without contacting provider',async()=>{
 const make=makeModel({env:{GEMINI_API_KEY:'not-a-real-key',GEMINI_MODEL:'fake-model'},fetchImpl:async(url,opts)=>{
  assert.ok(url.endsWith('fake-model:generateContent'));assert.equal(opts.headers['x-goog-api-key'],'not-a-real-key');
  const b=JSON.parse(opts.body);assert.equal(b.generationConfig.responseMimeType,'application/json');
  return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"candidates":[]}' }]}}]})};
 }});
 const r=await make('contract-intelligence',{project:'contract-intelligence',documents:[]},'03-contract-intelligence');assert.equal(r.provider,'gemini');assert.deepEqual(r.candidates,[]);
});
test('Optional Gemini adapter errors never silently substitute approval data',async()=>{
 const make=makeModel({env:{GEMINI_API_KEY:'not-a-real-key',GEMINI_MODEL:'fake-model'},fetchImpl:async()=>({ok:false,status:429})});
 const r=await make('incident-response',{project:'incident-response',incidents:[]},'04-incident-response');assert.equal(r.provider,'gemini-error');assert.deepEqual(r.candidates,[]);
});
