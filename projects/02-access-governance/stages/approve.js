// All approvals and directory changes are synthetic. Actors come from a mock
// allowlist, not from untrusted approval role strings.
const i=j.input,w=j.work;
const approvals=i.approvals;
const roleFor=(a,p)=>{
 if(!safeKey(a.actor)||!Object.hasOwn(i.actors,a.actor))return null;
 const role=i.actors[a.actor];
 if(role==='manager'&&a.actor!==p.manager)return null;
 return ['manager','security'].includes(role)?role:null;
};
for(const p of w.plans){
 const valid=new Set();let declined=false;
 for(const a of approvals.filter(a=>a?.request_id===p.id)){
  const role=roleFor(a,p);
  if(!role||!p.required.includes(role)||!iso(a.at)||!iso(a.expires_at)||Date.parse(a.at)<Date.parse(p.changed_at)||Date.parse(a.at)>Date.parse(j.now)||Date.parse(a.expires_at)<=Date.parse(j.now)||Date.parse(a.expires_at)<=Date.parse(a.at)||!['APPROVE','DECLINE'].includes(a.decision)){
   w.rejected.push({request_id:p.id,actor:a.actor??null,reason:'INVALID_OR_EXPIRED_APPROVAL'});continue;
  }
  if(a.decision==='APPROVE')valid.add(role);else declined=true;
 }
 if(declined){w.pending.push({...p,status:'DECLINED'});continue;}
 if(!p.required.every(r=>valid.has(r))){w.pending.push({...p,status:'PENDING'});continue;}
 // Compare exact state once more before recording the simulated mutation.
 const idx=w.directory.findIndex(a=>a.person_id===p.person_id),actual=w.directory[idx];
 const before={exists:!!actual,enabled:actual?.enabled??false,roles:unique(actual?.roles??[])};
 if(JSON.stringify(before)!==JSON.stringify(p.before)){w.pending.push({...p,status:'STALE'});continue;}
 const next={person_id:p.person_id,enabled:p.after.enabled,roles:p.after.roles};
 if(idx<0)w.directory.push(next);else w.directory[idx]=next;
 w.applied.push({...p,status:'SIMULATED_APPLIED'});
 addAction(p.id,'simulate_directory_change',{person_id:p.person_id,before:p.before,after:p.after,kind:p.kind});
}
for(const a of approvals)if(!w.plans.some(p=>p.id===a?.request_id))w.rejected.push({request_id:a?.request_id??null,actor:a?.actor??null,reason:'NO_CURRENT_MATCHING_REQUEST'});
j.state.directory=w.directory;
return result();
