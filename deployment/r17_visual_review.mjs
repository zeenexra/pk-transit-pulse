import {chromium} from 'playwright-core';
import fs from 'node:fs/promises';
const base='http://127.0.0.1:8765',out='r17-review';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
let errors=0,failed=0;
async function page(name,width,height,path){
 const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:width<700,hasTouch:width<700});
 p.on('pageerror',e=>{errors++;console.error(name,'PAGE ERROR',String(e).slice(0,500))});
 await p.goto(base+'/'+path,{waitUntil:'domcontentloaded',timeout:45000});
 return p;
}
async function capture(p,name){await p.waitForTimeout(350);await p.screenshot({path:out+'/'+name+'.png',fullPage:name.startsWith('home')});console.log('CAPTURE',name)}
function assert(ok,message){if(!ok){failed++;throw new Error(message)}}
async function setupJourney(p){
 await p.waitForFunction(()=>typeof JP!=='undefined' && typeof JX!=='undefined'&&JX?.d?.pstops?.length>2,{timeout:30000});
 const data=await p.evaluate(async()=>{
  const routes=JX.d.pstops;
  let routeIndex=routes.findIndex((st,p)=>{const r=JX.d.routes[patRoute[p]];return r?.mode==='electric'&&st?.length>9});
  if(routeIndex<0)routeIndex=routes.findIndex(st=>st.length>9);
  if(routeIndex<0)throw Error('No available transport route to test');
  const stops=routes[routeIndex];
  JP.from=placeFromStop(stops[1]); JP.to=placeFromStop(stops[Math.floor(stops.length*.72)]);
  JP.open=true;document.body.classList.add('jpopen'); JP.when='now';JP.pref='balanced';
  store.set('walkProvider11','off');jpWalkNet=false;
  renderJP();await planJourneys();
  return {routes:JX.d.routes.length,from:JP.from.name,to:JP.to.name,results:JP.res.length};
 });
 console.log('JOURNEY',JSON.stringify(data));
 await p.waitForSelector('#r16-panel',{state:'visible',timeout:8000});
 await p.waitForSelector('#r17-toolbar',{state:'visible',timeout:8000});
 assert(data.results>0,'Feasible journey required for visual test');
}
async function boxState(p){
 return p.evaluate(()=>{
 const rect=id=>{const e=document.getElementById(id),r=e?.getBoundingClientRect();if(!r)return null;
 return {x:Math.round(r.x),y:Math.round(r.y),right:Math.round(r.right),bottom:Math.round(r.bottom),visible:getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden'};
 };
 return {tools:rect('panel'),guide:rect('r16-guide'),card:rect('card'),map:rect('map'),left:rect('r16-panel'),state:document.body.className,width:innerWidth};
 });
}
try{
 const home=await page('home-desktop',1440,900,'index.html');
 await home.locator('.r17-gallery').waitFor();
 assert((await home.locator('.hero-copy h2').textContent()).includes('Pakistan'),'Homepage must be countrywide');
 assert(await home.locator('#city option').count()>15,'City picker should offer nationwide coverage');
 for(const key of ['national-islamabad.webp','national-lahore.webp','national-karachi.webp']){
  const response=await home.request.get(base+'/assets/'+key);
  assert(response.status()===200,'Missing bundled high-resolution photograph: '+key);
 }
 await capture(home,'home-desktop');await home.close();
 const homeMobile=await page('home-mobile',390,844,'index.html');
 await homeMobile.locator('.r17-gallery').waitFor();
 await capture(homeMobile,'home-mobile');await homeMobile.close();
 const desktop=await page('journey-desktop',1440,900,'map.html#lahore');
 await setupJourney(desktop);await capture(desktop,'journey-desktop');
 await desktop.locator('#r16-routes').click();
 await desktop.locator('#panel').waitFor({state:'visible',timeout:10000});
 let b=await boxState(desktop);
 console.log('FILTERS',JSON.stringify(b));
 assert(b.tools.visible,'Route filter panel must be visible');
 assert(!b.guide.visible,'Guide must not cover route filters');
 assert(b.tools.x>=b.map.right-2,'Route filters should be in the reserved right column');
 assert(await desktop.locator('#panel .list label').count()>0,'Legacy route checkboxes and route list must remain visible');
 await capture(desktop,'route-filters-desktop');
 await desktop.locator('#r17-tools-close').click();
 assert(!(await desktop.locator('#panel').isVisible()),'Route filter panel must close');
 const fleet=desktop.locator('#r17-toolbar [data-r17-action="fleet"]');
 await fleet.click();
 const all=await desktop.evaluate(()=>ptpFleetEnabled);
 assert(all===true,'All vehicles control must enable native fleet view');
 await capture(desktop,'all-vehicles-desktop');
 try{
   await desktop.evaluate(()=>showCard(0));
   await desktop.locator('#card').waitFor({state:'visible',timeout:8000});
   b=await boxState(desktop);console.log('VEHICLE',JSON.stringify(b));
   assert(!b.guide.visible,'Guide must hide when an original vehicle card opens');
   assert(b.card.right<=1441 && b.card.x>=b.map.right-2,'Vehicle card must occupy visible right column');
   await capture(desktop,'vehicle-card-desktop');
   await desktop.evaluate(()=>hideCard());
 }catch(e){console.error('VEHICLE CARD CHECK FAILED',String(e));throw e}
 await desktop.locator('#r17-toolbar [data-r17-action="full"]').click();
 assert(await desktop.locator('#r17-back-map').isVisible(),'Back to journey required in original full map');
 assert(await desktop.locator('#head').isVisible(),'Original map controls must be restored in full map');
 await capture(desktop,'legacy-full-map');
 await desktop.locator('#r17-back-map').click();
 await desktop.close();
 const phone=await page('journey-mobile',390,844,'map.html#lahore');
 await setupJourney(phone);await capture(phone,'journey-mobile');
 await phone.locator('#r16-phone-help').click();
 await phone.locator('#panel').waitFor({state:'visible',timeout:8000});
 b=await boxState(phone); console.log('PHONE FILTERS',JSON.stringify(b));
 assert(b.tools.visible && !b.guide.visible,'Mobile route filters must be above (not behind) guidance card');
 assert(b.tools.x>=0&&b.tools.right<=391,'Mobile route panel must be within screen');
 await capture(phone,'route-filters-mobile');
 await phone.locator('#r17-tools-close').click();
 await phone.locator('#r16-phone-map').click();
 await capture(phone,'map-mobile');
 await phone.close();
 const karachi=await page('karachi-national',1280,800,'map.html#karachi');
 await karachi.waitForFunction(()=>typeof cityKey==='string'&&cityKey==='karachi',{timeout:30000});
 assert(await karachi.locator('#r17-city-select option').count()>15,'Map selector must allow all mapped cities');
 await capture(karachi,'karachi-map'); await karachi.close();
}catch(e){console.error('R17 CHECK FAILURE',String(e));failed++;}
await browser.close();
console.log('R17 summary: browser errors='+errors+' test failures='+failed);
if(failed||errors)process.exit(1);
