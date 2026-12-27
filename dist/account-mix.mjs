import {PRODUCTS,makeSampleRows} from './data.mjs';
import {sum,moneyRound,scopeKey,rowKey,stageRows} from './domain.mjs';
import {validateWindows,windowRows,daysBetween} from './purchasing-insights.mjs';

export const ACCOUNT_TYPES=Object.freeze({'DEMO-HOSP-GPO':'GPO','DEMO-INF-GPO':'GPO','DEMO-COMM-STD':'Other','DEMO-HOSP-WAC':'WAC','DEMO-HOSP-340B':'340B','DEMO-INF-WAC':'WAC','DEMO-INF-340B':'340B'});
export const accountType=account=>ACCOUNT_TYPES[account]||'Unmapped';
export const MIX_TYPES=['WAC','GPO','340B','Other','Unmapped'];
export const mixKey=r=>JSON.stringify([r.supplier,r.item_id,r.location]);
export function makeMixSampleRows(){
 const rows=[];
 for(let month=7;month<=12;month++)for(const [prefix,location,items] of [['HOSP','Hospital pharmacy',[1,4,6]],['INF','Infusion center',[10,11]]])for(const type of ['WAC','340B']){
  items.forEach((pi,k)=>{
   const p=PRODUCTS[pi],prior=month<10,share=type==='WAC'?(prior ? .15 : .45):(prior ? .45 : .25),qty=Math.max(1,Math.round(p.qty*share));
   const price=moneyRound((prior?p.before:p.after)*(type==='WAC'?1.2:.72));
   const r={supplier:'McKesson',invoice_id:`DEMO-MIX-${prefix}-${type}-${month}`,line_id:String(k+1),invoice_date:`2026-${String(month).padStart(2,'0')}-16`,account:`DEMO-${prefix}-${type}`,location,item_id:p.id,item_description:p.name,category:p.category,package_quantity:qty,units_per_package:p.pack,unit_of_measure:p.uom,package_price:price,net_amount:moneyRound(qty*price),line_type:'Invoice'};
   rows.push(r);
   if(month===11&&type==='WAC'&&['DEMO-002','DEMO-012'].includes(p.id))rows.push({...r,invoice_id:'DEMO-CR-'+r.invoice_id,invoice_date:'2026-11-21',package_quantity:-1,net_amount:-price,line_type:'Credit'});
  });
 }
 return rows;
}
export const makeDemoRows=()=>[...makeSampleRows(),...makeMixSampleRows()];
export function ensureMixSamples(state){
 if(state.accountMixSeedVersion===1)return {state,added:[],errors:[]};
 const stage=stageRows(makeMixSampleRows(),state.rows);
 if(stage.errors.length)return {state,added:[],errors:stage.errors};
 const next={...state,rows:[...state.rows,...stage.added],accountMixSeedVersion:1,history:stage.added.length?[...state.history,{name:'WAC / GPO / 340B synthetic account mix scenario',format:'Sample dataset extension',rows:stage.added.length,net:stage.net,duplicates:stage.duplicates,at:'2026-12-27T12:00:00',id:'account-mix-v1'}]:state.history};
 return {state:next,added:stage.added,errors:[]};
}
function amounts(rows){
 const invoices=rows.filter(r=>r.package_quantity>0),purchaseUnits=sum(invoices,r=>r.package_quantity*r.units_per_package),purchaseSpend=sum(invoices,r=>r.net_amount);
 return {rows,net:moneyRound(sum(rows,r=>r.net_amount)),credits:moneyRound(sum(rows.filter(r=>r.package_quantity<0),r=>r.net_amount)),purchaseSpend:moneyRound(purchaseSpend),purchaseUnits,netUnits:sum(rows,r=>r.package_quantity*r.units_per_package),unitPrice:purchaseUnits>0?purchaseSpend/purchaseUnits:null};
}
const typeAmounts=rows=>Object.fromEntries(MIX_TYPES.map(t=>[t,amounts(rows.filter(r=>accountType(r.account)===t))]));
export function analyzeAccountMix(rows,w,scope={}){
 const error=validateWindows(w);if(error)throw new Error(error);
 const prior=windowRows(rows,w,scope,true),current=windowRows(rows,w,scope),byType=typeAmounts(current),priorByType=typeAmounts(prior);
 const keys=[...new Set([...prior,...current].map(mixKey))];
 const groups=keys.map(key=>{
  const old=prior.filter(r=>mixKey(r)===key),now=current.filter(r=>mixKey(r)===key),template=now[0]||old[0];
  const types=typeAmounts(now),priorTypes=typeAmounts(old),units=sum(MIX_TYPES,t=>types[t].purchaseUnits),oldUnits=sum(MIX_TYPES,t=>priorTypes[t].purchaseUnits);
  const mappings=new Set([...old,...now].map(r=>[r.units_per_package,r.unit_of_measure].join('|'))),compatible=mappings.size===1;
  const wacShare=compatible&&units>0?types.WAC.purchaseUnits/units*100:null,priorWacShare=compatible&&oldUnits>0?priorTypes.WAC.purchaseUnits/oldUnits*100:null;
  const wacAccounts=[...new Set(types.WAC.rows.filter(r=>r.package_quantity>0).map(r=>r.account))];
  const source=wacAccounts.length===1?types.WAC.rows.find(r=>r.account===wacAccounts[0]):null;
  const choices=compatible&&source&&types.WAC.unitPrice!==null?['GPO','340B'].filter(t=>types[t].unitPrice!==null&&types[t].unitPrice<types.WAC.unitPrice):[];
  return {...template,key,priorRows:old,currentRows:now,types,priorTypes,compatible,wacShare,priorWacShare,wacShareDelta:wacShare===null||priorWacShare===null?null:wacShare-priorWacShare,sourceKey:source?scopeKey(source):null,sourceAccount:source?.account||null,choices,
   signal:!compatible?'Package mapping review':types.WAC.purchaseUnits>0?(priorWacShare!==null&&wacShare-priorWacShare>=5?'WAC share increased':'WAC purchasing review'):'No WAC purchases'};
 }).sort((a,b)=>b.types.WAC.purchaseSpend-a.types.WAC.purchaseSpend);
 const totalPurchaseSpend=sum(MIX_TYPES,t=>byType[t].purchaseSpend),net=moneyRound(sum(current,r=>r.net_amount));
 return {windows:{...w},prior,current,byType,priorByType,totalPurchaseSpend,net,currentDays:daysBetween(w.start,w.end),groups};
}
export function mixFindingSnapshot(g,a){return {version:1,type:'Account mix review',scope:g.sourceKey,groupKey:g.key,item_id:g.item_id,account:g.sourceAccount,location:g.location,windows:{...a.windows},signal:g.signal,wacShare:g.wacShare,priorWacShare:g.priorWacShare,
 evidence:[...g.priorRows,...g.currentRows].map(r=>[rowKey(r),r.invoice_date,r.package_quantity,r.units_per_package,r.net_amount,accountType(r.account)]).sort((a,b)=>a[0].localeCompare(b[0]))};}
