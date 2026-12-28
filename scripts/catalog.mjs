export const catalog = {
  '01-data-quality': {name:'Enterprise 01 | Data quality and reliability',slug:'data-quality',stages:[
    ['Normalize source snapshots','normalize.js'],['Validate rows and freshness','validate.js'],['Reconcile and detect anomalies','reconcile.js'],['Build quality report and outbox','report.js']
  ]},
  '02-access-governance': {name:'Enterprise 02 | Access governance',slug:'access-governance',stages:[
    ['Validate HR and directory snapshot','validate.js'],['Plan role changes and risks','plan.js'],['Check exact approval and simulate change','approve.js'],['Build access audit and outbox','report.js']
  ]},
  '03-contract-intelligence': {name:'Enterprise 03 | Contract intelligence',slug:'contract-intelligence',model:true,stages:[
    ['Prepare contract pages','prepare.js'],['Verify model evidence','verify.js'],['Schedule renewals and route review','schedule.js'],['Build contract report and outbox','report.js']
  ]},
  '04-incident-response': {name:'Enterprise 04 | IT incident response',slug:'incident-response',model:true,webhook:true,stages:[
    ['Validate events and deduplicate','validate.js'],['Correlate incidents and retrieve runbooks','correlate.js'],['Verify recommendation and approval','recommend.js'],['Build incident report and outbox','report.js']
  ]}
};
