export const STICKER_TYPES=[
 {id:'star',name:'Mint star',hint:'Top priority',color:'#a4efc5',angle:-9,path:'M50 4 63 33 95 37 72 59 78 92 50 76 22 92 28 59 5 37 37 33Z',text:'TOP',textSize:20},
 {id:'burst',name:'Orange burst',hint:'Review this',color:'#ffc28e',angle:8,path:'M50 4 61 16 78 11 80 29 96 34 88 50 96 66 80 71 78 89 61 84 50 96 39 84 22 89 20 71 4 66 12 50 4 34 20 29 22 11 39 16Z',text:'REVIEW',textSize:14},
 {id:'bolt',name:'Yellow lightning',hint:'Up next',color:'#ffe58e',angle:-7,path:'M58 4 16 58 43 58 34 96 85 37 57 37 67 4Z',text:'',textSize:15},
 {id:'heart',name:'Pink heart',hint:'A little care',color:'#ffbfce',angle:9,path:'M50 90C40 80 5 59 5 31 5 6 34 2 50 24 66 2 95 6 95 31 95 59 60 80 50 90Z',text:'CARE',textSize:17},
 {id:'flower',name:'Lilac flower',hint:'Keep focus',color:'#d9c5ff',angle:-8,path:'M50 17C64-4 81 3 76 25 100 19 107 41 84 50 107 60 100 82 76 76 82 99 61 108 50 85 39 108 18 99 24 76 0 82-7 60 16 50-7 41 0 19 24 25 19 3 36-4 50 17Z',text:'FOCUS',textSize:15},
 {id:'note',name:'Blue check note',hint:'Check this',color:'#b9dfff',angle:6,path:'M12 5H88Q95 5 95 12V75L75 95H12Q5 95 5 88V12Q5 5 12 5Z',text:'CHECK',textSize:16}
];
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export function normalizePoint(point,rect){return {x:clamp((point.x-rect.left)/Math.max(1,rect.width),0,1),y:clamp((point.y-rect.top)/Math.max(1,rect.height),0,1)};}
export function layoutPoint(record,rect){return {x:rect.left+clamp(record.x,0,1)*rect.width,y:rect.top+clamp(record.y,0,1)*rect.height};}
export function priorityKeys(records){return [...new Set(records.map(s=>s.targetKey).filter(k=>typeof k==='string'&&/^(initiative|purchasing):/.test(k)))];}
export function validSticker(s){return !!s&&typeof s.id==='string'&&STICKER_TYPES.some(t=>t.id===s.type)&&['overview','purchasing','savings','integration'].includes(s.page)&&Number.isFinite(s.x)&&Number.isFinite(s.y)&&s.x>=0&&s.x<=1&&s.y>=0&&s.y<=1&&Number.isFinite(s.angle)&&(!s.targetKey||typeof s.targetKey==='string');}
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function stickerArt(id){const t=STICKER_TYPES.find(t=>t.id===id)||STICKER_TYPES[0];return `<svg class="sticker-art" viewBox="0 0 100 100" aria-hidden="true"><path class="sticker-paper" fill="${t.color}" d="${t.path}"/><path class="sticker-shine" d="M25 26Q40 13 53 19"/>${t.id==='bolt'?'<path class="sticker-doodle" d="m40 47 13-16m-7 34 11-14"/>':''}${t.id==='note'?'<path class="sticker-doodle" d="m35 38 10 10 20-23"/><path class="sticker-fold" d="M75 95V79Q75 75 80 75H95"/>':''}${t.text?`<text x="50" y="${t.id==='note'?72:56}" text-anchor="middle" font-size="${t.textSize}">${t.text}</text>`:''}</svg>`;}

