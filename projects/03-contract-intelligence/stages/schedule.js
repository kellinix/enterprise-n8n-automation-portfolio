const w=j.work;
const register=new Map((j.state.register||[]).map(r=>[r.id,r]));
const queued=new Map((j.state.review||[]).map(r=>[r.id,r]));
for(const r of w.review){
 const old=register.get(r.id);
 const existing=queued.get(r.id);
 if(existing&&Date.parse(r.received_at)<Date.parse(existing.received_at))continue;
 if(old&&Date.parse(r.received_at)<Date.parse(old.received_at))continue;
 queued.set(r.id,r);
}
for(const r of w.verified){
 const old=register.get(r.id),pending=queued.get(r.id);
 if(pending&&Date.parse(r.received_at)<Date.parse(pending.received_at)){w.review.push({id:r.id,revision:r.revision,received_at:r.received_at,reasons:['STALE_REVISION']});continue;}
 if(old&&(Date.parse(r.received_at)<Date.parse(old.received_at)||(r.received_at===old.received_at&&r.revision!==old.revision))){w.review.push({id:r.id,revision:r.revision,received_at:r.received_at,reasons:['STALE_OR_COLLIDING_REVISION']});continue;}
 if(old&&r.revision===old.revision&&(r.received_at!==old.received_at||JSON.stringify(r)!==JSON.stringify(old))){const problem={id:r.id,revision:r.revision,received_at:r.received_at,reasons:["REVISION_CONTENT_COLLISION"]};w.review.push(problem);queued.set(r.id,problem);continue;}
 register.set(r.id,r);queued.delete(r.id);
}
j.state.register=[...register.values()];
j.state.review=[...queued.values()];
w.reminders=[];
const today=j.now.slice(0,10);
for(const r of j.state.register){
 if(queued.has(r.id))continue; // a newer unverified revision blocks stale reminders
 const days=Math.round((Date.parse(r.notice_deadline)-Date.parse(today))/86400000);
 const bucket=days<0?'OVERDUE':days===0?'DUE_TODAY':days<=7?'WITHIN_7_DAYS':days<=30?'WITHIN_30_DAYS':null;
 if(bucket){
  const reminder={id:r.id,revision:r.revision,supplier:r.supplier,notice_deadline:r.notice_deadline,bucket};
  w.reminders.push(reminder);
  addAction('contract:notice:'+r.id+':'+r.revision+':'+bucket,'renewal_reminder',reminder);
 }
}
for(const r of j.state.review)addAction('contract:review:'+r.id+':'+r.revision,'contract_review',{id:r.id,revision:r.revision,reasons:r.reasons});
return result();
