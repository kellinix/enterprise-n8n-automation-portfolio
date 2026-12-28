// Shared Code-node helper. Build embeds this file in each stage; no external
// packages, filesystem, secrets or network are needed in the n8n Code sandbox.
const j = $input.first().json;
const ensure = (ok, msg) => { if (!ok) throw new Error(msg); };
const iso = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,19) === s.slice(0,19);
const date = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
const canon = s => String(s ?? '').trim().replace(/\s+/g,' ');
const safeKey = s => typeof s === 'string' && /^[A-Za-z0-9_.:-]{1,100}$/.test(s) && !['__proto__','constructor','prototype'].includes(s);
const unique = xs => [...new Set(xs)].sort();
const hours = (later, earlier) => (Date.parse(later)-Date.parse(earlier))/3600000;
const addAction = (id, type, payload) => { j.actions ||= []; j.actions.push({id,type,payload}); };
const result = () => [{json:j}];
const start = () => {
  ensure(safeKey(j.run_id),'Invalid run_id');
  ensure(iso(j.now),'Provide an ISO UTC clock');
  ensure(Number.isInteger(j.expected_revision) && j.expected_revision>=0,'Invalid revision');
  ensure(j.input && typeof j.input==='object' && !Array.isArray(j.input),'Input must be an object');
  j.state ||= {}; j.actions=[]; j.work={};
};
const finish = report => [{json:{project:j.project,run_id:j.run_id,expected_revision:j.expected_revision,state:j.state,report,actions:j.actions}}];
