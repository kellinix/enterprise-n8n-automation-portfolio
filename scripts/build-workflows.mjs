import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {catalog} from './catalog.mjs';
const root=new URL('../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const id=(seed)=>{const x=crypto.createHash('sha256').update(seed).digest('hex').slice(0,32);return x.match(/.{1,8}/g)?x.slice(0,8)+'-'+x.slice(8,12)+'-4'+x.slice(13,16)+'-8'+x.slice(17,20)+'-'+x.slice(20):x;};
const conditions={
 'data-quality':'$json.report.status === "BLOCKED"',
 'access-governance':'$json.report.metrics.pending > 0 || $json.report.metrics.risks > 0',
 'contract-intelligence':'$json.report.metrics.review_queue > 0 || $json.report.reminders.some(r => r.bucket === "OVERDUE")',
 'incident-response':'$json.report.metrics.rejected > 0 || $json.report.metrics.p1 > 0 || $json.report.manual_triage.length > 0 || $json.report.recommendations.some(r => r.status === "AWAITING_APPROVAL")'
};
for(const [folder,project] of Object.entries(catalog)){
 const fixture=JSON.parse(read('projects/'+folder+'/fixtures/input.json'));
 for(const connected of [false,true]){
  const stem=folder+(connected?':connected':':offline'),nodes=[],connections={};
  const add=(name,type,typeVersion,parameters,position,extra={})=>{
   nodes.push({id:id(stem+':'+name),name,type:'n8n-nodes-base.'+type,typeVersion,position,parameters,...extra});return name;
  };
  const edge=(s,...branches)=>connections[s]={main:branches.map(b=>b.map(node=>({node,type:'main',index:0})))};
  const link=(a,b)=>edge(a,[b]);
  let x=0,prev=add('Start manual demo','manualTrigger',1,{},[x,0]);
  const code=(name,js,offset=0)=>add(name,'code',2,{jsCode:js},[x+=240,offset]);
  const http=(name,url,method='GET',body=null)=>add(name,'httpRequest',4.2,{method,url,...(body?{sendBody:true,contentType:'json',specifyBody:'json',jsonBody:'={{ JSON.stringify('+body+') }}'}:{}),options:{timeout:15000}},[x+=240,0],{retryOnFail:true,maxTries:3,waitBetweenTries:1000});
  const base='http://127.0.0.1:8787/v1/'+project.slug;
  if(!connected){
   const envelope={project:project.slug,run_id:'demo-'+project.slug,expected_revision:0,now:fixture.now,input:fixture,state:{}};
   const n=code('Load synthetic fixture','return [{json: '+JSON.stringify(envelope,null,2)+'}];');link(prev,n);prev=n;
  }else{
   const n=http('Fetch mock source snapshot',base+'/input');link(prev,n);prev=n;
   if(!project.webhook){
    const schedule=add('Daily schedule (enable only after setup)','scheduleTrigger',1.2,{rule:{interval:[{field:'days',daysInterval:1,triggerAtHour:8}]}},[0,-220]);link(schedule,n);
   }
  }
  const shared=read('scripts/common.js');
  const firstStage=project.stages[0][0];
  for(let k=0;k<project.stages.length;k++){
   const [name,file]=project.stages[k];
   const n=code(name,shared+'\n'+read('projects/'+folder+'/stages/'+file));link(prev,n);prev=n;
   // Model calls sit at the actual boundary between retrieval and verification.
   if(project.model&&((project.slug==='contract-intelligence'&&k===0)||(project.slug==='incident-response'&&k===1))){
    if(connected){
     const model=http('Request structured model proposal',base+'/model','POST','$json.work.model_request');link(prev,model);
     const restore=code('Restore context after model call',"const context = $('"+name+"').first().json;\nreturn [{json:{...context, model:$input.first().json}}];");link(model,restore);prev=restore;
    }else{
     const model=code('Mock structured model proposal',"const j=$input.first().json;\nj.model={provider:'mock',candidates:j.input.mock_model_candidates||[]};\nreturn [{json:j}];");link(prev,model);prev=model;
    }
   }
  }
  if(connected){
   const commit=http('Persist atomically in local mock API',base+'/commit','POST','$json');link(prev,commit);prev=commit;
   if(project.webhook){
    const trigger=add('Inbound local alert webhook','webhook',2,{httpMethod:'POST',path:'portfolio-alerts',responseMode:'lastNode',options:{}},[0,220],{webhookId:id(stem+':webhook')});
    const get=add('Fetch state for incoming alerts','httpRequest',4.2,{url:base+'/input',options:{timeout:15000}},[240,220],{retryOnFail:true,maxTries:3,waitBetweenTries:1000});
    const payload=add('Use submitted alert batch','code',2,{jsCode:"const e=$input.first().json;\nconst body=$('Inbound local alert webhook').first().json.body;\nif(!body || !Array.isArray(body.events) || typeof body.now !== 'string') throw new Error('Submit {now,events}');\ne.now=body.now;e.input.events=body.events;\nreturn [{json:e}];"},[480,220]);link(trigger,get);link(get,payload);link(payload,firstStage);
   }
  }
  const cond=add('Attention required?','if',2.2,{conditions:{options:{caseSensitive:true,leftValue:'',typeValidation:'strict',version:2},conditions:[{id:id(stem+':condition'),leftValue:'={{ '+conditions[project.slug]+' }}',rightValue:'',operator:{type:'boolean',operation:'true',singleValue:true}}],combinator:'and'},options:{}},[x+=240,0]);
  const yes=add('Review exceptions and queued actions','noOp',1,{},[x+240,-100]);
  const no=add('Completed without review flags','noOp',1,{},[x+240,100]);
  link(prev,cond);edge(cond,[yes],[no]);
  add('README | local demo only','stickyNote',1,{content:'## '+project.name+'\n'+(connected?'Start the included local mock API before executing. HTTP calls are loopback only. Workflow is inactive by default.':'Run manually with embedded fictional data. No network calls or credentials.')+'\nInspect the report and actions in the final nodes. See the project README for tests and limitations.',height:220,width:430,color:5},[0,-500]);
  const wf={name:project.name+(connected?' | connected sandbox':' | offline demo'),active:false,nodes,connections,settings:{executionOrder:'v1'},pinData:{}};
  fs.writeFileSync(new URL('projects/'+folder+'/workflows/'+(connected?'connected':'offline')+'.json',root),JSON.stringify(wf,null,2)+'\n');
 }
}
