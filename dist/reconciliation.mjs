// Sample purchasing attribution. No eligibility determination or authenticated approval.
import {accountType} from './account-mappings.mjs';
const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const round=n=>Math.round((n+Math.sign(n)*Number.EPSILON)*100)/100;
const key=r=>JSON.stringify([r.supplier,r.account,r.invoice_id,r.line_id]);
const days=(start,end)=>Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const between=(d,start,end)=>d>=start&&d<=end;
const sameItem=(r,i)=>r.item_id===i.item_id&&r.location===i.location&&r.supplier==='McKesson';
const netUnits=rows=>sum(rows,r=>r.package_quantity*r.units_per_package);
const zero=(reason='')=>({rows:[],baseline:0,actual:0,savings:0,units:0,reason});
export function reconciliationPreview(i,rows,c,initiatives=[]){
 const errors=[];
 if(!c||!['priorStart','priorEnd','start','end'].every(k=>validDate(c[k])))return {errors:['Enter valid baseline and reconciliation dates.'],allocations:[],capacity:0};
 if(c.priorStart>c.priorEnd||c.start>c.end||c.priorEnd>=c.start||c.start<i.start)errors.push('Use a prior baseline window and a later reconciliation window on or after the initiative effective date.');
 if(accountType(i.account)!=='WAC'||!['GPO','340B'].includes(accountType(c.destinationAccount))||c.destinationType!==accountType(c.destinationAccount)||c.destinationAccount===i.account)errors.push('Choose a mapped WAC source and a distinct mapped GPO or 340B destination account.');
 if(!/^DEMO-NDC-\d{5}$/.test(c.ndc||''))errors.push('A checked sample NDC mapping is required.');
 if(!Number.isFinite(i.baseline)||i.baseline<=0)errors.push('The source acquisition-cost baseline must be positive.');
 const priorSource=rows.filter(r=>sameItem(r,i)&&r.account===i.account&&between(r.invoice_date,c.priorStart,c.priorEnd));
 const priorDestination=rows.filter(r=>sameItem(r,i)&&r.account===c.destinationAccount&&between(r.invoice_date,c.priorStart,c.priorEnd));
 const postSource=rows.filter(r=>sameItem(r,i)&&r.account===i.account&&between(r.invoice_date,c.start,c.end));
 const postDestination=rows.filter(r=>sameItem(r,i)&&r.account===c.destinationAccount&&between(r.invoice_date,c.start,c.end));
 const all=[...priorSource,...priorDestination,...postSource,...postDestination];
 if(new Set(all.map(r=>r.units_per_package+'|'+r.unit_of_measure)).size!==1)errors.push('Source and destination package/base-unit mappings must agree.');
 if(!priorSource.length||netUnits(priorSource)<=0)errors.push('Positive net baseline purchasing is required on the WAC source account.');
 if(!postSource.length||!postDestination.length)errors.push('Both source and destination purchasing evidence is required after the effective date.');
 const baselineDays=days(c.priorStart,c.priorEnd),postDays=days(c.start,c.end);
 const sourceUnits=netUnits(postSource),destinationUnits=netUnits(postDestination),sourceExpected=netUnits(priorSource)/baselineDays*postDays,destinationExpected=netUnits(priorDestination)/baselineDays*postDays;
 if(sourceUnits<0||destinationUnits<=0)errors.push('Reconcile signed quantities and credits before attributing savings.');
 const sourceReduction=Math.max(0,sourceExpected-sourceUnits),destinationIncrease=Math.max(0,destinationUnits-destinationExpected),capacity=Math.max(0,Math.floor(Math.min(sourceReduction,destinationIncrease,destinationUnits)+1e-8));
 if(!Number.isInteger(c.confirmedUnits)||c.confirmedUnits<1||c.confirmedUnits>capacity)errors.push('Confirmed shifted units must be a whole number from 1 to '+capacity+'.');
 for(const other of initiatives){const r=other.reconciliation;if(other.id!==i.id&&other.status!=='Proposed'&&other.measurementMode==='account-mix-reconciled'&&other.item_id===i.item_id&&other.location===i.location&&r?.destinationAccount===c.destinationAccount&&r.start<=c.end&&r.end>=c.start)errors.push('Another initiative already reserves this destination item/account in an overlapping window.');}
 const evidence=all.map(r=>[key(r),r.invoice_date,r.package_quantity,r.units_per_package,r.unit_of_measure,r.net_amount]).sort((a,b)=>a[0].localeCompare(b[0]));
 const evidenceSignature=JSON.stringify([i.item_id,i.account,i.location,i.baseline,i.start,c.ndc,c.destinationAccount,c.destinationType,c.priorStart,c.priorEnd,c.start,c.end,c.confirmedUnits,evidence]);
 const fraction=destinationUnits>0?c.confirmedUnits/destinationUnits:0;
 const allocations=postDestination.map(r=>({...r,allocationFraction:fraction,allocatedUnits:r.package_quantity*r.units_per_package*fraction,allocatedAmount:r.net_amount*fraction}));
 return {errors:[...new Set(errors)],priorSource,priorDestination,postSource,postDestination,baselineDays,postDays,sourceExpected,sourceUnits,destinationExpected,destinationUnits,sourceReduction,destinationIncrease,capacity,evidenceSignature,allocations,
  baseline:round(i.baseline*c.confirmedUnits),actual:round(sum(allocations,r=>r.allocatedAmount)),savings:round(i.baseline*c.confirmedUnits-sum(allocations,r=>r.allocatedAmount))};
}
export function approveReconciliation(i,rows,config,initiatives=[]){
 for(const field of ['reviewer','eligibilityReference','movementReference','notes'])if(typeof config[field]!=='string'||config[field].trim().length<5)throw new Error('Enter a sample reviewer, eligibility reference, movement reference, and reconciliation note (at least five characters each).');
 const p=reconciliationPreview(i,rows,config,initiatives);if(p.errors.length)throw new Error(p.errors.join(' '));
 return {...config,evidenceSignature:p.evidenceSignature,recordedSavings:p.savings,recordedAt:new Date().toISOString(),reviewKind:'Editable sample reconciliation'};
}
export function reconciliationContext(rows,initiatives){
 const context=new Map();
 for(const i of initiatives.filter(i=>i.measurementMode==='account-mix-reconciled'&&i.status!=='Proposed')){
  const p=reconciliationPreview(i,rows,i.reconciliation,initiatives),current=!p.errors.length&&p.evidenceSignature===i.reconciliation?.evidenceSignature;
  context.set(i.id,{...p,current,reason:p.errors.length?p.errors.join(' '):current?'Current sample reconciliation':'Invoice evidence or financial assumptions changed. Reconcile again.'});
 }
 return context;
}
export function projectMeasurementRows(rows,initiatives){
 const context=reconciliationContext(rows,initiatives),reserved=new Map();
 for(const p of context.values())if(p.current)for(const r of p.allocations)reserved.set(key(r),(reserved.get(key(r))||0)+r.allocationFraction);
 const projected=rows.map(r=>({...r,savingsReservedFraction:Math.min(1,Math.max(0,reserved.get(key(r))||0))}));
 Object.defineProperty(projected,'reconciliationContext',{value:context});return projected;
}
export function reconciledMeasurement(i,rows,start,end){
 const p=rows.reconciliationContext?.get(i.id);if(!p?.current)return zero(p?.reason||'A current reconciliation context is required.');
 const selected=p.allocations.filter(r=>between(r.invoice_date,start,end));
 const evidence=selected.map(r=>({...r,package_quantity:r.package_quantity*r.allocationFraction,net_amount:r.allocatedAmount,attribution_share:r.allocationFraction}));
 const units=sum(selected,r=>r.allocatedUnits),actual=sum(selected,r=>r.allocatedAmount),baseline=i.baseline*units;
 return {rows:evidence,baseline:round(baseline),actual:round(actual),savings:round(baseline-actual),units};
}