export function mountStickerBoard({getRecords,getPage,commit,notify,getOpen,setOpen,onUndo,canUndo}){
 const root=document.createElement('aside');root.id='sticker-box';root.setAttribute('aria-label','Sticker box');document.body.append(root);
 const layer=document.createElement('div');layer.id='sticker-layer';layer.setAttribute('aria-label','Your movable stickers');document.body.append(layer);
 const toolbar=document.createElement('div');toolbar.id='sticker-toolbar';toolbar.hidden=true;toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Selected sticker controls');document.body.append(toolbar);
 const live=document.createElement('div');live.className='sticker-sr-only';live.id='sticker-live';live.setAttribute('role','status');live.setAttribute('aria-live','polite');document.body.append(live);
 const help=document.createElement('p');help.id='sticker-keyboard-help';help.className='sticker-sr-only';help.textContent='Arrow keys move a placed sticker. Hold Shift to move farther. Enter opens rotate and remove controls. Delete removes a sticker. Escape cancels.';document.body.append(help);
 let selectedType=null,selectedId=null,drag=null,ghost=null,hidden=false,suppressClick=false,frame=0,dropTarget=null,refreshFrame=0;
 const records=()=>getRecords().filter(validSticker);
 const allTargets=()=>[...document.querySelectorAll('[data-sticker-target]')].filter(el=>el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0);
 const regionFor=el=>el.closest('.review-queue')?'queue':'table';
 const targets=()=>{const found=new Map();for(const el of allTargets())if(!found.has(el.dataset.stickerTarget))found.set(el.dataset.stickerTarget,el);return [...found.values()];};
 const targetFor=(key,region)=>allTargets().find(el=>el.dataset.stickerTarget===key&&regionFor(el)===region)||targets().find(el=>el.dataset.stickerTarget===key);
 const announce=text=>{live.textContent=text;};
 function recordRect(s){if(s.targetKey)return targetFor(s.targetKey,s.targetRegion)?.getBoundingClientRect()||null;return s.page===getPage()?document.querySelector('main')?.getBoundingClientRect():null;}
 function visibleRecords(){return records().filter(s=>!!recordRect(s));}
 function draw(){
  const main=document.querySelector('main');if(!main)return;const bounds=main.getBoundingClientRect(),focusedId=document.activeElement?.dataset?.stickerId;
  layer.hidden=hidden;layer.innerHTML=visibleRecords().map(s=>{
   const r=recordRect(s),p=layoutPoint(s,r),x=clamp(p.x,bounds.left+48,Math.max(bounds.left+48,bounds.right-48)),y=clamp(p.y,bounds.top+45,Math.max(bounds.top+45,bounds.bottom-45));
   const type=STICKER_TYPES.find(t=>t.id===s.type),label=s.targetKey?targetFor(s.targetKey,s.targetRegion)?.dataset.stickerLabel:'page area';
   return `<button class="sticker-object${s.id===selectedId?' sticker-selected':''}" data-sticker-id="${escape(s.id)}" aria-label="${escape(type.name)} sticker on ${escape(label||'this task')}. Drag to move; press Enter for options." aria-describedby="sticker-keyboard-help" style="left:${x+scrollX}px;top:${y+scrollY}px;--sticker-angle:${s.angle}deg" title="Drag to move. Enter for options. Delete to remove.">${stickerArt(s.type)}</button>`;
  }).join('');if(focusedId)layer.querySelector(`[data-sticker-id="${CSS.escape(focusedId)}"]`)?.focus({preventScroll:true});positionToolbar();
 }
 function drawBox(){
  const open=getOpen(),count=visibleRecords().length;
  if(!open){root.className='sticker-box-collapsed';root.innerHTML=`<button class="button sticker-box-opener" data-sticker-command="open">${stickerArt('flower')}Sticker box<span class="sticker-box-count">${records().length}</span></button>`;return;}
  root.className='sticker-box-open';
  root.innerHTML=`<div class="sticker-box-head"><div><h2>Sticker box</h2><p>Peel. Drag. Make it yours.</p></div><button class="icon-button" data-sticker-command="close" aria-label="Collapse sticker box">×</button></div><div class="sticker-designs">${STICKER_TYPES.map(t=>`<button class="sticker-design${selectedType===t.id?' design-selected':''}" data-sticker-type="${t.id}" aria-label="${t.name}. Drag onto the page or select to choose a placement." aria-pressed="${selectedType===t.id}" title="Drag ${t.name.toLowerCase()} onto the page"><span style="--sticker-angle:${t.angle}deg">${stickerArt(t.id)}</span><small>${t.hint}</small></button>`).join('')}</div>${selectedType?`<div class="sticker-placement"><label for="sticker-destination">Place ${escape(STICKER_TYPES.find(t=>t.id===selectedType).name.toLowerCase())} on<select id="sticker-destination"><option value="">This page · open area</option>${targets().map(el=>`<option value="${escape(el.dataset.stickerTarget)}">${escape(el.dataset.stickerLabel)}</option>`).join('')}</select></label><div><button class="button small" data-sticker-command="cancel">Cancel</button><button class="button small primary" data-sticker-command="place">Place sticker</button></div></div>`:''}<div class="sticker-box-foot"><button class="text-button" data-sticker-command="hide" aria-pressed="${hidden}">${hidden?'Show':'Hide'} (${count})</button><button class="text-button" data-sticker-command="undo" ${canUndo()?'':'disabled'}>Undo</button><button class="text-button" data-sticker-command="help">How to move</button></div><p class="sticker-box-help">Drag a design onto any page area. Drop on a task to mark it important. Click a placed sticker for move, rotate, and remove controls.</p>`;
 }
 function refresh(){drawBox();draw();}
 function save(next,label,message,focusId=null){selectedType=null;selectedId=focusId;commit(next,label);refresh();if(focusId){selectSticker(focusId);layer.querySelector(`[data-sticker-id="${CSS.escape(focusId)}"]`)?.focus({preventScroll:true});}if(message){notify(message);announce(message);}}
 function recordAt(type,point,id=null){
  const main=document.querySelector('main'),mainRect=main.getBoundingClientRect();
  if(point.x<mainRect.left||point.x>mainRect.right||point.y<mainRect.top||point.y>mainRect.bottom)return null;
  const target=allTargets().find(el=>{const r=el.getBoundingClientRect();return point.x>=r.left&&point.x<=r.right&&point.y>=r.top&&point.y<=r.bottom;});
  const r=target?.getBoundingClientRect()||mainRect,where=normalizePoint(point,r),old=records().find(s=>s.id===id),t=STICKER_TYPES.find(t=>t.id===type);
  return {id:id||crypto.randomUUID(),type,page:getPage(),targetKey:target?.dataset.stickerTarget||null,targetRegion:target?regionFor(target):null,...where,angle:old?.angle??t.angle};
 }
 function placeAt(type,point,id=null){const box=root.getBoundingClientRect();if(point.x>=box.left&&point.x<=box.right&&point.y>=box.top&&point.y<=box.bottom){if(id)save(records().filter(s=>s.id!==id),'sticker removal','Sticker returned to the box.');else announce('Sticker returned to the box.');return false;}const s=recordAt(type,point,id);if(!s){announce('Place the sticker inside the pharmacy workspace.');return false;}const next=id?records().map(old=>old.id===id?s:old):[...records(),s];save(next,id?'sticker move':'sticker placement',s.targetKey?'Sticker placed on the task. You can drag it again.':'Sticker placed. Drag it anywhere in this workspace.',s.id);return true;}
 function positionToolbar(){
  if(!selectedId||hidden){toolbar.hidden=true;return;}const el=layer.querySelector(`[data-sticker-id="${CSS.escape(selectedId)}"]`);if(!el){toolbar.hidden=true;return;}
  const r=el.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight){toolbar.hidden=true;return;}toolbar.hidden=false;toolbar.style.left=clamp(r.left,12,Math.max(12,innerWidth-294))+'px';toolbar.style.top=clamp(r.top-90,10,Math.max(10,innerHeight-106))+'px';
 }
 function selectSticker(id){selectedId=id;const s=records().find(s=>s.id===id);if(!s)return;toolbar.innerHTML=`<p>${escape(STICKER_TYPES.find(t=>t.id===s.type).name)}<small>Arrow keys move · Shift moves farther</small></p><div><button data-sticker-command="rotate">Rotate</button><button data-sticker-command="remove">Remove</button><button data-sticker-command="done">Done</button></div>`;draw();}
 function removeSelected(){if(!selectedId)return;const id=selectedId;selectedId=null;save(records().filter(s=>s.id!==id),'sticker removal','Sticker removed. Undo restores it.');root.querySelector('button')?.focus({preventScroll:true});}
 function dropHighlight(point){
  const target=allTargets().find(el=>{const r=el.getBoundingClientRect();return point.x>=r.left&&point.x<=r.right&&point.y>=r.top&&point.y<=r.bottom;});
  if(target!==dropTarget){dropTarget?.classList.remove('sticker-drop-active');dropTarget=target;dropTarget?.classList.add('sticker-drop-active');}
 }
 function animateDrag(){if(!drag?.active)return;const edge=65;let dy=drag.y<edge?-Math.ceil((edge-drag.y)/5):drag.y>innerHeight-edge?Math.ceil((drag.y-(innerHeight-edge))/5):0;if(dy)window.scrollBy(0,dy);dropHighlight({x:drag.x,y:drag.y});frame=requestAnimationFrame(animateDrag);}
 function clearDrag(){if(drag?.source?.hasPointerCapture?.(drag.pointerId))drag.source.releasePointerCapture(drag.pointerId);drag?.source?.classList.remove('sticker-lifted');drag=null;ghost?.remove();ghost=null;dropTarget?.classList.remove('sticker-drop-active');dropTarget=null;document.body.classList.remove('sticker-dragging');cancelAnimationFrame(frame);}
 document.addEventListener('pointerdown',e=>{
  if(e.button!==0||document.querySelector('dialog[open]'))return;const source=e.target.closest('[data-sticker-type],[data-sticker-id]');if(!source)return;
  const id=source.dataset.stickerId||null,type=source.dataset.stickerType||records().find(s=>s.id===id)?.type;if(!type)return;
  drag={source,id,type,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,pointerId:e.pointerId,active:false};source.setPointerCapture(e.pointerId);
 });
 document.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointerId)return;drag.x=e.clientX;drag.y=e.clientY;
  if(!drag.active&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>5){drag.active=true;selectedType=null;selectedId=null;toolbar.hidden=true;ghost=document.createElement('div');ghost.className='sticker-drag-ghost';ghost.innerHTML=stickerArt(drag.type);document.body.append(ghost);drag.source.classList.add('sticker-lifted');document.body.classList.add('sticker-dragging');animateDrag();announce('Sticker lifted. Drop it on a page area or task.');}
  if(drag.active){e.preventDefault();ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';}
 },{passive:false});
 document.addEventListener('pointerup',e=>{if(!drag||drag.pointerId!==e.pointerId)return;const d=drag;if(d.active){e.preventDefault();suppressClick=true;setTimeout(()=>suppressClick=false,350);clearDrag();placeAt(d.type,{x:e.clientX,y:e.clientY},d.id);}else clearDrag();});
 document.addEventListener('pointercancel',()=>{if(drag)clearDrag();});
 document.addEventListener('click',e=>{
  if(suppressClick){e.preventDefault();e.stopImmediatePropagation();suppressClick=false;return;}
  const design=e.target.closest('[data-sticker-type]');if(design){selectedType=design.dataset.stickerType;selectedId=null;toolbar.hidden=true;drawBox();root.querySelector('#sticker-destination')?.focus({preventScroll:true});announce('Choose a task, then select Place sticker. You can also click an empty page area.');return;}
  const object=e.target.closest('[data-sticker-id]');if(object){selectSticker(object.dataset.stickerId);return;}
  const command=e.target.closest('[data-sticker-command]')?.dataset.stickerCommand;
  if(command){
   if(command==='open'){setOpen(true);drawBox();}else if(command==='close'){setOpen(false);selectedType=null;drawBox();}else if(command==='cancel'){selectedType=null;drawBox();}else if(command==='hide'){hidden=!hidden;refresh();}else if(command==='undo'){onUndo();refresh();}else if(command==='done'){selectedId=null;draw();}else if(command==='remove')removeSelected();
   else if(command==='rotate'&&selectedId){const id=selectedId;save(records().map(s=>s.id===id?{...s,angle:(s.angle+15+180)%360-180}:s),'sticker rotation','Sticker rotated.',id);selectSticker(id);}
   else if(command==='help'){announce('Drag a sticker from the box onto the page. Drag a placed sticker to move it. For the keyboard, choose a design, choose a task, then select Place sticker. Focus a placed sticker and use arrow keys to move, Enter for controls, or Delete to remove.');notify(live.textContent);}
   else if(command==='place'&&selectedType){const key=root.querySelector('#sticker-destination').value,type=selectedType,target=targetFor(key);setOpen(false);drawBox();target?.scrollIntoView({block:'center'});const r=(target||document.querySelector('main')).getBoundingClientRect();placeAt(type,{x:r.left+r.width*(target ? .52 : .82),y:target?r.top+r.height*.45:Math.max(r.top+65,Math.min(innerHeight*.46,r.bottom-65))});}
   return;
  }
  if(selectedType&&e.target.closest('main')&&!e.target.closest('button,a,input,select,textarea')){e.preventDefault();e.stopImmediatePropagation();placeAt(selectedType,{x:e.clientX,y:e.clientY});return;}
  if(!e.target.closest('#sticker-toolbar,#sticker-box')){selectedId=null;toolbar.hidden=true;draw();}
 },true);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(drag)clearDrag();selectedType=null;selectedId=null;toolbar.hidden=true;refresh();return;}
  const id=e.target.closest('[data-sticker-id]')?.dataset.stickerId;if(!id)return;
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const s=records().find(s=>s.id===id),r=recordRect(s);if(!r)return;const p=layoutPoint(s,r),step=e.shiftKey?24:6;p.x+=e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0;p.y+=e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0;placeAt(s.type,p,id);}
  else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();selectedId=id;removeSelected();}
 });
 window.addEventListener('resize',()=>{cancelAnimationFrame(refreshFrame);refreshFrame=requestAnimationFrame(()=>{draw();positionToolbar();});});
 window.addEventListener('scroll',()=>{if(!drag){cancelAnimationFrame(refreshFrame);refreshFrame=requestAnimationFrame(positionToolbar);}}, {passive:true});
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(!drag)draw();}).observe(document.querySelector('main'));
 document.fonts?.ready.then(()=>{if(!drag)draw();});
 refresh();return {refresh};
}
