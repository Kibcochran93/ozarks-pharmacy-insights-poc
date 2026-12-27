import {reconciledMeasurement} from './reconciliation.mjs';
export const PERIODS = {
  jan2027: {label:'Jan 2027 · reconciliation sample',start:'2027-01-01',end:'2027-01-31',priorStart:'2026-12-01',priorEnd:'2026-12-31',months:1},
  q4: {label:'Oct – Dec 2026',start:'2026-10-01',end:'2026-12-31',priorStart:'2026-07-01',priorEnd:'2026-09-30',months:3},
  q3: {label:'Jul – Sep 2026',start:'2026-07-01',end:'2026-09-30',priorStart:'2026-04-01',priorEnd:'2026-06-30',months:3},
  all: {label:'Jul – Dec 2026',start:'2026-07-01',end:'2026-12-31',priorStart:'2026-01-01',priorEnd:'2026-06-30',months:6}
};
export const HEADERS = ['supplier','invoice_id','line_id','invoice_date','account','location','item_id','item_description','category','package_quantity','units_per_package','unit_of_measure','package_price','net_amount','line_type'];
export const sum = (a,fn=x=>x) => a.reduce((n,x)=>n+fn(x),0);
export const moneyRound = n => Math.round((n+Math.sign(n)*Number.EPSILON)*100)/100;
export const rowKey = r => JSON.stringify([r.supplier,r.account,r.invoice_id,r.line_id]);
export const scopeKey = r => JSON.stringify([r.item_id,r.location,r.account]);
export const inRange = (r,start,end) => r.invoice_date>=start && r.invoice_date<=end;
export function filterRows(rows,filter,prior=false) {
  const p=PERIODS[filter.period];
  return rows.filter(r=>inRange(r,prior?p.priorStart:p.start,prior?p.priorEnd:p.end)&&(!filter.location||r.location===filter.location)&&(!filter.account||r.account===filter.account));
}
export function groupRows(rows,prior=[]) {
  const groups=new Map();
  for(const r of rows) {
    const key=scopeKey(r);
    if(!groups.has(key))groups.set(key,{...r,key,rows:[],net:0,packages:0,units:0,purchaseCost:0,purchasePackages:0});
    const g=groups.get(key);g.rows.push(r);g.net+=r.net_amount;g.packages+=r.package_quantity;g.units+=r.package_quantity*r.units_per_package;
    if(r.package_quantity>0){g.purchaseCost+=r.net_amount;g.purchasePackages+=r.package_quantity;}
  }
  const priorGroups=prior.length?new Map(groupRows(prior).map(x=>[x.key,x])):new Map();
  return [...groups.values()].map(g=>{
    g.avg=g.purchasePackages?g.purchaseCost/g.purchasePackages:0;
    const old=priorGroups.get(g.key);g.priorAvg=old?.avg??null;
    g.change=g.priorAvg?((g.avg-g.priorAvg)/g.priorAvg)*100:null;
    g.priceImpact=g.priorAvg==null?null:(g.avg-g.priorAvg)*g.purchasePackages;
    return g;
  }).sort((a,b)=>b.net-a.net);
}
export function measurement(initiative,rows,start='0000-01-01',end='9999-12-31') {
  if(initiative.measurementMode==='account-mix-planning')return {rows:[],baseline:0,actual:0,savings:0,units:0};
  if(initiative.measurementMode==='account-mix-reconciled')return reconciledMeasurement(initiative,rows,start,end);
  const matching=rows.filter(r=>scopeKey(r)===scopeKey(initiative)&&r.invoice_date>=initiative.start&&inRange(r,start,end)).map(r=>{const share=1-(r.savingsReservedFraction||0);return {...r,package_quantity:r.package_quantity*share,net_amount:r.net_amount*share,attribution_share:share};}).filter(r=>r.attribution_share>0);
  const baseline=sum(matching,r=>initiative.baseline*r.package_quantity*r.units_per_package);
  const actual=sum(matching,r=>r.net_amount);
  return {rows:matching,baseline:moneyRound(baseline),actual:moneyRound(actual),savings:moneyRound(baseline-actual),units:sum(matching,r=>r.package_quantity*r.units_per_package)};
}
export function signature(initiative,rows,start,end) {
  return JSON.stringify([initiative.baseline,initiative.start,scopeKey(initiative),measurement(initiative,rows,start,end).rows.map(r=>[rowKey(r),r.invoice_date,r.package_quantity,r.units_per_package,r.net_amount]).sort((a,b)=>a[0].localeCompare(b[0]))]);
}
export function annualOpportunity(i) { return moneyRound((i.baseline-i.target)*i.monthlyUnits*12); }
export function validReview(i,rows) {return i.measurementMode!=='account-mix-planning'&&!!i.review&&i.review.signature===signature(i,rows,i.review.start,i.review.end);}
export function reviewedSavings(i,rows,start,end) {
  if(!validReview(i,rows))return 0;
  return measurement(i,rows,start>i.review.start?start:i.review.start,end<i.review.end?end:i.review.end).savings;
}
export function savingsTotals(initiatives,rows,filter) {
  const p=PERIODS[filter.period];
  const scoped=initiatives.filter(i=>(!filter.location||i.location===filter.location)&&(!filter.account||i.account===filter.account));
  return {annual:sum(scoped.filter(i=>i.status!=='Paused'),annualOpportunity),measured:sum(scoped.filter(i=>i.status!=='Proposed'),i=>measurement(i,rows,p.start,p.end).savings),reviewed:sum(scoped.filter(i=>i.status!=='Proposed'),i=>reviewedSavings(i,rows,p.start,p.end)),initiatives:scoped};
}
export function escapeCSV(value) {
  let s=String(value??'');
  if(/^[=+@\t\r]/.test(s)||(/^\s*-/.test(s)&&!/^\s*-\d+(\.\d+)?\s*$/.test(s)))s="'"+s;
  return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
}
export const toCSV = (records,headers=HEADERS) => headers.map(escapeCSV).join(',')+'\r\n'+records.map(r=>headers.map(h=>escapeCSV(r[h])).join(',')).join('\r\n');
export function parseCSV(text) {
  text=text.replace(/^\uFEFF/,'');let records=[],record=[],cell='',quoted=false,afterQuote=false;
  for(let k=0;k<text.length;k++) {
    const ch=text[k];
    if(quoted){if(ch==='"'){if(text[k+1]==='"'){cell+='"';k++;}else{quoted=false;afterQuote=true;}}else cell+=ch;continue;}
    if(afterQuote&&ch!==','&&ch!=='\r'&&ch!=='\n')throw new Error('Unexpected text after a quoted CSV field.');
    if(ch==='"'){if(cell)throw new Error('A CSV quote must begin at the start of a field.');quoted=true;}
    else if(ch===','){record.push(cell);cell='';afterQuote=false;}
    else if(ch==='\r'||ch==='\n'){if(ch==='\r'&&text[k+1]==='\n')k++;record.push(cell);if(record.some(x=>x.trim()))records.push(record);record=[];cell='';afterQuote=false;}
    else cell+=ch;
  }
  if(quoted)throw new Error('Unclosed quoted CSV field.');
  if(cell||record.length||afterQuote){record.push(cell);if(record.some(x=>x.trim()))records.push(record);}
  if(records.length<2)throw new Error('The file needs a header row and at least one data row.');
  const headers=records.shift().map(x=>x.trim().toLowerCase());
  if(new Set(headers).size!==headers.length)throw new Error('Duplicate CSV column names.');
  const missing=HEADERS.filter(h=>!headers.includes(h));if(missing.length)throw new Error('Missing POC template columns: '+missing.join(', ')+'.');
  return records.map((r,n)=>{if(r.length!==headers.length)throw new Error('Row '+(n+2)+' has the wrong number of columns.');return Object.fromEntries(headers.map((h,i)=>[h,r[i].trim()]));});
}
function numberValue(s,name) {
  const raw=String(s).trim();if(!/^-?\d+(\.\d+)?$/.test(raw))throw new Error(name+' must be a plain number.');
  const n=Number(raw);if(!Number.isFinite(n)||Math.abs(n)>1e9)throw new Error(name+' is out of range.');return n;
}
function validDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
export function normalizeRow(raw) {
  const r={};for(const h of HEADERS)r[h]=String(raw[h]??'').trim();
  for(const h of HEADERS)if(!r[h]||r[h].length>180)throw new Error(h+' is missing or too long.');
  if(r.supplier!=='McKesson')throw new Error('The POC accepts McKesson sample records only.');
  if(!r.item_id.startsWith('DEMO-')||!r.account.startsWith('DEMO-'))throw new Error('Use synthetic DEMO- item IDs and account IDs only.');
  if(!validDate(r.invoice_date))throw new Error('invoice_date must be a real YYYY-MM-DD date.');
  for(const h of ['package_quantity','units_per_package','package_price','net_amount'])r[h]=numberValue(r[h],h);
  if(!Number.isInteger(r.package_quantity)||r.package_quantity===0)throw new Error('package_quantity must be a nonzero whole number.');
  if(!Number.isInteger(r.units_per_package)||r.units_per_package<=0)throw new Error('units_per_package must be a positive whole number.');
  if(r.package_price<0||Math.abs(r.package_price*100-Math.round(r.package_price*100))>0.00001)throw new Error('package_price must be nonnegative with at most two decimals.');
  if(Math.abs(r.net_amount*100-Math.round(r.net_amount*100))>0.00001)throw new Error('net_amount must have at most two decimals.');
  if(!['Invoice','Credit'].includes(r.line_type))throw new Error('line_type must be Invoice or Credit.');
  if((r.line_type==='Credit')!==(r.package_quantity<0))throw new Error('Credits need negative quantities; invoices need positive quantities.');
  if(Math.abs(moneyRound(r.package_quantity*r.package_price)-r.net_amount)>0.005)throw new Error('Extended amount does not reconcile to packages × package price.');
  return r;
}
export function stageRows(rawRows,existing) {
  if(rawRows.length>5000)throw new Error('Limit each sample import to 5,000 rows.');
  const seen=new Map(existing.map(r=>[rowKey(r),r]));const catalog=new Map(existing.map(r=>[r.item_id,[r.units_per_package,r.unit_of_measure].join('|')]));
  const accounts=new Map(existing.map(r=>[r.account,r.location]));const added=[],errors=[];let duplicates=0;
  rawRows.forEach((raw,n)=>{try{
    const r=normalizeRow(raw);const old=seen.get(rowKey(r));
    if(old){if(HEADERS.every(h=>old[h]===r[h]))duplicates++;else throw new Error('Conflicting invoice line: '+r.invoice_id+' / '+r.line_id+'.');return;}
    const unit=[r.units_per_package,r.unit_of_measure].join('|');
    if(catalog.has(r.item_id)&&catalog.get(r.item_id)!==unit)throw new Error('Package size or unit differs from this item’s catalog mapping.');
    if(accounts.has(r.account)&&accounts.get(r.account)!==r.location)throw new Error('Account is mapped to a different location.');
    seen.set(rowKey(r),r);catalog.set(r.item_id,unit);accounts.set(r.account,r.location);added.push(r);
  }catch(e){errors.push({row:n+1,message:e.message});}});
  return {added,duplicates,errors,total:rawRows.length,net:moneyRound(sum(added,r=>r.net_amount))};
}

