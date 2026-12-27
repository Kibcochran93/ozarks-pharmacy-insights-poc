import {PRODUCTS} from './data.mjs';
import {scopeKey,rowKey,sum,moneyRound} from './domain.mjs';
import {windowRows,daysBetween} from './purchasing-insights.mjs';
const names=['Sodium chloride','Cefazolin','Pantoprazole','Ondansetron','Enoxaparin','Insulin glargine','Albumin','Acetaminophen','Amoxicillin','Levothyroxine','Pembrolizumab','Iron sucrose'];
const subclasses=['IV solution','Injection vial','Injection vial','Injection vial','Prefilled syringe','Injection vial','Infusion vial','IV solution','Oral capsule','Oral tablet','Infusion vial','Infusion vial'];
export const CATALOG=[...PRODUCTS.map((p,k)=>({item_id:p.id,ndc:'DEMO-NDC-'+String(k+1).padStart(5,'0'),generic:names[k],brand:k%3===0?'Sample brand '+(k+1):'Unbranded sample',drugClass:p.category,subclass:subclasses[k],description:p.name,units_per_package:p.pack,unit_of_measure:p.uom,provenance:'Synthetic catalog v1'})),
 {item_id:'DEMO-013',ndc:'DEMO-NDC-00013',generic:'Cefazolin',brand:'Sample manufacturer B',drugClass:'Anti-infectives',subclass:'Injection vial',description:'Cefazolin 1 g injection · sample manufacturer B',units_per_package:10,unit_of_measure:'vial',provenance:'Synthetic catalog v1'},
 {item_id:'DEMO-014',ndc:'DEMO-NDC-00014',generic:'Ondansetron',brand:'Sample presentation B',drugClass:'Supportive care',subclass:'Injection vial',description:'Ondansetron 4 mg / 2 mL · sample presentation B',units_per_package:25,unit_of_measure:'vial',provenance:'Synthetic catalog v1'}];
