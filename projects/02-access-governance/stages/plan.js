const i=j.input,w=j.work;w.plans=[];w.risks=[];
const lookup=new Map(w.directory.map(a=>[a.person_id,a]));
const hr=new Map(i.hr.map(p=>[p.person_id,p]));
for(const p of i.hr){
 const actual=lookup.get(p.person_id);
 const before={exists:!!actual,enabled:actual?.enabled??false,roles:unique(actual?.roles??[])};
 if(p.status==='ACTIVE'&&!Object.hasOwn(i.policy,p.role)){w.risks.push({person_id:p.person_id,code:'UNKNOWN_ROLE',severity:'high'});continue;}
 if(!actual&&p.status==='LEFT')continue;
 const after=p.status==='LEFT'?{exists:true,enabled:false,roles:[]}:{exists:true,enabled:true,roles:unique(i.policy[p.role])};
 if(JSON.stringify(before)===JSON.stringify(after))continue;
 const excess=before.roles.filter(x=>!after.roles.includes(x));
 const privileged=after.roles.some(x=>(i.privileged||[]).includes(x)&&!before.roles.includes(x));
 const kind=p.status==='LEFT'?'LEAVER':!actual?'JOINER':'MOVER_OR_DRIFT';
 const required=kind==='LEAVER'?['security']:privileged||excess.length?['manager','security']:['manager'];
 const id=['access',p.person_id,p.revision,i.policy_version,before.exists?'1':'0',before.enabled?'1':'0',before.roles.join(','),after.enabled?'1':'0',after.roles.join(',')].join(':');
 w.plans.push({id,person_id:p.person_id,kind,before,after,revision:p.revision,manager:p.manager,required,changed_at:p.changed_at});
 if(kind==='LEAVER'||excess.length)w.risks.push({person_id:p.person_id,code:kind==='LEAVER'?'ACTIVE_LEAVER':'EXCESS_ROLE',severity:kind==='LEAVER'?'critical':'high'});
}
for(const a of w.directory)if(a.enabled&&!hr.has(a.person_id))w.risks.push({person_id:a.person_id,code:'ORPHAN_ACCOUNT',severity:'critical'});
return result();
