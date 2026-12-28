start();
const i=j.input;
ensure(Array.isArray(i.hr)&&Array.isArray(i.directory)&&Array.isArray(i.approvals),'Invalid HR/directory/approval data');
ensure(safeKey(i.policy_version)&&i.policy&&typeof i.policy==='object'&&i.actors&&typeof i.actors==='object','Missing policy');
const validateRole=r=>safeKey(r);
const people=new Set();
for(const p of i.hr){
 ensure(safeKey(p.person_id)&&!people.has(p.person_id)&&safeKey(p.revision)&&iso(p.changed_at)&&['ACTIVE','LEFT'].includes(p.status)&&safeKey(p.role)&&safeKey(p.manager),'Invalid HR row');people.add(p.person_id);
 ensure(Date.parse(p.changed_at)<=Date.parse(j.now),'Future HR change');
}
for(const roles of Object.values(i.policy)) ensure(Array.isArray(roles)&&roles.every(validateRole),'Invalid entitlement matrix');
const directory=JSON.parse(JSON.stringify(j.state.directory??i.directory));
const accounts=new Set();
for(const a of directory){ensure(safeKey(a.person_id)&&!accounts.has(a.person_id)&&typeof a.enabled==='boolean'&&Array.isArray(a.roles)&&a.roles.every(validateRole),'Invalid directory account');accounts.add(a.person_id);a.roles=unique(a.roles);}
j.work.directory=directory;
j.work.authorized=[];j.work.pending=[];j.work.rejected=[];j.work.applied=[];
return result();