export function validateCatalog(catalog=CATALOG){
 const issues=[],ids=new Set(),ndcs=new Map();
 for(const p of catalog){
  if(ids.has(p.item_id))issues.push({item_id:p.item_id,message:'Duplicate supplier-item mapping.'});ids.add(p.item_id);
  if(!/^DEMO-NDC-\d{5}$/.test(p.ndc)||!p.generic||!p.brand||!p.drugClass||!p.subclass||!p.provenance||!Number.isInteger(p.units_per_package)||p.units_per_package<1||!p.unit_of_measure)issues.push({item_id:p.item_id,message:'Incomplete or invalid sample catalog record.'});
  const definition=JSON.stringify([p.generic,p.brand,p.units_per_package,p.unit_of_measure,p.description,p.drugClass,p.subclass]);
  if(ndcs.has(p.ndc)&&ndcs.get(p.ndc).definition!==definition){issues.push({item_id:p.item_id,message:'Conflicting definitions for the same sample NDC.'},{item_id:ndcs.get(p.ndc).item_id,message:'Conflicting definitions for the same sample NDC.'});}else ndcs.set(p.ndc,{definition,item_id:p.item_id});
 }
 return issues;
}
export function resolveProduct(row,catalog=CATALOG){
 const matches=catalog.filter(p=>p.item_id===row.item_id);if(matches.length!==1)return {valid:false,product:null,reason:matches.length?'Ambiguous item mapping':'Unmapped supplier item'};
 const product=matches[0],bad=validateCatalog(catalog).find(e=>e.item_id===row.item_id);
 if(bad)return {valid:false,product,reason:bad.message};
 if(row.units_per_package!==product.units_per_package||row.unit_of_measure!==product.unit_of_measure)return {valid:false,product,reason:'Invoice package or base unit differs from catalog'};
 return {valid:true,product,reason:'Sample mapping checked'};
}
const positive=r=>r.package_quantity>0&&r.line_type!=='Credit';
export function newProductQueue(rows,w,scope={},catalog=CATALOG){
 const current=windowRows(rows,w,scope),groups=new Map();
 for(const r of current){if(!positive(r))continue;const m=resolveProduct(r,catalog),id=m.valid?m.product.ndc:r.item_id,key=JSON.stringify([id,r.location,r.account]);if(!groups.has(key))groups.set(key,{key,...r,mapping:m,positiveRows:[]});groups.get(key).positiveRows.push(r);}
 const queue=[];
 for(const g of groups.values()){
  const match=r=>{const m=resolveProduct(r,catalog);return g.mapping.valid?m.valid&&m.product.ndc===g.mapping.product.ndc:r.item_id===g.item_id;};
  const firstCurrent=g.positiveRows.map(r=>r.invoice_date).sort()[0];
  const earlier=rows.filter(r=>positive(r)&&r.supplier===g.supplier&&r.invoice_date<firstCurrent&&match(r)),facility=earlier.filter(r=>r.location===g.location),account=facility.filter(r=>r.account===g.account);
  const inPrior=facility.filter(r=>r.invoice_date>=w.priorStart&&r.invoice_date<=w.priorEnd);
  const classification=!g.mapping.valid?'Mapping review':!facility.length?'New to facility':!account.length?'New to account':!inPrior.length?'Absent in prior window':null;
  if(!classification)continue;
  const evidence=current.filter(r=>r.supplier===g.supplier&&r.location===g.location&&r.account===g.account&&match(r));
  const allDates=[...facility,...g.positiveRows].map(r=>r.invoice_date).sort();
  queue.push({...g,classification,organizationFirst:!earlier.length,sourceKey:scopeKey(g),currentRows:evidence,historyRows:facility,otherAccountRows:facility.filter(r=>r.account!==g.account),firstFacilityDate:allDates[0],firstAccountDate:[...account,...g.positiveRows].map(r=>r.invoice_date).sort()[0],net:moneyRound(sum(evidence,r=>r.net_amount)),purchasedUnits:sum(g.positiveRows,r=>r.package_quantity*r.units_per_package),latestDate:g.positiveRows.map(r=>r.invoice_date).sort().at(-1)});
 }
 return queue.sort((a,b)=>({'Mapping review':0,'New to facility':1,'New to account':2,'Absent in prior window':3}[a.classification]-{'Mapping review':0,'New to facility':1,'New to account':2,'Absent in prior window':3}[b.classification])||b.net-a.net);
}
export function productFindingSnapshot(g,w){return {version:1,type:'New product review',scope:g.sourceKey,key:g.key,item_id:g.item_id,account:g.account,location:g.location,ndc:g.mapping.product?.ndc||'',classification:g.classification,windows:{...w},firstFacilityDate:g.firstFacilityDate,evidence:[...g.currentRows,...g.historyRows].map(r=>[rowKey(r),r.invoice_date,r.package_quantity,r.units_per_package,r.net_amount]).sort((a,b)=>a[0].localeCompare(b[0]))};}
export function productDraft(g,w){
 if(!g.mapping.valid||new Set(g.positiveRows.map(r=>r.item_id)).size!==1)return null;const packs=sum(g.positiveRows,r=>r.package_quantity),cost=sum(g.positiveRows,r=>r.net_amount),baseline=cost/packs/g.units_per_package;
 if(baseline<=0)return null;
 const next=new Date(w.end+'T00:00:00Z');next.setUTCDate(next.getUTCDate()+1);
 return {title:('Review new purchase: '+g.item_description).slice(0,100),baseline,target:baseline*.9,monthlyUnits:Math.max(1,Math.round(g.purchasedUnits/daysBetween(w.start,w.end)*365/12)),start:next.toISOString().slice(0,10),status:'Proposed',productFinding:productFindingSnapshot(g,w),notes:`${g.classification}; first observed at facility ${g.firstFacilityDate}. Sample mapping ${g.mapping.product.ndc}. The 10% target is an editable planning assumption, not a supplier quote or clinical interchange recommendation. Review price and purchasing purpose before activation.`};
}
export function hierarchyRecords(rows,filters={},catalog=CATALOG){return catalog.filter(p=>['drugClass','subclass','generic','brand'].every(k=>!filters[k]||filters[k]===p[k])&&[p.ndc,p.item_id,p.description,p.generic,p.brand,p.drugClass,p.subclass].join(' ').toLowerCase().includes((filters.search||'').toLowerCase())).map(p=>({...p,issues:[...validateCatalog(catalog).filter(i=>i.item_id===p.item_id),...rows.filter(r=>r.item_id===p.item_id&&!resolveProduct(r,catalog).valid).map(r=>({message:resolveProduct(r,catalog).reason}))],rowCount:rows.filter(r=>r.item_id===p.item_id).length}));}
