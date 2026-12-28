const w=j.work;
for(const p of w.pending){
 addAction(p.id+':'+p.status,'access_review',{request_id:p.id,person_id:p.person_id,required:p.required,status:p.status,kind:p.kind});
 if(p.kind==='LEAVER'&&hours(j.now,p.changed_at)>=4)addAction(p.id+':sla','security_escalation',{request_id:p.id,person_id:p.person_id,reason:'LEAVER_PENDING_OVER_4H'});
}
for(const r of w.risks)addAction('access:risk:'+j.now.slice(0,10)+':'+r.person_id+':'+r.code,'security_risk',r);
const report={mode:'SIMULATION_ONLY',metrics:{planned:w.plans.length,applied:w.applied.length,pending:w.pending.length,risks:w.risks.length,rejected_approvals:w.rejected.length},applied:w.applied,pending:w.pending,risks:w.risks,rejected_approvals:w.rejected,directory:w.directory};
return finish(report);