export function mixScenario(g,a,type,units){
 if(!g.compatible||!g.sourceKey||!g.choices.includes(type))throw new Error('Choose a comparable observed GPO or 340B reference price for this item and location.');
 if(!Number.isInteger(units)||units<1||units>g.types.WAC.purchaseUnits)throw new Error('Enter a positive whole-number scenario quantity no greater than current purchased WAC units.');
 const baseline=g.types.WAC.unitPrice,target=g.types[type].unitPrice,monthlyUnits=Math.max(1,Math.round(units/a.currentDays*365/12));
 const next=new Date(a.windows.end+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);
 const referenceAccounts=[...new Set(g.types[type].rows.map(r=>r.account))];
 return {title:('Account mix review: '+g.item_description).slice(0,100),baseline,target,monthlyUnits,start:next.toISOString().slice(0,10),status:'Proposed',measurementMode:'account-mix-planning',
  mixFinding:{...mixFindingSnapshot(g,a),referenceType:type,referenceAccounts,assumedUnits:units,baseline,target,projectedAnnual:moneyRound((baseline-target)*monthlyUnits*12)},
  notes:`Synthetic account mix scenario for ${g.sourceAccount}: assume ${units} ${g.unit_of_measure} units from ${a.windows.start} to ${a.windows.end} could use the observed ${type} reference cost. WAC cost per base unit $${baseline.toFixed(4)}; reference cost $${target.toFixed(4)}. Account eligibility, contract availability and operational feasibility are unverified. This scenario is planning only; no purchase transfer or realized savings is claimed. Forecast uses a rounded monthly volume of ${monthlyUnits} units. Reconcile cross-account movements before measuring savings.`};
}
export function mixExport(a){return a.groups.map(g=>({sample_data:'SYNTHETIC',prior_start:a.windows.priorStart,prior_end:a.windows.priorEnd,current_start:a.windows.start,current_end:a.windows.end,item_id:g.item_id,item:g.item_description,location:g.location,base_unit:g.unit_of_measure,units_per_package:g.units_per_package,wac_net:g.types.WAC.net,gpo_net:g.types.GPO.net,'340b_net':g.types['340B'].net,other_net:g.types.Other.net,unmapped_net:g.types.Unmapped.net,wac_purchased_units:g.types.WAC.purchaseUnits,gpo_purchased_units:g.types.GPO.purchaseUnits,'340b_purchased_units':g.types['340B'].purchaseUnits,wac_quantity_share_percent:g.wacShare??'',prior_wac_quantity_share_percent:g.priorWacShare??'',wac_share_change_percentage_points:g.wacShareDelta??'',signal:g.signal}));}