// Deliberately bounded demonstration adapter; not a McKesson-certified implementation.
export function parseEDI810(text,catalogRows) {
  text=text.replace(/^\uFEFF/,'').trim();
  if(!text.startsWith('ISA')||text.length<106)throw new Error('Expected an X12 interchange beginning with a fixed-width ISA segment.');
  const element=text[3],terminator=text[105];
  if(text[104]!==':'||!element||!terminator||element===terminator)throw new Error('Unsupported ISA separators. The sample uses * elements, : components, and ~ segments.');
  const segments=text.split(terminator).map(x=>x.trim()).filter(Boolean).map(x=>x.split(element));
  const isa=segments[0],iea=segments.at(-1);
  if(isa.length!==17||iea[0]!=='IEA'||isa[13]!==iea[2])throw new Error('ISA/IEA control numbers do not match.');
  if(isa[15]!=='T')throw new Error('The prototype accepts test interchanges (ISA15=T) only.');
  const products=new Map(catalogRows.map(r=>[r.item_id,r]));const accounts=new Map(catalogRows.map(r=>[r.account,r.location]));
  const result=[];let groups=0,group=null,transaction=null,transactionStart=0,groupCount=0;
  const allowed=new Set(['ISA','GS','ST','BIG','N1','IT1','PID','CTT','TDS','SE','GE','IEA']);
  for(let ix=1;ix<segments.length;ix++) {
    const s=segments[ix],tag=s[0];
    if(!allowed.has(tag))throw new Error('Unsupported segment '+tag+'. Map all trading-partner segments before importing; charges and allowances cannot be ignored.');
    if(tag==='GS'){if(group||transaction||s[1]!=='IN'||s[8]!=='004010')throw new Error('Expected one or more IN groups using X12 004010.');group=s;groups++;groupCount=0;}
    else if(tag==='ST'){if(!group||transaction||s[1]!=='810')throw new Error('Only 810 invoice transaction sets are supported.');transaction={control:s[2],lines:[],invoice:null,account:null,location:null,total:null,count:null};transactionStart=ix;}
    else if(tag==='BIG'){
      if(!transaction||transaction.invoice||!/^\d{8}$/.test(s[1]??'')||!s[2])throw new Error('Missing, duplicate, or invalid BIG invoice header.');
      if(s[7]&&s[7]!=='DI')throw new Error('This POC adapter supports debit invoices only. Credit-memo mapping must follow the McKesson companion guide.');
      transaction.date=s[1].slice(0,4)+'-'+s[1].slice(4,6)+'-'+s[1].slice(6,8);transaction.invoice=s[2];
    }else if(tag==='N1'){
      if(!transaction)throw new Error('N1 outside a transaction.');
      if(s[1]==='BY'){if(transaction.account)throw new Error('Duplicate buying account.');if(s[3]!=='92'||!accounts.has(s[4]))throw new Error('Unknown sample buying account. Add an approved account mapping.');transaction.account=s[4];}
      else if(s[1]==='ST'){if(transaction.location)throw new Error('Duplicate ship-to location.');if(s[3]!=='92')throw new Error('Unsupported ship-to qualifier.');const loc=catalogRows.find(r=>r.account.startsWith(s[4]+'-'))?.location;if(!loc)throw new Error('Unknown sample ship-to code.');transaction.location=loc;}
      else throw new Error('Unsupported N1 party '+s[1]+'.');
    }else if(tag==='IT1'){
      if(!transaction)throw new Error('IT1 outside a transaction.');
      const pairs=[];for(let k=6;k<s.length;k+=2)pairs.push([s[k],s[k+1]]);
      const id=pairs.find(p=>p[0]==='VC')?.[1],product=products.get(id);
      if(!product)throw new Error('Unknown supplier item '+(id??'(missing)')+'. Package normalization needs a catalog mapping.');
      if(s[3]!=='PK')throw new Error('Unsupported order unit '+s[3]+'. Expected PK from the sample mapping.');
      if(s[5])throw new Error('Price-basis qualifiers require a trading-partner mapping.');
      const qty=numberValue(s[2],'IT102 quantity'),price=numberValue(s[4],'IT104 price');
      if(qty<=0)throw new Error('Negative or zero EDI invoice quantities require a credit mapping.');
      transaction.lines.push({...product,supplier:'McKesson',line_id:s[1],package_quantity:qty,package_price:price,net_amount:moneyRound(qty*price),line_type:'Invoice'});
    }else if(tag==='PID'){if(!transaction?.lines.length||s[1]!=='F'||s.slice(2,5).some(Boolean))throw new Error('Unsupported PID item description.');}
    else if(tag==='CTT'){if(!transaction||transaction.count!==null)throw new Error('Invalid CTT segment.');transaction.count=numberValue(s[1],'CTT line count');}
    else if(tag==='TDS'){if(!transaction||transaction.total!==null||s.slice(2).some(Boolean))throw new Error('Unsupported TDS totals or discounts.');transaction.total=numberValue(s[1],'TDS total')/100;}
    else if(tag==='SE'){
      if(!transaction||s[2]!==transaction.control||Number(s[1])!==ix-transactionStart+1)throw new Error('ST/SE control number or segment count mismatch.');
      if(!transaction.invoice||!transaction.account||!transaction.location||!transaction.lines.length||transaction.total===null)throw new Error('Invoice is missing required header, account, location, lines, or total.');
      if(accounts.get(transaction.account)!==transaction.location)throw new Error('Ship-to location does not match the buying account.');
      if(transaction.count!==null&&transaction.count!==transaction.lines.length)throw new Error('CTT line count does not match IT1 lines.');
      if(Math.abs(moneyRound(sum(transaction.lines,r=>r.net_amount))-transaction.total)>0.005)throw new Error('TDS invoice total does not reconcile. No rows were imported.');
      result.push(...transaction.lines.map(r=>({...r,invoice_id:transaction.invoice,invoice_date:transaction.date,account:transaction.account,location:transaction.location})));
      transaction=null;groupCount++;
    }else if(tag==='GE'){if(!group||transaction||s[2]!==group[6]||Number(s[1])!==groupCount)throw new Error('GS/GE control number or transaction count mismatch.');group=null;}
    else if(tag==='IEA'){if(ix!==segments.length-1||transaction||group||Number(s[1])!==groups)throw new Error('IEA group count or envelope order mismatch.');}
    else throw new Error('Unexpected '+tag+' segment.');
  }
  if(!result.length||group||transaction)throw new Error('No complete invoice transactions found.');
  return result;
}
