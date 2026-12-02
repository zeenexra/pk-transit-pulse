/* PTP R16: reference-faithful journey panels, actual mapped routes only. */
(function(){
'use strict';
if(typeof JP==='undefined'||typeof renderJP!=='function'||typeof jpChooseOption!=='function')return;
const root=document.body;root.classList.add('ptp-r16-map');
const safe=v=>String(v==null?'':v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const create=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e;};
const top=create('header');top.id='r16-topbar';
top.innerHTML='<a href="index.html" class="r16-logo"><span class="r16-brandmark">🚌</span><span>Pakistan Transit Pulse<small>by Sheher Saaz</small></span></a>'+
'<nav aria-label="Journey navigation"><button type="button" class="active" id="r16-plan">Plan Journey</button><button type="button" id="r16-map-view">Maps</button><button type="button" id="r16-routes">Routes</button><button type="button" id="r16-help">Help</button></nav><span class="r16-city" id="r16-city-name">Lahore</span>';
root.append(top);
const pane=create('section');pane.id='r16-panel';pane.setAttribute('aria-label','Journey transport options');root.append(pane);
const guide=create('aside');guide.id='r16-guide';guide.setAttribute('aria-label','Boarding and walking instructions');root.append(guide);
const info=create('div');info.id='r16-map-message';info.textContent='Routes and vehicle positions are modelled, not live GPS.';root.append(info);
const mobile=create('nav');mobile.id='r16-mobile-nav';mobile.setAttribute('aria-label','Mobile navigation');
mobile.innerHTML='<a href="index.html"><span>⌂</span>Home</a><button class="active" type="button" id="r16-phone-plan"><span>🚌</span>Journey</button><button type="button" id="r16-phone-map"><span>▧</span>Map</button><button type="button" id="r16-phone-help"><span>?</span>Help</button>';root.append(mobile);
const MODES=[['green','Green Bus','🚌'],['electric','Electric Bus','⚡'],['feeder','Feeder Bus','🚐'],['orange','Metro (Orange Line)','🚈'],['metrobus','Metrobus','🚍'],['city','City Bus','🚌']];
const modeName=k=>(MODES.find(m=>m[0]===k)||['','Walking','🚶'])[1];
const modeIcon=k=>(MODES.find(m=>m[0]===k)||['','Walking','🚶'])[2];
const firstRide=r=>r&&r.legs?r.legs.find(l=>l.type==='ride'):null;
const firstWalk=r=>r&&r.legs?r.legs.find(l=>l.type==='walk'&&l.from===-1):null;
const result=()=>JP.res?.length?JP.res[Math.max(0,JP.sel)]:null;
const resultIndex=()=>JP.res?.length?Math.max(0,JP.sel):-1;
const route=r=>{const l=firstRide(r);return l&&JX?.d?.routes?JX.d.routes[patRoute[l.p]]:null};
function classify(r){
 const rr=route(r);if(!rr)return 'walk';
 const m=String(rr.mode||'').toLowerCase(),id=String(rr.id||'').toUpperCase();
 if(m==='electric'||rr.group==='ev')return id==='EV03'?'green':'electric';
 if(id==='OL'||['metro','train','rail','metro_train'].includes(m))return 'orange';
 if(m==='brt'||id==='METRO')return 'metrobus';
 if(m==='speedo'||m==='feeder')return 'feeder';
 return 'city';
}
const length=r=>Math.max(0,Math.round((r.arr-r.dep)/60));
function walkText(l){if(!l)return 'No access walk';const m=Math.round((l.m||0)*WALK_DETOUR);return Math.ceil(l.sec/60)+' min · '+m+' m'+(typeof jpLegNetwork==='function'&&jpLegNetwork(l)?' checked':' est.');}
function resizeMap(){try{map?.resize();if(JP.res?.length)jpDrawMap(false);}catch(e){}}
function showMap(on){root.classList.toggle('r16-map-view',!!on);mobile.querySelector('#r16-phone-map').classList.toggle('active',!!on);mobile.querySelector('#r16-phone-plan').classList.toggle('active',!on);requestAnimationFrame(resizeMap);}
function optionRow(mode,i){
 const rr=i>=0?JP.res[i]:null;
 const active=!!rr&&i===resultIndex(),best=!!rr&&i===0;
 const line=rr?(route(rr)?.id||'Transit')+' · '+length(rr)+' min · '+walkText(firstWalk(rr)):'No feasible route found';
 return '<button type="button" data-r16-route="'+i+'" '+(rr?'':'disabled aria-disabled="true" ')+'aria-pressed="'+active+'" class="r16-option'+(active?' is-selected':'')+'">'+
 '<span class="r16-opt-icon" aria-hidden="true">'+mode[2]+'</span><span class="r16-opt-body"><b>'+safe(mode[1])+(best?' <span class="r16-best">BEST ROUTE</span>':'')+'</b><small>'+safe(line)+'</small></span>'+
 '<span class="r16-radio" aria-hidden="true">'+(active?'◉':'◯')+'</span></button>';
}
function refreshPanel(){
 const list=JP.res||[],chosen=new Map();
 list.forEach((r,i)=>{const k=classify(r);if(!chosen.has(k))chosen.set(k,i)});
 const r=result(),k=classify(r),name=r?(route(r)?.id||modeName(k)):'',ride=firstRide(r),caption=ride?(k==='orange'?'YOUR TRAIN':'YOUR BUS'):'YOUR JOURNEY';
 pane.innerHTML='<h2>Your Journey</h2><div class="r16-endpoints"><div class="r16-point from"><b>●</b><span>'+safe(JP.from?.name)+'</span></div>'+
 '<div class="r16-point to"><b>📍</b><span>'+safe(JP.to?.name)+'</span></div><button type="button" class="r16-edit-btn" id="r16-edit">✎ Edit</button></div>'+
 (r?'<div class="r16-section-head"><strong>'+caption+' · '+safe(name)+'</strong><span class="r16-best">'+(resultIndex()===0?'RECOMMENDED':'SELECTED')+'</span></div>':'')+
 '<div class="r16-section-head"><strong>All Transport Options</strong><small>'+list.length+' modelled option(s)</small></div>'+
 MODES.map(m=>optionRow(m,chosen.has(m[0])?chosen.get(m[0]):-1)).join('')+
 '<p class="r16-map-footnote">Unavailable modes cannot be selected. Walking distances without street routing are estimates.</p>'+
 (r?'<div class="r16-mobile-guidance"><h3>'+safe(caption)+' · '+safe(name)+'</h3><p>Board: '+safe(ride?stopName(ride.from):'Walk to destination')+'</p><p>'+walkText(firstWalk(r))+' · Arrive '+fmt(r.arr)+'</p><button type="button" class="r16-btn primary" id="r16-mobile-start">➤ Start journey</button></div>':'');
 pane.querySelector('#r16-edit').onclick=()=>{root.classList.add('r16-edit');jpToggle(true);requestAnimationFrame(()=>document.querySelector('#jpFrom')?.focus())};
 pane.querySelectorAll('[data-r16-route]:not(:disabled)').forEach(b=>b.onclick=()=>{if(root.classList.contains('r16-map-view'))showMap(false);jpChooseOption(+b.dataset.r16Route,document.getElementById('jpCheckOnSelect')?.checked!==false)});
 const start=pane.querySelector('#r16-mobile-start');if(start)start.onclick=()=>guide.querySelector('#r16-start')?.click();
}
function refreshGuide(){
 const r=result();if(!r){guide.innerHTML='<div class="r16-guide-head"><h2>No journey found</h2></div><p class="r16-map-footnote">Try a different time or increase your walking limit.</p>';return}
 const ride=firstRide(r),rr=route(r),k=classify(r),walk=firstWalk(r);
 const name=ride?(k==='orange'?'Your Train':'Your Bus'):'Your Walk';
 let steps='';
 function step(icon,title,subtitle){steps+='<li><span class="step-symbol" aria-hidden="true">'+icon+'</span><div><strong>'+safe(title)+'</strong><small>'+safe(subtitle)+'</small></div></li>';}
 if(walk&&walk.sec>0)step('🚶','Walk to nearest stop',stopName(ride?.from??0)+' · '+walkText(walk));
 if(ride){step(modeIcon(k),'Board '+(rr?.id||modeName(k)),stopName(ride.from)+' · '+fmt(ride.dep)+' (scheduled)');step('📍','Get off at '+stopName(ride.to),'Towards '+JP.to.name+' · '+fmt(ride.arr));}
 else step('🚶','Walk to destination',length(r)+' min estimated');
 const last=r.legs?.find(l=>l.type==='walk'&&l.to===-2);
 if(last?.sec>0)step('🚶','Walk to destination',walkText(last)+' · '+JP.to.name);
 guide.innerHTML='<div class="r16-guide-head"><span class="r16-best">'+(resultIndex()===0?'BEST ROUTE':'SELECTED ROUTE')+'</span><h2>'+safe(name+' – '+(rr?.id||modeName(k)))+'</h2><small>'+length(r)+' min · modelled service</small>'+
 ((k==='green'||k==='electric')?'<img src="assets/green-bus.webp" alt="Illustrative green bus">':'')+'</div>'+
 '<ol class="r16-trip-steps">'+steps+'</ol>'+
 '<button type="button" class="r16-btn primary" id="r16-start" '+(JP.checking||JP.selectionInvalid?'disabled':'')+'>➤ Start journey</button>'+
 '<button type="button" class="r16-btn secondary" id="r16-change">⇄ Change route</button>'+
 '<p class="r16-note">Timetable estimates, not live GPS. Verify service and boarding point before travel.</p>';
 guide.querySelector('#r16-start').onclick=()=>{const b=document.getElementById('jpStartJourney');if(b&&!b.disabled)b.click();else if(ride&&typeof ptpStartSelected==='function')ptpStartSelected(r);};
 guide.querySelector('#r16-change').onclick=()=>pane.querySelector('[data-r16-route]:not(:disabled):not([aria-pressed="true"])')?.focus();
}
let frame=0,layout=false;
function refresh(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;const ready=!!(JP.from&&JP.to&&!jpBusy);const changed=layout!==ready;layout=ready;root.classList.toggle('r16-results',ready);if(!ready){if(changed)resizeMap();return;}refreshPanel();refreshGuide();if(changed)resizeMap();})}
const original=renderJP;renderJP=function(){const out=original.apply(this,arguments);refresh();return out};
top.querySelector('#r16-plan').onclick=()=>{showMap(false);if(!JP.from||!JP.to)jpToggle(true)};
top.querySelector('#r16-map-view').onclick=()=>showMap(true);
top.querySelector('#r16-routes').onclick=()=>{if(typeof ptpDrawerOpen==='function')ptpDrawerOpen('menu',true);else jpToggle(true)};
top.querySelector('#r16-help').onclick=()=>{if(typeof toast==='function')toast('Routes use modelled timetables. Use Edit to change locations and walking settings.')};
mobile.querySelector('#r16-phone-plan').onclick=()=>{showMap(false);if(!JP.from||!JP.to)jpToggle(true)};
mobile.querySelector('#r16-phone-map').onclick=()=>showMap(true);
mobile.querySelector('#r16-phone-help').onclick=top.querySelector('#r16-help').onclick;
document.addEventListener('keydown',e=>{if(e.key==='Escape')root.classList.remove('r16-edit')});
document.addEventListener('click',e=>{if(e.target?.id==='jpX')root.classList.remove('r16-edit')});
window.addEventListener('resize',resizeMap);
refresh();
})();
