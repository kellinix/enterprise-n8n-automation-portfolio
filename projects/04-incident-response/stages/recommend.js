// Recommendations must refer to an exact retrieved, approved runbook step.
// No incident action executes real infrastructure commands.
const w=j.work,i=j.input;w.recommendations=[];w.manual=[];
const model=Array.isArray(j.model?.candidates)?j.model.candidates:[];
for(const request of w.retrieval){
 const selected=model.filter(x=>x?.incident_id===request.incident_id);
 const c=selected.length===1?selected[0]:null;
 const rb=c?request.runbooks.find(r=>r.id===c.runbook_id):null;
 const step=rb?.steps.find(s=>s.id===c.step_id);
 if(!step||c.quote!==step.text){
  w.manual.push({incident_id:request.incident_id,reason:'NO_GROUNDED_RECOMMENDATION'});
  addAction('incident:manual:'+request.incident_id,'manual_triage',{incident_id:request.incident_id,reason:'NO_GROUNDED_RECOMMENDATION'});
  continue;
 }
 const request_id=['recovery',request.incident_id,rb.id,step.id].join(':');
 const rec={incident_id:request.incident_id,request_id,runbook_id:rb.id,step_id:step.id,quote:step.text,risk:step.risk};
 if(step.risk==='read_only'){
  w.recommendations.push({...rec,status:'SUGGESTED_READ_ONLY'});continue;
 }
 const inc=j.state.incidents.find(x=>x.id===request.incident_id);
 const valid=i.approvals.filter(a=>a?.request_id===request_id&&safeKey(a.actor)&&Object.hasOwn(i.actors||{},a.actor)&&i.actors[a.actor]==='incident_commander'&&iso(a.at)&&iso(a.expires_at)&&Date.parse(a.at)>=Date.parse(inc.opened_at)&&Date.parse(a.at)<=Date.parse(j.now)&&Date.parse(a.expires_at)>Date.parse(j.now)&&Date.parse(a.expires_at)>Date.parse(a.at));
 const approved=valid.some(a=>a.decision==='APPROVE')&&!valid.some(a=>a.decision==='DECLINE');
 const status=approved?'SIMULATED_APPROVED':'AWAITING_APPROVAL';
 w.recommendations.push({...rec,status});
 addAction(request_id+':'+status,approved?'simulate_recovery_task':'recovery_approval_requested',{request_id,incident_id:request.incident_id,runbook_id:rb.id,step_id:step.id});
}
return result();
