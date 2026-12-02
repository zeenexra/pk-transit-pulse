/* R16 homepage: reproduce the approved hero/form/header without replacing the working search logic. */
(()=>{'use strict';
const hero=document.querySelector('.hero-spotlight'),header=document.querySelector('.header-inner');
if(!hero||!header)return;
document.body.classList.add('ptp-r16-home');
const brandLabel=header.querySelector('.brand span');if(brandLabel)brandLabel.textContent='Pakistan Transit Pulse';
const scene=document.createElement('div');scene.className='r16-hero-scene';scene.setAttribute('aria-hidden','true');
const lahore=document.createElement('img');lahore.className='r16-lahore';lahore.src='assets/lahore.webp';lahore.alt='';lahore.loading='eager';scene.appendChild(lahore);
const bus=document.createElement('div');bus.className='r16-bus-backdrop';scene.appendChild(bus);
hero.insertBefore(scene,hero.firstChild);
// City selector belongs in the top-right on desktop, in the same place as the approved preview.
// Move the existing select instead of cloning it; the original home.js onchange still applies.
const selectLabel=document.querySelector('.city-label');
if(selectLabel){const group=document.createElement('div');group.className='r16-city';group.appendChild(selectLabel);header.appendChild(group);}
const nav=header.querySelector('nav');
if(nav){
  nav.replaceChildren();
  const links=[
    {name:'Plan Journey',href:'#planner',active:true},
    {name:'Maps',href:'map.html',map:true},
    {name:'Routes',href:'map.html#lahore',map:true},
    {name:'Help',dialog:'help'}
  ];
  for(const link of links){
    const el=document.createElement(link.dialog?'button':'a');
    if(link.dialog){el.type='button';el.dataset.dialog=link.dialog;el.addEventListener('click',()=>{
      document.querySelector('footer [data-dialog="help"]')?.click();
    });}
    else {el.href=link.href;if(link.map)el.dataset.cityMap='';}
    if(link.active)el.className='active';
    el.textContent=link.name;nav.appendChild(el);
  }
}
const title=document.querySelector('.hero-copy h2');
if(title && !document.getElementById('r15HeroCity')){title.innerHTML='Plan your journey across <span id="r15HeroCity">Lahore</span>';}
const pitch=document.querySelector('.hero-copy p');if(pitch)pitch.textContent='Find the best bus, metro and public transport routes across Lahore.';
const headline=document.querySelector('.planner-headline h1');if(headline)headline.appendChild(document.createTextNode(''));
const submit=document.querySelector('#journeyForm .primary');
if(submit)submit.innerHTML='⌕ &nbsp; Find my route <span aria-hidden="true">→</span>';
const modes=document.querySelectorAll('.ptp-mode-item .ptp-mode-icon');
if(modes.length>=5){['🚌','⚡','🚈','🚍','🚐'].forEach((symbol,i)=>modes[i].textContent=symbol);}
const footerHelp=document.querySelector('footer [data-dialog="help"]');
document.querySelectorAll('.ptp-mobile-nav [data-dialog="help"]').forEach(btn=>btn.addEventListener('click',()=>footerHelp?.click()));
})();
