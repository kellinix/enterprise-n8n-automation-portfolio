const w=j.work;
const owners=j.input.owners||{};
const day=j.now.slice(0,10);
for(const f of w.findings) {
 const owner=Object.hasOwn(owners,f.source)?owners[f.source]:owners.default||'data-operations';
 addAction('dq:'+day+':'+f.source+':'+f.code,'quality_alert',{owner,code:f.code,source:f.source,severity:f.severity});
}
if(w.publish)addAction('dq:publish:'+j.run_id,'publish_snapshot',{count:w.metrics.accepted,amount_pence:w.metrics.accepted_pence});
j.state.last_summary={at:j.now,status:w.publish?'READY':'BLOCKED',metrics:w.metrics};
const report={status:w.publish?'READY':'BLOCKED',metrics:w.metrics,findings:w.findings,quarantine:w.quarantine,publishable:w.publish?w.valid.map(e=>e.row):[],owner_actions:j.actions.length};
return finish(report);
