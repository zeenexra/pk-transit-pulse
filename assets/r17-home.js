/* R17 national presentation: use the existing city search everywhere. */
(function(){
'use strict';
const hero=document.querySelector('.r16-hero-scene'),copy=document.querySelector('.hero-copy');
if(!hero||!copy)return;
document.body.classList.add('ptp-r17-home');
const art=document.createElement('div');art.className='r17-gallery';art.setAttribute('aria-label','Real Pakistani public transport scenes');
for(const [cl,city] of [['r17-islamabad','Islamabad'],['r17-lahore','Lahore'],['r17-karachi','Karachi']]){
 const panel=document.createElement('div');panel.className='r17-photo '+cl;
 const name=document.createElement('span');name.className='r17-photo-name';name.textContent=city;
 panel.append(name);art.append(panel);
}
hero.append(art);
const h=copy.querySelector('h2');if(h)h.textContent='Plan Your Journey Across Pakistan';
const p=copy.querySelector('p');if(p){p.textContent='Find suitable bus, electric transit, metro and feeder routes in cities across Pakistan.';p.id='r17-nation-subtitle';}
const chip=document.createElement('span');chip.className='r17-national-chip';chip.textContent='Cities across Pakistan · Select a city to begin';
copy.append(chip);
// Keep the original selected-city control and autocomplete; no city is hardcoded.
const nav=document.querySelector('.ptp-mode-strip');
if(nav){
 nav.setAttribute('aria-label','Pakistan transport modes (availability depends on city)');
 const modeNames=['Electric buses','Urban transit','Metro / rail','BRT / Metrobus','Feeder & city buses'];
 nav.querySelectorAll('.ptp-mode-item small').forEach((small,i)=>{
  if(modeNames[i])small.textContent='Where available';
 });
}
const credits=document.createElement('div');credits.className='r17-credit';
credits.innerHTML='Photo credits: <a href="https://commons.wikimedia.org/wiki/File:Islamabad_Green_Line_Metrobus.jpg" target="_blank" rel="noopener">Islamabad Green Line — Toofllab</a>, '+
 '<a href="https://commons.wikimedia.org/wiki/File:Lahore_Metro_06.jpg" target="_blank" rel="noopener">Lahore Orange Line — Shahzaib Damn Cruze</a> and '+
 '<a href="https://commons.wikimedia.org/wiki/File:Greenline_Metro_Station_Karachi.jpg" target="_blank" rel="noopener">Karachi Green Line — King Eliot</a>. '+
 'Photos cropped/optimized under <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Routes vary by city.';
const main=document.querySelector('main');if(main)main.append(credits);
})();
