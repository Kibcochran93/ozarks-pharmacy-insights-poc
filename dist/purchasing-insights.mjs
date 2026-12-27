import {sum,moneyRound,scopeKey,groupRows,inRange,rowKey} from './domain.mjs';

const dateValue=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function validateWindows(w){
  if(!w||!['priorStart','priorEnd','start','end'].every(k=>dateValue(w[k])))return 'Enter four valid dates.';
  if(w.priorStart>w.priorEnd||w.start>w.end)return 'Each start date must be on or before its end date.';
  if(w.priorEnd>=w.start)return 'The prior period must end before the current period begins.';
  return '';
}
export function daysBetween(start,end){return Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;}
export const windowRows=(rows,w,scope={},prior=false)=>rows.filter(r=>inRange(r,prior?w.priorStart:w.start,prior?w.priorEnd:w.end)&&(!scope.location||r.location===scope.location)&&(!scope.account||r.account===scope.account));
export function comparePeriods(rows,w,scope={}){
  const error=validateWindows(w);if(error)throw new Error(error);
  const prior=windowRows(rows,w,scope,true),current=windowRows(rows,w,scope),priorDays=daysBetween(w.priorStart,w.priorEnd),currentDays=daysBetween(w.start,w.end);
  const old=new Map(groupRows(prior).map(g=>[g.key,g])),now=new Map(groupRows(current).map(g=>[g.key,g]));
  const groups=[...new Set([...old.keys(),...now.keys()])].map(key=>{
    const p=old.get(key),c=now.get(key),g=c||p;
    const hasPrior=!!p?.purchasePackages,hasCurrent=!!c?.purchasePackages;
    const compatible=!p||!c||(p.units_per_package===c.units_per_package&&p.unit_of_measure===c.unit_of_measure);
    const priorPrice=hasPrior?p.avg:null,currentPrice=hasCurrent?c.avg:null;
    const priceDelta=hasPrior&&hasCurrent&&compatible?currentPrice-priorPrice:null;
    const priorDaily=(p?.net||0)/priorDays,currentDaily=(c?.net||0)/currentDays;
    const purchasedUnits=(c?.purchasePackages||0)*g.units_per_package;
    return {...g,key,priorRows:p?.rows||[],currentRows:c?.rows||[],priorNet:moneyRound(p?.net||0),currentNet:moneyRound(c?.net||0),priorDaily,currentDaily,dailyDelta:currentDaily-priorDaily,
      dailyChange:p&&p.net>0?(currentDaily-priorDaily)/priorDaily*100:null,priorPrice,currentPrice,priceDelta,
      priceChange:priceDelta!==null&&priorPrice>0?priceDelta/priorPrice*100:null,
      priceImpact:priceDelta===null?null:moneyRound(priceDelta*(c?.purchasePackages||0)),
      annualPriceImpact:priceDelta===null?null:moneyRound(priceDelta*(c?.purchasePackages||0)/currentDays*365),
      purchasedUnits,hasPrior,hasCurrent,compatible,signal:!compatible?'Mapping review':!hasCurrent?'No current purchases':!hasPrior?'No prior purchases':priceDelta>0.000001?'Price increase':priceDelta<-.000001?'Price decrease':'Unchanged'};
  }).sort((a,b)=>Math.abs(b.dailyDelta)-Math.abs(a.dailyDelta));
  const priorNet=moneyRound(sum(prior,r=>r.net_amount)),currentNet=moneyRound(sum(current,r=>r.net_amount));
  return {windows:{...w},prior,current,priorDays,currentDays,priorNet,currentNet,priorDaily:priorNet/priorDays,currentDaily:currentNet/currentDays,
    dailyChange:prior.length&&priorNet>0?(currentNet/currentDays-priorNet/priorDays)/(priorNet/priorDays)*100:null,groups};
}
export function invoiceKey(r){return JSON.stringify([r.supplier,r.account,r.invoice_id]);}
export function invoiceSummaries(rows){
  const map=new Map();for(const r of rows){const key=invoiceKey(r);if(!map.has(key))map.set(key,{...r,key,rows:[],total:0});const g=map.get(key);g.rows.push(r);g.total=moneyRound(g.total+r.net_amount);}
  return [...map.values()].sort((a,b)=>b.invoice_date.localeCompare(a.invoice_date)||a.invoice_id.localeCompare(b.invoice_id));
}
export function findingSnapshot(group,comparison){
  const w=comparison.windows;
  return {version:1,type:'Acquisition price review',scope:group.key,item_id:group.item_id,account:group.account,location:group.location,windows:{...w},
    priorPrice:group.priorPrice,currentPrice:group.currentPrice,priceImpact:group.priceImpact,annualPriceImpact:group.annualPriceImpact,signal:group.signal,
    priorNet:group.priorNet,currentNet:group.currentNet,evidence:[...group.priorRows,...group.currentRows].map(r=>[rowKey(r),r.invoice_date,r.package_quantity,r.net_amount]).sort((a,b)=>a[0].localeCompare(b[0]))};
}
export function findingDraft(g,comparison){
  if(g.priceDelta===null||Math.abs(g.priceDelta)<.000001||!g.hasPrior||!g.hasCurrent||!g.compatible)return null;
  const baseline=Math.max(g.priorPrice,g.currentPrice)/g.units_per_package,target=Math.min(g.priorPrice,g.currentPrice)/g.units_per_package;
  const next=new Date(comparison.windows.end+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);
  return {baseline,target,monthlyUnits:Math.max(1,Math.round(g.purchasedUnits/comparison.currentDays*365/12)),start:next.toISOString().slice(0,10),
    title:g.item_description+' price review',status:'Proposed',finding:findingSnapshot(g,comparison),
    notes:`Sample price finding: ${comparison.windows.priorStart} to ${comparison.windows.priorEnd} versus ${comparison.windows.start} to ${comparison.windows.end}. Positive-invoice weighted average package price: $${g.priorPrice.toFixed(2)} to $${g.currentPrice.toFixed(2)}. Baseline/target are proposed assumptions, not a supplier quote. Confirm the target and effective date before activation. Price impact is not realized savings.`};
}
export function sameFindingEvidence(finding,g,comparison){return finding?.scope===g.key&&['priorStart','priorEnd','start','end'].every(k=>finding.windows?.[k]===comparison.windows[k])&&JSON.stringify(finding?.evidence)===JSON.stringify(findingSnapshot(g,comparison).evidence);}
