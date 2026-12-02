/* Pakistan Transit Pulse R15 — practical multimodal alternatives and accessible mobile UI.
   The original modelled route engine remains the source of journey times and availability.
   Missing transport modes must never be shown as available routes. */
(function () {
  'use strict';
  if (typeof JP === 'undefined' || typeof jpOrderOptions !== 'function' ||
      typeof renderJP !== 'function' || typeof jpChooseOption !== 'function') return;

  const types = [
    { key:'green', label:'Green Electric Bus', icon:'🚌' },
    { key:'metrobus', label:'Metrobus', icon:'🚍' },
    { key:'feeder', label:'Feeder Bus', icon:'🚐' },
    { key:'orange', label:'Orange Line', icon:'🚈' },
    { key:'city', label:'City Bus', icon:'🚎' }
  ];
  const mobile = () => window.matchMedia('(max-width:760px)').matches;
  function routeKind(rr) {
    if (!rr) return 'city';
    const m=String(rr.mode||'').toLowerCase(),id=String(rr.id||'').toUpperCase();
    if (m==='electric'||m==='ev') return 'green';
    if (id==='OL'||m==='metro'||m==='train'||m==='rail'||m==='metro_train') return 'orange';
    if (m==='brt'||id==='METRO') return 'metrobus';
    if (m==='speedo'||m==='feeder'||m==='feederbus') return 'feeder';
    return 'city';
  }
  function tripKinds(r) {
    const k=new Set();
    if (!r || !r.legs || !JX || !JX.d) return k;
    for(const l of r.legs) {
      if(l.type!=='ride') continue;
      const p=patRoute[l.p],rr=JX.d.routes[p];
      k.add(routeKind(rr));
    }
    return k;
  }
  function firstRide(r) { return r && r.legs ? r.legs.find(l=>l.type==='ride') : null; }
  function firstWalk(r) { return r && r.legs ? r.legs.find(l=>l.type==='walk'&&l.from===-1) : null; }
  function signature(r) {
    return (r.legs||[]).filter(l=>l.type==='ride')
      .map(l=>String(patRoute[l.p])+':'+l.from+':'+l.to).join('|') ||
      (r.k===0?'walk':'other');
  }

  /* Keep the true lowest-cost option first; expose one different feasible journey
     for each transport category where the timetable engine supplies one. */
  const originalOrder = jpOrderOptions;
  jpOrderOptions = function (res) {
    if (!Array.isArray(res)||!res.length) return originalOrder(res||[]);
    const ranked=res.slice().sort((a,b)=>jpCost(a)-jpCost(b));
    const original=originalOrder(res);
    const chosen=[],seen=new Set();
    const add=r=>{
      if(!r||chosen.length>=8)return;
      const sig=signature(r);
      if(seen.has(sig))return;
      seen.add(sig);chosen.push(r);
    };
    add(original[0]||ranked[0]);
    // Also surface the physically easiest boarding stop and a direct route, if feasible.
    const closest=ranked.filter(r=>r.k>0).sort((a,b)=>
      ((firstWalk(a)?.sec||0)-(firstWalk(b)?.sec||0))||jpCost(a)-jpCost(b))[0];
    add(closest);
    for(const type of types) add(ranked.find(r=>tripKinds(r).has(type.key)));
    for(const option of original) add(option);
    for(const option of ranked) add(option);
    return chosen;
  };

  /* A nearer street-level walk can beat a geographically closer but indirect stop.
     Only compare pedestrian paths after the passenger opts into the public
     routing provider; estimated results remain labelled as estimates. */
  const oldCompare=jpCheckComparison;
  jpCheckComparison = async function (res,origin,dest,active) {
    if (!jpWalkNet || store.get('walkProvider11','off')!=='open') {
      return oldCompare(res,origin,dest,active);
    }
    if(!JX || !origin || !dest || !active())return false;
    const maxM=JP.maxWalk*60*WALK;
    const nearStart=jpCandidates(origin,maxM).slice(0,5).map(pair=>
      [origin,jpPoint(pair[0])]);
    const nearEnd=jpCandidates(dest,maxM).slice(0,3).map(pair=>
      [jpPoint(pair[0]),dest]);
    const visited=new Set();
    let verified=false;
    for(const pair of [...nearStart,...nearEnd]){
      if(!active())return false;
      const key=jpPairKey(pair[0],pair[1]);
      if(visited.has(key))continue;
      visited.add(key);
      if(jpWalkCache.has(key)){verified=true;continue;}
      const result=await jpFoot(pair[0],pair[1]);
      if(!active())return false;
      if(result)verified=true;
    }
    // Cached network durations are used by jpAccessRows on recalculation.
    return verified;
  };

  /* A first boarding point farther away can dominate route selection when
     arrival times are very similar. Balance this without forcing a mode. */
  const originalCost=jpCost;
  jpCost=function(r,pref=JP.pref){
    const value=originalCost(r,pref);
    const access=firstWalk(r);
    return pref==='balanced' ? value + (access?.sec||0)*0.55 : value;
  };

  const originalChoose=jpChooseOption;
  jpChooseOption=function(index,check) {
    const promise=originalChoose(index,check);
    // On a phone, show the recommended card and ALL alternative choices first.
    // A tap on the card opens the detailed boarding/walking timeline.
    if(mobile() && JP.sel>=0) {
      JP.detailCollapsed=true;
      renderJP();
    }
    return promise;
  };

  function modeLabel(r){
    const kinds=[...tripKinds(r)];
    if(!kinds.length)return 'Walking only';
    return kinds.map(key=>types.find(t=>t.key===key)?.label||'Bus').join(' + ');
  }
  function closestAvailable(selected){
    const w=firstWalk(selected);
    const ride=firstRide(selected);
    if(!ride)return null;
    const p=jpPoint(ride.from),key=JP.from?jpPairKey(JP.from,p):null;
    const measured=key&&jpWalkCache.get(key);
    return {name:stopName(ride.from),sec:measured?.sec||w?.sec||0,
      m:Math.round(measured?.m||((w?.m||0)*WALK_DETOUR)),checked:!!measured};
  }
  function safeTextNode(tag,text,cls){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    el.textContent=text;
    return el;
  }
  function enhanceResults(){
    const panel=document.getElementById('jp');
    if(!panel||panel.classList.contains('hidden')||!JP.to||!JP.from)return;
    if(!JP.res?.length){
      if(jpBusy)return;
      const empty=safeTextNode('section',null,'r15-modes');
      empty.setAttribute('aria-label','Transport options unavailable for this journey');
      empty.appendChild(safeTextNode('h3','All transport options'));
      empty.appendChild(safeTextNode('p','No feasible timetable journey found for this origin, destination and walking limit. Try another time or adjust your preferences.'));
      const grid=safeTextNode('div',null,'r15-mode-grid');
      for(const type of types){
        const b=safeTextNode('button',null,'r15-mode');
        b.type='button';b.disabled=true;
        b.appendChild(safeTextNode('span',type.icon,'r15-symbol'));
        const caption=safeTextNode('span',null);
        caption.appendChild(safeTextNode('b',type.label));
        caption.appendChild(safeTextNode('small','No route found'));
        b.appendChild(caption);grid.appendChild(b);
      }
      empty.appendChild(grid);
      panel.appendChild(empty);
      return;
    }
    const section=panel.querySelector('.tfl-section');
    if(section){
      const container=safeTextNode('section',null,'r15-modes');
      container.setAttribute('aria-label','All transport options for this journey');
      container.appendChild(safeTextNode('h3','All transport options'));
      container.appendChild(safeTextNode('p','Recommended is selected automatically. Other choices appear when a feasible journey is found in the mapped timetable.'));
      const grid=safeTextNode('div',null,'r15-mode-grid');
      types.forEach(type=>{
        const choices=JP.res.map((r,i)=>tripKinds(r).has(type.key)?i:-1).filter(i=>i>=0);
        const index=choices.length?choices[0]:-1;
        const b=document.createElement('button');b.type='button';b.className='r15-mode';
        if(index<0){b.disabled=true;b.title='No feasible '+type.label+' journey found for this search';}
        else{b.onclick=()=>jpChooseOption(index,document.getElementById('jpCheckOnSelect')?.checked!==false);}
        if(index===JP.sel)b.classList.add('is-choice');
        if(index===0)b.classList.add('is-recommended');
        b.appendChild(safeTextNode('span',type.icon,'r15-symbol'));
        const lbl=safeTextNode('span',null);
        lbl.appendChild(safeTextNode('b',type.label));
        lbl.appendChild(safeTextNode('small',index<0?'No route found':(index===0?'Recommended':'View available option')));
        b.appendChild(lbl);
        grid.appendChild(b);
      });
      container.appendChild(grid);
      section.parentNode.insertBefore(container,section);
      const selected=JP.sel>=0?JP.res[JP.sel]:JP.res[0];
      const nearest=closestAvailable(selected);
      if(nearest){
        const note=safeTextNode('p',null,'r15-nearest-note');
        const label=nearest.checked?'Checked pedestrian path':'Estimated walk — verify on map';
        note.textContent='Board at '+nearest.name+' · '+nearest.m+' m · about '+Math.max(1,Math.ceil(nearest.sec/60))+' min. '+label+'.';
        section.parentNode.insertBefore(note,section);
      }
    }
    panel.querySelectorAll('.tfl-result').forEach((article)=>{
      const button=article.querySelector('.jres');
      if(!button)return;
      const index=Number(button.dataset.r);
      const item=JP.res[index];
      if(!item)return;
      const fare=button.querySelector('.tfl-fare');
      if(!fare)return;
      const label=safeTextNode('span',modeLabel(item),'r15-route-mode');
      const typesIn=tripKinds(item);
      if(typesIn.has('green')){
        const img=document.createElement('img');img.src='assets/green-bus.webp';
        img.alt='Green Electric Bus illustration';
        label.insertBefore(img,label.firstChild);
      }
      fare.parentNode.insertBefore(label,fare);
      if(index===0)fare.appendChild(safeTextNode('span','BEST ROUTE','r15-recommended'));
      if(index===JP.sel){
        const ride=firstRide(item);
        const isBus=ride? !tripKinds(item).has('orange')||[...tripKinds(item)].some(k=>k!=='orange'):false;
        fare.appendChild(safeTextNode('span',ride?(isBus?'YOUR BUS':'YOUR TRAIN'):'YOUR JOURNEY','r15-your-bus'));
        button.setAttribute('aria-current','true');
      }
      button.setAttribute('aria-label',modeLabel(item)+', '+(index===0?'recommended, ':'')+
        (index===JP.sel?'selected, ':'')+button.textContent.trim().replace(/\s+/g,' '));
    });
  }
  const originalRender=renderJP;
  renderJP=function(){
    const result=originalRender.apply(this,arguments);
    try{enhanceResults();}catch(e){console.warn('R15 result enhancement unavailable',e);}
    return result;
  };

  /* Highlight only the SELECTED vehicle route on the map; retain all other
     network lines and operator colors in the background. */
  const originalDraw=jpDrawMap;
  jpDrawMap=function(){
    const result=originalDraw.apply(this,arguments);
    try{
      if(map?.getLayer('jp-ride')){
        const selected=JP.sel>=0 && firstRide(JP.res[JP.sel]);
        map.setPaintProperty('jp-ride','line-color',selected?'#087c3f':['get','col']);
        map.setPaintProperty('jp-case','line-color',selected?'#e7fff0':'#ffffff');
      }
    }catch(e){/* map style may still be loading */}
    return result;
  };

  /* Bottom navigation on small screens: Home, Journey, Map, More. The
     advanced desktop controls remain accessible through More. */
  const dock=document.getElementById('ptpDock');
  if(dock){
    const button=document.createElement('button');
    button.id='ptpR15Map';button.type='button';button.title='Full map';button.setAttribute('aria-label','View full map');
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17" fill="none" stroke="currentColor" stroke-width="1.8"/></svg><span>Map</span>';
    dock.insertBefore(button,dock.querySelector('[data-drawer=menu]'));
    button.addEventListener('click',()=>{
      document.body.classList.add('ptp-peek');
      try{ptpDrawerClose();}catch(e){}
      if(typeof map!=='undefined'){map.resize();if(JP.res.length)jpDrawMap(true);}
    });
    // The existing dock toggles Journey; when returning from Map ensure
    // the results panel opens instead of being toggled closed.
    dock.addEventListener('click',e=>{
      const journey=e.target.closest('[data-drawer=journey]');
      if(mobile()&&journey&&document.body.classList.contains('ptp-peek')){
        e.preventDefault();e.stopImmediatePropagation();
        document.body.classList.remove('ptp-peek');
        jpToggle(true);
      }
    },true);
  }
})();
