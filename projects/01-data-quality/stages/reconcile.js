const w=j.work;
for(const s of w.sources){
 const seen=s.rows.length;
 const actualAmount=s.rows.reduce((a,r)=>{
  const n=typeof r?.amount_pence==='string'&&/^(0|[1-9]\d*)$/.test(r.amount_pence)?Number(r.amount_pence):r?.amount_pence;
  return a+(Number.isSafeInteger(n)&&n>=0&&n<=1000000000?n:0);
 },0);
 if(!Number.isSafeInteger(s.control_count)||seen!==s.control_count)w.findings.push({source:s.id,code:'COUNT_CONTROL_MISMATCH',severity:'critical',detail:{expected:s.control_count,actual:seen}});
 if(!Number.isSafeInteger(s.control_amount_pence)||s.control_amount_pence!==actualAmount)w.findings.push({source:s.id,code:'AMOUNT_CONTROL_MISMATCH',severity:'critical',detail:{expected:s.control_amount_pence,actual:actualAmount}});
 if(Number.isFinite(s.baseline_count)&&s.baseline_count>0&&Math.abs(seen-s.baseline_count)/s.baseline_count>=0.3)w.findings.push({source:s.id,code:'VOLUME_ANOMALY',severity:'high',detail:{baseline:s.baseline_count,actual:seen}});
}
if(w.quarantine.length)w.findings.push({source:'all',code:'QUARANTINED_ROWS',severity:'critical',detail:w.quarantine.length});
if(!w.sources.length)w.findings.push({source:'all',code:'NO_SOURCES',severity:'critical'});
w.metrics={received:w.sources.reduce((n,s)=>n+s.rows.length,0),accepted:w.valid.length,quarantined:w.quarantine.length,rejected_sources:w.ingest_errors.length,accepted_pence:w.valid.reduce((n,e)=>n+e.row.amount_pence,0)};
ensure(w.metrics.received===w.metrics.accepted+w.metrics.quarantined,'Count conservation failure');
w.publish=w.findings.length===0;
return result();
