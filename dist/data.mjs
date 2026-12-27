import {moneyRound,signature,measurement} from './domain.mjs';
export const PRODUCTS=[
 ['DEMO-001','Sodium chloride 0.9%, 1 L','IV fluids',24,'bag',187.20,218.40,170],
 ['DEMO-002','Cefazolin 1 g injection','Anti-infectives',10,'vial',22.40,18.20,120],
 ['DEMO-003','Pantoprazole 40 mg injection','Gastrointestinal',10,'vial',48,35,110],
 ['DEMO-004','Ondansetron 4 mg / 2 mL','Supportive care',25,'vial',16.25,14,80],
 ['DEMO-005','Enoxaparin 40 mg / 0.4 mL','Anticoagulants',10,'syringe',88,79,95],
 ['DEMO-006','Insulin glargine 100 units / mL','Diabetes',1,'vial',112,116,50],
 ['DEMO-007','Albumin 25%, 50 mL','Plasma products',1,'vial',110,135,45],
 ['DEMO-008','Acetaminophen 1 g / 100 mL','Analgesics',24,'bag',912,840,20],
 ['DEMO-009','Amoxicillin 500 mg','Anti-infectives',100,'capsule',12,11,85],
 ['DEMO-010','Levothyroxine 50 mcg','Endocrine',90,'tablet',15,14.50,100],
 ['DEMO-011','Pembrolizumab 100 mg / 4 mL','Oncology',1,'vial',9200,9380,14],
 ['DEMO-012','Iron sucrose 100 mg / 5 mL','Infusion therapy',1,'vial',64,56,180]
].map(([id,name,category,pack,uom,before,after,qty])=>({id,name,category,pack,uom,before,after,qty}));
export const ACCOUNTS=[
 {id:'DEMO-HOSP-GPO',location:'Hospital pharmacy',ship:'DEMO-HOSP',items:[0,1,2,3,4,5,6,7],factor:1},
 {id:'DEMO-COMM-STD',location:'Community pharmacy',ship:'DEMO-COMM',items:[3,5,8,9],factor:0.7},
 {id:'DEMO-INF-GPO',location:'Infusion center',ship:'DEMO-INF',items:[0,3,10,11],factor:1}
];
export function makeSampleRows(){
 const rows=[];let inv=1000;
 for(let m=7;m<=12;m++)for(const a of ACCOUNTS){
  const invoice='DEMO-INV-'+(++inv);
  a.items.forEach((pi,k)=>{
   const p=PRODUCTS[pi],effective=(p.id==='DEMO-003'?11:10),price=m>=effective?p.after:p.before;
   const variation=[1,.95,1.08,1.02,1.06,.98][m-7];
   const qty=Math.round(p.qty*a.factor*variation);
   const row={supplier:'McKesson',invoice_id:invoice,line_id:String(k+1),invoice_date:`2026-${String(m).padStart(2,'0')}-15`,account:a.id,location:a.location,item_id:p.id,item_description:p.name,category:p.category,package_quantity:qty,units_per_package:p.pack,unit_of_measure:p.uom,package_price:price,net_amount:moneyRound(qty*price),line_type:'Invoice'};
   rows.push(row);
   if(m===11&&['DEMO-002','DEMO-005','DEMO-012'].includes(p.id))rows.push({...row,invoice_id:'DEMO-CR-'+invoice,line_id:String(k+1),invoice_date:'2026-11-20',package_quantity:-2,net_amount:moneyRound(-2*price),line_type:'Credit'});
  });
 }
 return rows;
}
export function makeInitiatives(rows){
 const specs=[
  ['s1','Cefazolin purchasing agreement','DEMO-002','DEMO-HOSP-GPO',2.24,1.82,1200,'2026-10-01','Active','Pharmacy buyer','Confirm the revised package acquisition price against the supplier agreement.'],
  ['s2','Enoxaparin acquisition cost','DEMO-005','DEMO-HOSP-GPO',8.8,7.9,950,'2026-10-01','Active','Pharmacy director','Track the same product and package after the purchasing agreement change.'],
  ['s3','Iron sucrose contract review','DEMO-012','DEMO-INF-GPO',64,56,180,'2026-10-01','Active','Infusion pharmacy lead','Monitor invoice prices and signed credits for the same supplier item.'],
  ['s4','Pantoprazole price improvement','DEMO-003','DEMO-HOSP-GPO',4.8,3.5,1100,'2026-11-01','Active','Clinical pharmacy lead','Purchasing price comparison only; product and clinical use remain unchanged.'],
  ['s5','Ondansetron price discussion','DEMO-004','DEMO-COMM-STD',.65,.56,1400,'2026-12-01','Proposed','Community pharmacy lead','Illustrative target awaiting a supplier price discussion.']
 ];
 const initiatives=specs.map(([id,title,item_id,account,baseline,target,monthlyUnits,start,status,owner,notes])=>({id,title,item_id,account,location:rows.find(r=>r.account===account).location,baseline,target,monthlyUnits,start,status,owner,notes,review:null}));
 for(const i of initiatives.slice(0,2))i.review={start:'2026-10-01',end:'2026-12-31',reviewer:'Demo finance reviewer',notes:'Synthetic review evidence FR-DEMO-'+i.id+'. Invoice totals and baseline checked for the demonstration.',amount:measurement(i,rows,'2026-10-01','2026-12-31').savings,signature:signature(i,rows,'2026-10-01','2026-12-31'),at:'2026-12-21'};
 return initiatives;
}
export function makeEDI(){
 const e='*',t='~';const isa=['ISA','00',''.padEnd(10),'00',''.padEnd(10),'ZZ','DEMO-MCKESSON'.padEnd(15),'ZZ','DEMO-OZARKS'.padEnd(15),'261222','1200','U','00401','000000901','0','T',':'].join(e)+t;
 const transactions=[
  {control:'0001',invoice:'DEMO-EDI-9001',account:ACCOUNTS[0],items:[[1,12],[4,5]]},
  {control:'0002',invoice:'DEMO-EDI-9002',account:ACCOUNTS[2],items:[[11,4]]},
  {control:'0003',invoice:'DEMO-EDI-9003',account:ACCOUNTS[1],items:[[9,6]]}
 ];
 const segs=[['GS','IN','DEMO-MCKESSON','DEMO-OZARKS','20261222','1200','901','X','004010']];
 for(const tx of transactions){
  const body=[['ST','810',tx.control],['BIG','20261222',tx.invoice,'','DEMO-PO-01'],['N1','ST',tx.account.location,'92',tx.account.ship],['N1','BY','Demo purchasing account','92',tx.account.id]];
  tx.items.forEach(([pi,qty],n)=>{const p=PRODUCTS[pi];body.push(['IT1',String(n+1),String(qty),'PK',p.after.toFixed(2),'','VC',p.id]);body.push(['PID','F','','','',p.name]);});
  body.push(['CTT',String(tx.items.length)]);body.push(['TDS',String(Math.round(tx.items.reduce((s,[pi,q])=>s+PRODUCTS[pi].after*q,0)*100))]);body.push(['SE',String(body.length+1),tx.control]);segs.push(...body);
 }
 segs.push(['GE','3','901'],['IEA','1','000000901']);return isa+'\n'+segs.map(s=>s.join(e)+t).join('\n');
}
