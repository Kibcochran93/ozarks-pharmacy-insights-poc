import {makeDemoRows,analyzeAccountMix,mixScenario} from './account-mix.mjs';
import {makeInitiatives} from './data.mjs';
import {CATALOG} from './product-catalog.mjs';
import {moneyRound,stageRows,scopeKey,sum,PERIODS} from './domain.mjs';
function row(item,account,location,date,qty,price,id,line='1'){
 const p=CATALOG.find(p=>p.item_id===item);return {supplier:'McKesson',invoice_id:id,line_id:line,invoice_date:date,account,location,item_id:item,item_description:p.description,category:p.drugClass,package_quantity:qty,units_per_package:p.units_per_package,unit_of_measure:p.unit_of_measure,package_price:price,net_amount:moneyRound(qty*price),line_type:qty<0?'Credit':'Invoice'};
}
export function makeWorkflowSampleRows(){return [
 row('DEMO-013','DEMO-HOSP-GPO','Hospital pharmacy','2026-12-18',20,19.5,'DEMO-NEW-1301'),
 row('DEMO-003','DEMO-HOSP-WAC','Hospital pharmacy','2026-12-18',8,42,'DEMO-NEW-1302'),
 row('DEMO-012','DEMO-HOSP-WAC','Hospital pharmacy','2026-12-18',12,67.2,'DEMO-NEW-1303'),
 row('DEMO-014','DEMO-COMM-STD','Community pharmacy','2026-03-15',6,15,'DEMO-HIST-1401'),
 row('DEMO-014','DEMO-COMM-STD','Community pharmacy','2026-12-18',8,14,'DEMO-NEW-1402'),
 row('DEMO-002','DEMO-HOSP-WAC','Hospital pharmacy','2027-01-15',15,21.84,'DEMO-JAN-HOSP-WAC','1'),
 row('DEMO-002','DEMO-HOSP-GPO','Hospital pharmacy','2027-01-15',150,18,'DEMO-JAN-HOSP-GPO','1'),
 row('DEMO-002','DEMO-HOSP-GPO','Hospital pharmacy','2027-01-20',-2,18,'DEMO-JAN-CR-HOSP-GPO','1'),
 row('DEMO-002','DEMO-HOSP-340B','Hospital pharmacy','2027-01-15',50,13.1,'DEMO-JAN-HOSP-340B','1'),
 row('DEMO-012','DEMO-INF-WAC','Infusion center','2027-01-15',30,67.2,'DEMO-JAN-INF-WAC','1'),
 row('DEMO-012','DEMO-INF-GPO','Infusion center','2027-01-15',230,55,'DEMO-JAN-INF-GPO','1'),
 row('DEMO-012','DEMO-INF-340B','Infusion center','2027-01-15',65,40.32,'DEMO-JAN-INF-340B','1')
];}
export const makeWorkflowRows=()=>[...makeDemoRows(),...makeWorkflowSampleRows()];
export function workflowDemoInitiative(rows){
 const a=analyzeAccountMix(rows,PERIODS.q4),g=a.groups.find(g=>g.item_id==='DEMO-002'&&g.location==='Hospital pharmacy');
 const draft=mixScenario(g,a,'GPO',405);
 return {...draft,id:'demo-mix-reconciliation',item_id:g.item_id,account:g.sourceAccount,location:g.location,owner:'Demo purchasing reviewer',review:null,notes:draft.notes+' January 2027 sample evidence is available for reconciliation.'};
}
export const makeWorkflowInitiatives=rows=>[...makeInitiatives(rows),workflowDemoInitiative(rows)];
export function ensureWorkflowSamples(state){
 if(state.workflowSeedVersion===1)return {state,added:[],errors:[]};
 const stage=stageRows(makeWorkflowSampleRows(),state.rows);if(stage.errors.length)return {state,added:[],errors:stage.errors};
 const rows=[...state.rows,...stage.added],demo=workflowDemoInitiative(rows),initiatives=state.initiatives.some(i=>scopeKey(i)===scopeKey(demo))?state.initiatives:[...state.initiatives,demo];
 return {state:{...state,rows,initiatives,workflowSeedVersion:1,productReviews:state.productReviews||{},history:stage.added.length?[...state.history,{id:'workflow-seed-v1',name:'New product and later-period reconciliation sample',format:'Synthetic workflow extension',rows:stage.added.length,net:moneyRound(sum(stage.added,r=>r.net_amount)),duplicates:stage.duplicates,at:'2026-12-27T16:00:00'}]:state.history},added:stage.added,errors:[]};
}
