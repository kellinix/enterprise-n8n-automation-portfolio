const w=j.work,i=j.input;
const incidents=JSON.parse(JSON.stringify(j.state.incidents||[]));
const key=e=>[e.service,e.environment,e.symptom].join('|');
const rank={P1:1,P2:2,P3:3};
const severity=e=>i.service_criticality[e.service]==='critical'&&e.impact_pct>=25?'P1':e.impact_pct>=10?'P2':'P3';
const SLA={P1:0.25,P2:1,P3:4};
w.touched=[];w.retrieval=[];
for(const e of w.events){
 const candidate=incidents.filter(x=>x.key===key(e)&&x.status==='OPEN').sort((a,b)=>b.last_event_at.localeCompare(a.last_event_at))[0];
 if(e.kind==='RECOVERED'){
  if(candidate&&Date.parse(e.at)>=Date.parse(candidate.last_event_at)){
   candidate.status='RESOLVED';candidate.resolved_at=e.at;candidate.last_event_at=e.at;
   addAction('incident:resolved:'+candidate.id,'incident_resolved',{incident_id:candidate.id,resolved_at:e.at});
  }else w.rejected.push({event_id:e.event_id,reason:'UNMATCHED_RECOVERY'});
  continue;
 }
 let inc=candidate&&Math.abs(hours(e.at,candidate.last_event_at))<=0.25?candidate:null;
 const s=severity(e);
 if(!inc){
  inc={id:'inc:'+e.service+':'+e.environment+':'+e.symptom+':'+e.event_id,key:key(e),service:e.service,environment:e.environment,symptom:e.symptom,status:'OPEN',severity:s,opened_at:e.at,last_event_at:e.at,event_count:0,max_impact_pct:0};
  incidents.push(inc);addAction('incident:opened:'+inc.id,'incident_opened',{incident_id:inc.id,severity:s,service:e.service});
 }
 inc.event_count++;inc.max_impact_pct=Math.max(inc.max_impact_pct,e.impact_pct);
 if(Date.parse(e.at)>Date.parse(inc.last_event_at))inc.last_event_at=e.at;
 if(Date.parse(e.at)<Date.parse(inc.opened_at))inc.opened_at=e.at;
 if(rank[s]<rank[inc.severity]){inc.severity=s;addAction('incident:severity:'+inc.id+':'+s,'incident_escalated',{incident_id:inc.id,severity:s});}
 inc.response_due_at=new Date(Date.parse(inc.opened_at)+SLA[inc.severity]*3600000).toISOString();
 if(!w.touched.includes(inc.id))w.touched.push(inc.id);
}
for(const a of i.acknowledgements||[]){
 const inc=incidents.find(x=>x.id===a?.incident_id);
 if(!inc||!safeKey(a.actor)||!Object.hasOwn(i.actors||{},a.actor)||!['incident_commander','responder'].includes(i.actors[a.actor])||!iso(a.at)||Date.parse(a.at)<Date.parse(inc.opened_at)||Date.parse(a.at)>Date.parse(j.now)||(inc.resolved_at&&Date.parse(a.at)>Date.parse(inc.resolved_at)))continue;
 if(!inc.acknowledged_at||Date.parse(a.at)<Date.parse(inc.acknowledged_at))inc.acknowledged_at=a.at;
}
for(const inc of incidents.filter(x=>x.status==='OPEN')){
 const ranked=i.runbooks.map(r=>({r,score:r.tags.reduce((n,t)=>n+(t===inc.service?2:t===inc.symptom?3:t===inc.environment?1:0),0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.r.id.localeCompare(b.r.id)).slice(0,2).map(x=>x.r);
 w.retrieval.push({incident_id:inc.id,service:inc.service,symptom:inc.symptom,severity:inc.severity,runbooks:ranked});
 if(Date.parse(j.now)>=Date.parse(inc.response_due_at)&&(!inc.acknowledged_at||Date.parse(inc.acknowledged_at)>Date.parse(inc.response_due_at)))addAction('incident:sla:'+inc.id+':'+inc.severity+':'+inc.response_due_at,'incident_sla_escalation',{incident_id:inc.id,severity:inc.severity,response_due_at:inc.response_due_at});
}
j.state.incidents=incidents;
w.model_request={project:'incident-response',incidents:w.retrieval};
return result();
