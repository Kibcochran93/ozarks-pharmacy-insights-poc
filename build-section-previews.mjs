import {mkdir,writeFile} from 'node:fs/promises';
import {PERIODS} from './dist/domain.mjs';
import {comparePeriods} from './dist/purchasing-insights.mjs';
import {html,periodSection,priceSection,invoiceSection} from './dist/insight-sections.mjs';
import {analyzeAccountMix} from './dist/account-mix.mjs';
import {accountMixSection} from './dist/account-mix-view.mjs';
import {makeWorkflowRows,makeWorkflowInitiatives} from './dist/workflow-data.mjs';
import {newProductQueue} from './dist/product-catalog.mjs';
import {newProductsSection,hierarchySection} from './dist/workflow-view.mjs';
const rows=makeWorkflowRows(),c=comparePeriods(rows,PERIODS.q4),initiatives=makeWorkflowInitiatives(rows);
const pages=[['period-comparison','Period comparison',periodSection(c)],['price-change-review','Price-change review',priceSection(c,initiatives)],['invoice-detail','Invoice detail',invoiceSection(c)],['account-mix','Account mix analysis',accountMixSection(analyzeAccountMix(rows,PERIODS.q4),initiatives)],['new-product-review','New product review',newProductsSection(newProductQueue(rows,PERIODS.q4),PERIODS.q4)],['drug-hierarchy','Drug hierarchy',hierarchySection(rows)]];
await mkdir('dist/sections',{recursive:true});
for(const [slug,title,markup] of pages){
 const snapshot=markup.replace(/<button\b[^>]*>([\s\S]*?)<\/button>/g,'<span class="snapshot-control">$1</span>').replace(/<input\b[^>]*>/g,'').replace(/<select\b[\s\S]*?<\/select>/g,'');
 await writeFile(`dist/sections/${slug}.html`,`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · sample HTML preview</title><link rel="stylesheet" href="../styles.css"><link rel="stylesheet" href="../theme.css"><link rel="stylesheet" href="../insights.css"><style>body{padding:20px}main{padding:20px 0;margin:auto;max-width:1400px}.preview-note{padding:18px 0;line-height:1.8}.snapshot-control{display:inline-block;font-size:14px;padding:6px 10px;border:1px solid #566d60;border-radius:20px}details{margin-top:24px}summary{cursor:pointer;padding:15px;border:1px solid #777;border-radius:10px}h1{margin-top:25px}.preview-links{display:flex;gap:20px;flex-wrap:wrap;font-size:14px}</style></head><body><main><a href="../#purchasing">Open interactive purchasing analysis</a><h1>${title}</h1><p class="preview-note">Original prototype HTML with synthetic July–December 2026 purchasing data. This is a static review snapshot. Open the interactive prototype to adjust dates, inspect invoices, or track savings.</p><nav class="preview-links" aria-label="Section HTML previews">${pages.map(([s,t])=>`<a href="./${s}.html">${t}</a>`).join('')}</nav><div style="margin-top:24px">${snapshot}</div><details><summary>View section HTML</summary><pre class="html-source" tabindex="0">${html(markup)}</pre></details></main></body></html>`);
}
console.log('Generated six original sample HTML section previews.');
