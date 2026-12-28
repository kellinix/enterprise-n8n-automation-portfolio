import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../scripts/catalog.mjs';
import {execute,envelope,loadFixture,loadWorkflow} from '../scripts/engine.mjs';
for(const [key,p] of Object.entries(catalog)){
 test(key+' export integrity',()=>{
  const a=loadWorkflow(key),b=loadWorkflow(key,'connected');
  for(const w of [a,b]){
   assert.equal(w.active,false);assert.deepEqual(w.pinData,{});
   const names=new Set(w.nodes.map(n=>n.name));assert.equal(names.size,w.nodes.length);
   assert.equal(new Set(w.nodes.map(n=>n.id)).size,w.nodes.length);
   assert.ok(w.nodes.every(n=>!n.credentials));
   for(const [s,edges] of Object.entries(w.connections)){assert.ok(names.has(s));for(const edge of edges.main.flat())assert.ok(names.has(edge.node));}
   assert.ok(w.nodes.some(n=>n.type.endsWith('.if')));
  }
  for(const [stage] of p.stages)assert.equal(a.nodes.find(n=>n.name===stage).parameters.jsCode,b.nodes.find(n=>n.name===stage).parameters.jsCode);
  assert.ok(b.nodes.filter(n=>n.type.endsWith('.httpRequest')).every(n=>n.retryOnFail&&n.maxTries===3));
  assert.ok(a.nodes.every(n=>!n.type.endsWith('.httpRequest')));
 });
}
const dq='01-data-quality', access='02-access-governance', contract='03-contract-intelligence', inc='04-incident-response';
test('DQ mixed fixtures conserve counts and block publication',()=>{
 const r=execute(dq);
 assert.equal(r.report.status,'BLOCKED');assert.equal(r.report.metrics.received,10);assert.equal(r.report.metrics.quarantined,6);assert.equal(r.report.metrics.accepted,4);assert.equal(r.report.metrics.accepted_pence,13400);
 assert.equal(r.report.publishable.length,0);assert.ok(r.report.quarantine.filter(q=>q.reasons.includes('DUPLICATE_KEY')).length===2);
 assert.ok(r.report.findings.some(f=>f.code==='STALE_SOURCE'));assert.ok(r.report.findings.some(f=>f.code==='SCHEMA_DRIFT'));
});
function healthyDQ(){
 const i=loadFixture(dq);const s=i.sources[1];
 s.data=s.data.slice(1);s.control_count=2;s.control_amount_pence=6000;s.baseline_count=2;
 i.sources=[s];i.required_sources=['web'];return i;
}
test('DQ clean source publishes correct control totals',()=>{
 const r=execute(dq,envelope(dq,healthyDQ()));assert.equal(r.report.status,'READY');assert.equal(r.report.publishable.length,2);assert.equal(r.branch,'clear');assert.ok(r.actions.some(a=>a.type==='publish_snapshot'));
});
test('DQ missing required source fails closed',()=>{const i=healthyDQ();i.required_sources.push('pos');const r=execute(dq,envelope(dq,i));assert.equal(r.report.status,'BLOCKED');assert.ok(r.report.findings.some(f=>f.code==='INGEST_ERROR'));});
test('DQ schema drift and count mismatch fail closed',()=>{const i=healthyDQ();i.sources[0].columns.push('unexpected');i.sources[0].control_count=8;const r=execute(dq,envelope(dq,i));assert.ok(r.report.findings.some(f=>f.code==='COUNT_CONTROL_MISMATCH'));assert.equal(r.report.metrics.accepted,0);});
test('DQ malformed CSV quarantines entire source',()=>{const i=loadFixture(dq);i.sources[0].data='transaction_id,store_id\n"T1,abc';const r=execute(dq,envelope(dq,i));assert.ok(r.report.metrics.rejected_sources===1);});
test('DQ invalid numeric text is rejected',()=>{const i=healthyDQ();i.sources[0].data[0].amount_pence='2e3';const r=execute(dq,envelope(dq,i));assert.ok(r.report.quarantine.some(q=>q.reasons.includes('INVALID_AMOUNT')));});
test('DQ baseline deviation blocks reporting even when totals reconcile',()=>{const i=healthyDQ();i.sources[0].baseline_count=10;const r=execute(dq,envelope(dq,i));assert.ok(r.report.findings.some(f=>f.code==='VOLUME_ANOMALY'));assert.equal(r.report.status,'BLOCKED');});
test('Access fixture only applies explicitly authorised joiner and privileged mover',()=>{
 const r=execute(access);assert.equal(r.report.metrics.applied,2);assert.equal(r.report.metrics.pending,2);
 assert.equal(r.report.directory.find(x=>x.person_id==='E03').enabled,true);
 assert.ok(r.report.risks.some(x=>x.code==='ORPHAN_ACCOUNT'));
 assert.ok(r.actions.some(x=>x.type==='security_escalation'));
});
test('Access wrong manager cannot approve',()=>{const i=loadFixture(access);i.approvals[0].actor='M02';const r=execute(access,envelope(access,i));assert.ok(r.report.pending.some(p=>p.person_id==='E01'));assert.ok(!r.report.directory.some(p=>p.person_id==='E01'));});
test('Access missing second approval blocks privileged role',()=>{const i=loadFixture(access);i.approvals=i.approvals.filter(a=>!(a.actor==='SEC01'||a.actor==='SEC02'));const r=execute(access,envelope(access,i));assert.ok(r.report.pending.some(p=>p.person_id==='E04'));assert.deepEqual(r.report.directory.find(p=>p.person_id==='E04').roles,['ledger.read']);});
test('Access valid decline vetoes approval',()=>{const i=loadFixture(access);i.approvals.push({...i.approvals[0],decision:'DECLINE'});const r=execute(access,envelope(access,i));assert.ok(r.report.pending.some(p=>p.person_id==='E01'&&p.status==='DECLINED'));});
test('Access expired leaver approval blocks revocation, reissue succeeds',()=>{
 const i=loadFixture(access);i.approvals[2].expires_at='2026-12-29T10:00:00Z';const r=execute(access,envelope(access,i));
 assert.equal(r.report.directory.find(p=>p.person_id==='E03').enabled,false);assert.deepEqual(r.report.directory.find(p=>p.person_id==='E03').roles,[]);
});
test('Access stale approval cannot authorize changed target policy',()=>{const i=loadFixture(access);i.policy_version='v2';const r=execute(access,envelope(access,i));assert.equal(r.report.metrics.applied,0);});
test('Access repeat run does not apply the same mutations',()=>{const r=execute(access);const e=envelope(access,loadFixture(access),r.state,1,'second');const next=execute(access,e);assert.equal(next.report.metrics.applied,0);});
test('Contract evidence and conflict checks protect the register',()=>{
 const r=execute(contract);assert.equal(r.report.metrics.evidence_verified,2);assert.equal(r.report.metrics.review_queue,2);
 assert.ok(r.report.review.find(x=>x.id==='C002').reasons.includes('notice_days:CONFLICTING_LINES'));
 assert.ok(r.report.review.find(x=>x.id==='C003').reasons.includes('annual_fee_pence:EVIDENCE_MISMATCH'));
 assert.equal(r.report.register.find(x=>x.id==='C001').notice_deadline,'2027-01-02');assert.ok(r.report.reminders.some(x=>x.bucket==='OVERDUE'));
});
test('Contract unavailable model fails closed',()=>{const r=execute(contract,envelope(contract),{model:{provider:'error',candidates:[]}});assert.equal(r.report.register.length,0);assert.equal(r.report.metrics.review_queue,4);});
test('Contract repeated candidate is not unique',()=>{const i=loadFixture(contract);i.mock_model_candidates.push(i.mock_model_candidates[0]);const r=execute(contract,envelope(contract,i));assert.ok(r.report.review.find(x=>x.id==='C001').reasons.includes('NO_UNIQUE_MODEL_RESULT'));});
test('Contract invalid calendar date blocked',()=>{const i=loadFixture(contract);i.mock_model_candidates[0].fields.end_date={value:'2027-02-30',page:1,quote:'End date: 2027-02-30'};const r=execute(contract,envelope(contract,i));assert.ok(r.report.review.find(x=>x.id==='C001').reasons.includes('end_date:MISSING_OR_INVALID'));});
test('Contract newer unverified revision suppresses old reminder',()=>{
 const first=execute(contract),i=loadFixture(contract);i.documents=[{...i.documents[0],revision:'v2',received_at:'2026-12-28T09:00:00Z'}];i.mock_model_candidates=[];
 const next=execute(contract,envelope(contract,i,first.state,1,'newrev'));assert.ok(!next.report.reminders.some(x=>x.id==='C001'));assert.ok(next.report.open_review.some(x=>x.id==='C001'));
});
test('Contract identical rerun keeps same reminder ids',()=>{const a=execute(contract),b=execute(contract,envelope(contract,loadFixture(contract),a.state,1,'second'));assert.deepEqual(b.actions.map(x=>x.id).sort(),a.actions.map(x=>x.id).sort());});
test('Incident deduplicates, correlates, raises severity and resolves independently',()=>{
 const r=execute(inc);assert.equal(r.report.metrics.duplicates,1);assert.equal(r.report.metrics.open,3);assert.equal(r.report.metrics.resolved,1);assert.equal(r.report.metrics.p1,1);
 const checkout=r.report.incidents.find(x=>x.id.endsWith('EV001'));assert.equal(checkout.event_count,2);assert.equal(checkout.response_minutes,20);
 assert.ok(r.actions.some(x=>x.type==='incident_sla_escalation'));
 assert.ok(r.report.recommendations.some(x=>x.risk==='sensitive'&&x.status==='AWAITING_APPROVAL'));
 assert.ok(r.report.manual_triage.some(x=>x.incident_id.endsWith('EV004')));
});
test('Incident repeat event IDs are not counted again',()=>{const first=execute(inc),next=execute(inc,envelope(inc,loadFixture(inc),first.state,1,'repeat'));assert.equal(next.report.metrics.accepted,0);assert.equal(next.report.metrics.duplicates,7);assert.equal(next.report.incidents.find(x=>x.id.endsWith('EV001')).event_count,2);});
test('Incident collision is rejected, not treated as new event',()=>{const i=loadFixture(inc);i.events[2].impact_pct=90;const r=execute(inc,envelope(inc,i));assert.ok(r.report.rejected.some(x=>x.reason==='ID_COLLISION'));});
test('Incident sensitive action requires an authorized, unexpired exact request',()=>{
 const first=execute(inc),i=loadFixture(inc);
 const request_id=first.report.recommendations.find(x=>x.risk==='sensitive').request_id;
 i.approvals=[{request_id,actor:'OBSERVER',decision:'APPROVE',at:'2026-12-28T09:55:00Z',expires_at:'2026-12-29T00:00:00Z'}];
 assert.ok(!execute(inc,envelope(inc,i)).actions.some(a=>a.type==='simulate_recovery_task'));
 i.approvals[0].actor='IC01';assert.ok(execute(inc,envelope(inc,i)).actions.some(a=>a.type==='simulate_recovery_task'));
 i.approvals[0].expires_at='2026-12-28T09:56:00Z';assert.ok(!execute(inc,envelope(inc,i)).actions.some(a=>a.type==='simulate_recovery_task'));
});
test('Incident hallucinated quote cannot become recovery task',()=>{const i=loadFixture(inc);i.mock_model_candidates[0].quote='Do something not in the runbook';const r=execute(inc,envelope(inc,i));assert.ok(r.report.manual_triage.some(x=>x.incident_id.endsWith('EV001')));assert.ok(!r.actions.some(a=>a.type==='simulate_recovery_task'));});
test('Incident recovery from a different environment cannot close production event',()=>{const i=loadFixture(inc);i.events.push({event_id:'EV007',service:'checkout',environment:'test',symptom:'latency',at:'2026-12-28T09:59:00Z',impact_pct:0,kind:'RECOVERED'});const r=execute(inc,envelope(inc,i));assert.equal(r.report.incidents.find(x=>x.id.endsWith('EV001')).status,'OPEN');assert.equal(r.report.incidents.find(x=>x.id.endsWith('EV005')).status,'RESOLVED');});
