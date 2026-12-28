const stage=j.work;stage.valid=[];stage.quarantine=[];stage.findings=[];
for(const e of stage.ingest_errors) stage.findings.push({source:e.source,code:'INGEST_ERROR',severity:'critical',detail:e.reason});
const globalIds=new Map();
for(const s of stage.sources){
 const missing=s.expected.filter(c=>!s.columns.includes(c)), extra=s.columns.filter(c=>!s.expected.includes(c));
 const stale=!iso(s.generated_at)||!Number.isFinite(s.max_age_hours)||s.max_age_hours<=0||hours(j.now,s.generated_at)>s.max_age_hours||hours(j.now,s.generated_at)<0;
 if(missing.length||extra.length)stage.findings.push({source:s.id,code:'SCHEMA_DRIFT',severity:'critical',detail:{missing,extra}});
 if(stale)stage.findings.push({source:s.id,code:'STALE_SOURCE',severity:'critical'});
 if(!s.rows.length)stage.findings.push({source:s.id,code:'EMPTY_SOURCE',severity:'critical'});
 for(const [index,r] of s.rows.entries()){
  const reasons=[];
  if(!r||typeof r!=='object'||Array.isArray(r)){stage.quarantine.push({source:s.id,index,reasons:['NOT_OBJECT']});continue;}
  if(missing.length||extra.length)reasons.push('SCHEMA_DRIFT');
  if(stale)reasons.push('STALE_SOURCE');
  if(Object.keys(r).some(k=>!s.expected.includes(k)))reasons.push('UNEXPECTED_FIELD');
  if(!safeKey(r.transaction_id)||!safeKey(r.store_id))reasons.push('INVALID_KEY');
  if(!iso(r.event_at)||Date.parse(r.event_at)>Date.parse(j.now))reasons.push('INVALID_EVENT_TIME');
  const amount=typeof r.amount_pence==='string'&&/^(0|[1-9]\d*)$/.test(r.amount_pence)?Number(r.amount_pence):r.amount_pence;
  if(!Number.isSafeInteger(amount)||amount<0||amount>1000000000)reasons.push('INVALID_AMOUNT');
  if(r.currency!=='GBP')reasons.push('INVALID_CURRENCY');
  const entry={source:s.id,index,reasons,row:{...r,amount_pence:amount}};
  if(safeKey(r.transaction_id)){
    if(!globalIds.has(r.transaction_id))globalIds.set(r.transaction_id,[]);
    globalIds.get(r.transaction_id).push(entry);
  }
  (reasons.length?stage.quarantine:stage.valid).push(entry);
 }
}
for(const group of globalIds.values()) if(group.length>1){
 for(const e of group){if(!e.reasons.includes('DUPLICATE_KEY'))e.reasons.push('DUPLICATE_KEY');if(!stage.quarantine.includes(e))stage.quarantine.push(e);}
}
stage.valid=stage.valid.filter(e=>!e.reasons.length);
return result();
