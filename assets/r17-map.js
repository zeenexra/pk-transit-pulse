/* R17 restores all existing vehicle, route and map controls alongside the new UI.
   No modelled vehicle is represented as live GPS. */
(function(){
'use strict';
const root=document.body;
if(!root.classList.contains('ptp-r16-map'))return;
root.classList.add('ptp-r17-map');
const $=id=>document.getElementById(id);
const panel=$('panel'),card=$('card'),guide=$('r16-guide'),pane=$('r16-panel');
const small=()=>matchMedia('(max-width:760px)').matches;
const reserveMap=()=>requestAnimationFrame(()=>{try{map.resize()}catch(_){}});
const toolsHead=document.createElement('div');
toolsHead.id='r17-tools-head';
toolsHead.innerHTML='<b id="r17-tools-title">Vehicles &amp; route filters</b><button type="button" id="r17-help-tools">Help</button><button type="button" id="r17-tools-close" aria-label="Close route filters">✕ Close</button>';
root.appendChild(toolsHead);
const back=document.createElement('button');back.type='button';back.id='r17-back-map';
back.textContent='← Back to journey';root.appendChild(back);
let optionFilter='all';
function hideSettings(){
 if(root.classList.contains('r17-tools')){
   root.classList.remove('r17-tools');
   if(typeof ptpDrawerCurrent==='function' && ptpDrawerCurrent()==='settings')ptpDrawerClose();
 }
 root.classList.remove('r17-legend-open');
 reserveMap();
}
function hideFullMap(){
 root.classList.remove('r17-fullmap');
 hideSettings();
 // Native map camera is never locked; keep every mapped line in the network.
 reserveMap();
 try{if(JP.res?.length)jpDrawMap(false)}catch(_){}
}
function openFullMap(){
 hideSettings();
 root.classList.remove('r17-vehicle-open');
 root.classList.add('r17-fullmap');
 try{ptpDrawerClose()}catch(_){}
 // Native tools, timeline, route list, map search and vehicle tracking
 // are deliberately left available in the full-map view.
 reserveMap();
}
function openTools(tab='filters'){
 if(!panel || !D)return;
 root.classList.remove('r17-vehicle-open','r17-fullmap','r17-legend-open');
 root.classList.add('r17-tools');
 panelTab=tab;
 panel.classList.remove('hidden');
 if(typeof renderPanel==='function')renderPanel();
 try{ptpDrawerOpen('settings',true)}catch(_){}
 $('r17-tools-title').textContent=tab==='filters'?'All routes & vehicle filters':
   tab==='map'?'Map settings':'Display settings';
 reserveMap();
}
function openLegend(){
 hideSettings();
 if(!D)return;
 root.classList.remove('r17-fullmap','r17-vehicle-open');
 root.classList.add('r17-legend-open');
 const e=$('legend');if(e){e.classList.remove('hidden');if(typeof setLegend==='function')setLegend();}
 reserveMap();
}
toolsHead.querySelector('#r17-tools-close').onclick=hideSettings;
toolsHead.querySelector('#r17-help-tools').onclick=()=>{
 const b=$('aboutBtn');if(b)b.click();
 else toast('Search routes, filter modes, then tap a vehicle to see its predicted service details.');
};
back.onclick=hideFullMap;
function toggleFleet(){
 if(!D)return;
 const native=$('ptpFleet');
 if(native)native.click();
 else {ptpFleetEnabled=!ptpFleetEnabled;ptpLastFleet=0;if(typeof ptpMapTools==='function')ptpMapTools();}
 decorate();
}
function modeFilter(k){
 optionFilter=k;
 applyFilter();
}
function applyFilter(){
 if(!pane)return;
 pane.querySelectorAll('#r17-mode-tabs button').forEach(b=>{
   const selected=b.dataset.mode===optionFilter;
   b.setAttribute('aria-selected',String(selected));
 });
 pane.querySelectorAll('button[data-r16-route]').forEach(b=>{
   if(optionFilter==='all'){b.hidden=false;return;}
   const text=(b.querySelector('.r16-opt-body b')?.textContent||'').toLowerCase();
   const isMetro=/metro|orange/.test(text),isFeeder=/feeder/.test(text);
   b.hidden=optionFilter==='metro'?!isMetro:optionFilter==='feeder'?!isFeeder:
    optionFilter==='bus'?(isMetro||isFeeder):false;
 });
}
function decoratePane(){
 if(!pane||!root.classList.contains('r16-results'))return;
 if(!pane.querySelector('#r17-mode-tabs')){
   const modes=document.createElement('div');modes.id='r17-mode-tabs';modes.setAttribute('role','tablist');
   modes.setAttribute('aria-label','Filter journey options');
   for(const [label,key] of [['All','all'],['Bus','bus'],['Metro','metro'],['Feeder','feeder']]){
     const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.mode=key;b.setAttribute('role','tab');
     b.onclick=()=>modeFilter(key);modes.appendChild(b);
   }
   const heading=[...pane.querySelectorAll('.r16-section-head')].find(e=>
     e.textContent.includes('All Transport Options'));
   if(heading)heading.insertAdjacentElement('afterend',modes);
 }
 if(!pane.querySelector('#r17-toolbar')){
   const controls=document.createElement('div');controls.id='r17-toolbar';
   const actions=[
      ['🚌 All vehicles','fleet',toggleFleet],
      ['☷ Route filters','filters',()=>openTools('filters')],
      ['⚙ Map settings','map',()=>openTools('map')],
      ['▣ Full map & tools','full',openFullMap]
   ];
   for(const [label,key,handler] of actions){
     const b=document.createElement('button');b.type='button';b.textContent=label;
     b.dataset.r17Action=key;b.onclick=handler;controls.appendChild(b);
   }
   const note=pane.querySelector('.r16-map-footnote');
   if(note)note.insertAdjacentElement('beforebegin',controls);
   else pane.appendChild(controls);
   const extra=document.createElement('p');extra.id='r17-details-note';extra.textContent=
     'Explore every mapped route in Route filters. All vehicles uses modelled positions, not live GPS.';
   controls.insertAdjacentElement('afterend',extra);
 }
 const fleetBtn=pane.querySelector('[data-r17-action="fleet"]');
 if(fleetBtn){const pressed=!!(typeof ptpFleetEnabled!=='undefined'&&ptpFleetEnabled);
   fleetBtn.textContent=pressed?'✓ All vehicles shown':'🚌 Show all vehicles';
   fleetBtn.classList.toggle('on',pressed);fleetBtn.setAttribute('aria-pressed',String(pressed));}
 applyFilter();
}
function decorateGuide(){
 if(!guide||!root.classList.contains('r16-results')||guide.querySelector('#r17-guide-buttons'))return;
 const div=document.createElement('div');div.id='r17-guide-buttons';
 const items=[
  ['🚌 Show all vehicles',toggleFleet],
  ['☷ All routes & filters',()=>openTools('filters')],
  ['🗺 Full map & controls',openFullMap],
  ['▣ Map legend',openLegend]
 ];
 for(const [label,fn] of items){const b=document.createElement('button');b.className='r17-guide-btn';
 b.type='button';b.textContent=label;b.onclick=fn;div.appendChild(b);}
 const foot=guide.querySelector('.r16-note');if(foot)foot.before(div);else guide.appendChild(div);
}
function decorate(){decoratePane();decorateGuide();}
const paneObserver=new MutationObserver(()=>decoratePane());
if(pane)paneObserver.observe(pane,{childList:true});
const guideObserver=new MutationObserver(()=>decorateGuide());
if(guide)guideObserver.observe(guide,{childList:true});
if(card){
 const syncCard=()=>{
   const open=!card.classList.contains('hidden')&&!!D&&!root.classList.contains('r17-fullmap');
   root.classList.toggle('r17-vehicle-open',open);
   if(open)hideSettings();
 };
 const cardObserver=new MutationObserver(syncCard);
 cardObserver.observe(card,{attributes:true,attributeFilter:['class']});
 syncCard();
}
function replaceOriginalRouteButton(){
 const b=$('r16-routes');if(b)b.onclick=()=>openTools('filters');
 const phone=$('r16-phone-help');
 if(phone){phone.onclick=()=>openTools('filters');phone.innerHTML='<span>🚌</span>Routes';phone.title='All routes and vehicles';}
 const extra=document.createElement('button');extra.type='button';extra.id='r17-header-vehicles';
 extra.textContent='🚌 All vehicles';extra.setAttribute('aria-label','Toggle all vehicles on map');
 extra.onclick=toggleFleet;
 const nav=$('r16-topbar')?.querySelector('nav');if(nav)nav.append(extra);
 for(const id of ['r16-map-view','r16-phone-map']){
   const button=$(id);if(button)button.addEventListener('click',hideSettings);
 }
}
replaceOriginalRouteButton();
function loadCities(){
 const el=$('r16-city-name');if(!el)return;
 const select=document.createElement('select');select.id='r17-city-select';
 select.setAttribute('aria-label','Select any mapped city in Pakistan');
 select.style.cssText='background:#f7fbf8;color:#174a2c;border:1px solid #cfe4d5;padding:8px;border-radius:9px;max-width:165px;font-weight:750';
 const addOptions=records=>{
  if(!Array.isArray(records)||!records.length)return;
  const seen=new Set();
  const saved=cityKey;
  select.replaceChildren();
  for(const c of records){
   if(!c.key||seen.has(c.key))continue;seen.add(c.key);
   const opt=document.createElement('option');opt.value=c.key;opt.textContent=c.name||c.key;
   select.appendChild(opt);
  }
  if(seen.has(saved))select.value=saved;
  el.replaceChildren(select);
 };
 fetch('cities.json').then(r=>r.ok?r.json():[]).then(addOptions).catch(()=>{el.textContent='Select city'});
 select.onchange=()=>{const key=select.value;if(typeof openCity==='function')openCity(key);
  try{history.replaceState(null,'','#'+encodeURIComponent(key));}catch(_){}
  hideSettings();root.classList.remove('r17-vehicle-open');
 };
 const sync=()=>{
  if(cityKey&&select.value!==cityKey){select.value=cityKey;}
  if(root.classList.contains('r17-fullmap')&&!JP?.from&&!JP?.to){
   // original full-map scene remains available on every city switch
  }
 };
 setInterval(sync,2500);
}
loadCities();
let lastResults=false;
const mo=new MutationObserver(()=>{
 const hasResults=root.classList.contains('r16-results');
 if(!hasResults&&lastResults){hideSettings();root.classList.remove('r17-vehicle-open');}
 lastResults=hasResults;
});
mo.observe(root,{attributes:true,attributeFilter:['class']});
decorate();
})();
