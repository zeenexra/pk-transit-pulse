import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
const url='http://127.0.0.1:8765';
const screenshotDir='r16-review';
await fs.mkdir(screenshotDir,{recursive:true});
const chrome=process.env.CHROME_PATH||'/usr/bin/google-chrome';
const browser=await chromium.launch({headless:true,executablePath:chrome,args:['--no-sandbox','--disable-dev-shm-usage']});
async function shot(name,viewport,location,setup){
 const page=await browser.newPage({viewport,deviceScaleFactor:1,hasTouch:viewport.width<650,isMobile:viewport.width<650});
 const errors=[];page.on('pageerror',e=>errors.push(String(e.message).slice(0,250)));
 try{
  await page.goto(url+'/'+location,{waitUntil:'domcontentloaded',timeout:45000});
  if(setup)await setup(page);
  else await page.locator('.r16-hero-scene').waitFor({timeout:15000});
  await page.waitForTimeout(900);
  const target=screenshotDir+'/'+name+'.png';
  await page.screenshot({path:target,fullPage:location==='index.html'});
  console.log(name,JSON.stringify({screenshot:target,title:await page.title(),errors:errors.slice(0,6)}));
 }catch(err){
  const target=screenshotDir+'/'+name+'-error.png';
  await page.screenshot({path:target,fullPage:false}).catch(()=>{});
  console.log('SCREENSHOT ERROR',name,String(err),errors);
 }
 await page.close();
}
async function setupJourney(page){
 try{
  await page.waitForFunction(()=>typeof JP!=='undefined' && typeof JX!=='undefined' && !!JX && !!JX.d?.pstops?.length,{timeout:26000});
  const result=await page.evaluate(async()=>{
   const pats=JX.d.pstops;const pIndex=pats.findIndex((ps,p)=>{
     const ri=patRoute[p],r=JX.d.routes[ri];
     return r?.mode==='electric' && ps?.length>9;
   });
   let routeIndex=pIndex;
   if(routeIndex<0)routeIndex=pats.findIndex(ps=>ps.length>9);
   if(routeIndex<0)throw Error('No suitable modelled route');
   const stops=pats[routeIndex];
   JP.from=placeFromStop(stops[1]);
   JP.to=placeFromStop(stops[Math.floor(stops.length*.72)]);
   JP.open=true;document.body.classList.add('jpopen');
   JP.when='now';JP.pref='balanced';
   store.set('walkProvider11','off');jpWalkNet=false;
   renderJP();
   await planJourneys();
   return {from:JP.from.name,to:JP.to.name,results:JP.res.length,selected:JP.sel,route:routeIndex};
  });
  console.log('JOURNEY',JSON.stringify(result));
  await page.waitForSelector('#r16-panel',{state:'visible',timeout:8000});
  await page.waitForTimeout(1600);
 }catch(e){console.log('JOURNEY PREVIEW WARNING',String(e));}
}
await shot('homepage-desktop',{width:1440,height:900},'index.html');
await shot('homepage-mobile',{width:390,height:844},'index.html');
await shot('journey-desktop',{width:1440,height:900},'map.html#lahore',setupJourney);
await shot('journey-mobile',{width:390,height:844},'map.html#lahore',setupJourney);
await browser.close();
