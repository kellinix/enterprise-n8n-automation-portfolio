start();
const i=j.input,w=j.work;
ensure(Array.isArray(i.events)&&i.events.length<=1000&&Array.isArray(i.runbooks)&&Array.isArray(i.approvals),'Invalid incident input');
ensure(i.service_criticality&&typeof i.service_criticality==='object','Missing service map');
const seen=new Map((j.state.seen||[]).map(e=>[e.event_id,e.fingerprint]));
w.events=[];w.duplicates=0;w.rejected=[];
for(const r of i.events){
 if(!r||![r.event_id,r.service,r.environment,r.symptom].every(safeKey)||!iso(r.at)||Date.parse(r.at)>Date.parse(j.now)||hours(j.now,r.at)>24||!Number.isFinite(r.impact_pct)||r.impact_pct<0||r.impact_pct>100||!['ALERT','RECOVERED'].includes(r.kind)||!Object.hasOwn(i.service_criticality,r.service)||!['critical','standard'].includes(i.service_criticality[r.service])){
  w.rejected.push({event_id:r?.event_id??null,reason:'INVALID_OR_OUT_OF_WINDOW'});continue;
 }
 const e={event_id:r.event_id,service:r.service,environment:r.environment,symptom:r.symptom,at:r.at,impact_pct:r.impact_pct,kind:r.kind};
 const fp=JSON.stringify(e);
 if(seen.has(e.event_id)){if(seen.get(e.event_id)===fp)w.duplicates++;else w.rejected.push({event_id:e.event_id,reason:'ID_COLLISION'});continue;}
 seen.set(e.event_id,fp);w.events.push(e);
}
w.events.sort((a,b)=>a.at.localeCompare(b.at)||a.event_id.localeCompare(b.event_id));
j.state.seen=[...seen].map(([event_id,fingerprint])=>({event_id,fingerprint}));
const rbids=new Set();
for(const r of i.runbooks){
 ensure(safeKey(r.id)&&!rbids.has(r.id)&&Array.isArray(r.tags)&&r.tags.every(safeKey)&&Array.isArray(r.steps),'Invalid runbook');
 rbids.add(r.id);
 const stepids=new Set();
 for(const s of r.steps){ensure(safeKey(s.id)&&!stepids.has(s.id)&&typeof s.text==='string'&&s.text.length<=500&&['read_only','sensitive'].includes(s.risk),'Invalid runbook step');stepids.add(s.id);}
}
return result();
