// Execute the exact embedded Code-node bodies outside n8n for reproducible
// unit/fixture tests. This is NOT an n8n runtime emulator.
import fs from 'node:fs';
import {catalog} from './catalog.mjs';
const root=new URL('../',import.meta.url);
export function loadFixture(folder){return JSON.parse(fs.readFileSync(new URL('projects/'+folder+'/fixtures/input.json',root),'utf8'));}
export function loadWorkflow(folder,kind='offline'){return JSON.parse(fs.readFileSync(new URL('projects/'+folder+'/workflows/'+kind+'.json',root),'utf8'));}
export function envelope(folder,input=loadFixture(folder),state={},expected_revision=0,run_id='test-'+catalog[folder].slug){return {project:catalog[folder].slug,run_id,expected_revision,now:input.now,input:structuredClone(input),state:structuredClone(state)};}
export function execute(folder,env=envelope(folder),options={}){
 const wf=loadWorkflow(folder),map=new Map(wf.nodes.map(n=>[n.name,n]));
 let current='Load synthetic fixture',item={json:structuredClone(env)},branch=null;
 for(let limit=0;limit<40;limit++){
  const edges=wf.connections[current]?.main; if(!edges)break;
  const next=edges[0]?.[0]?.node;if(!next)break;
  const n=map.get(next);current=next;
  if(n.type.endsWith('.if')){
   const expr=n.parameters.conditions.conditions[0].leftValue.slice(3,-2).trim();
   branch=new Function('$json','return ('+expr+')')(item.json)?'review':'clear';
   break;
  }
  if(n.type.endsWith('.code')){
   const input={first:()=>item,all:()=>[item]};
   item=new Function('$input',n.parameters.jsCode)(input)[0];
   if(next==='Mock structured model proposal'&&options.model)item.json.model=structuredClone(options.model);
  }else throw Error('Unexpected node '+n.type);
 }
 if(!item.json.report||!branch)throw Error('No report/branch from workflow');
 return {...item.json,branch};
}
