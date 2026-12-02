/* R15 journey-mode and pedestrian-candidate smoke tests. No external APIs. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync('assets/r15-journey.js','utf8');
const routes=[
  {id:'EV03', mode:'electric',group:'ev'},
  {id:'RT-12',mode:'speedo',group:'bus'},
  {id:'METRO',mode:'brt',group:'mass'},
  {id:'OL',mode:'metro',group:'mass'},
  {id:'CITY01',mode:'city',group:'bus'}
];
const chosenCalls=[];
const ctx={
  JP:{sel:-1,res:[],to:null,maxWalk:10,pref:'balanced'},
  JX:{d:{routes},stopPats:[]},
  patRoute:[0,1,2,3,4],
  renderJP:()=>null,
  jpChooseOption:async i=>{chosenCalls.push(i)},
  jpDrawMap:()=>{},
  jpCost:r=>r.score,
  jpOrderOptions:res=>res.slice().sort((a,b)=>a.score-b.score).slice(0,2),
  jpCheckComparison:async()=>false,
  jpWalkNet:false,
  store:{get:()=> 'off'},
  window:{matchMedia:()=>({matches:false})},
  document:{getElementById:()=>null},
  jpPairKey:(a,b)=>[a.x,a.y,b.x,b.y].join(':'),
  jpPoint:i=>({x:i,y:i}),
  jpCandidates:()=>[],
  jpFoot:async()=>null,
  jpWalkCache:new Map(),
  WALK:1.25,
  console
};
vm.createContext(ctx);
vm.runInContext(code,ctx,{filename:'r15-journey.js'});
const mk=(score,p)=>({score,k:1,legs:[
  {type:'walk',from:-1, to:p+1, sec:60+(p*10),m:50},
  {type:'ride',p,from:p+1,to:p+10},
  {type:'walk',from:p+10,to:-2,sec:120,m:100}
]});
const results=[mk(20,0),mk(10,1),mk(30,2),mk(40,3),mk(50,4)];
const options=ctx.jpOrderOptions(results);
assert.equal(options[0].score,10,'best recommendation must remain first');
assert.ok(options.length>=5,'must retain every feasible mapped transport category');
for(let i=0;i<5;i++) assert.ok(options.some(r=>r.legs.some(l=>l.p===i)),'missing mapped route '+i);
assert.equal(new Set(options.map(r=>r.legs.find(l=>l.type==='ride').p)).size,5);
(async()=>{
  const origin={x:100,y:100},dest={x:200,y:200};
  assert.equal(await ctx.jpCheckComparison(results,origin,dest,()=>true),false,
    'with pedestrian provider disabled, do not request walking paths');
  let calls=0;
  ctx.jpWalkNet=true;
  ctx.store.get=()=> 'open';
  ctx.jpCandidates=(p)=>p===origin?[[0,10],[1,20],[2,30],[3,40],[4,50],[5,60]]:
    [[0,10],[1,20],[2,30],[3,40]];
  ctx.jpFoot=async()=>{calls++;return {m:115,sec:100}};
  assert.equal(await ctx.jpCheckComparison(results,origin,dest,()=>true),true);
  assert.equal(calls,8,'check five origin and three destination candidates');
  console.log('R15 journey recommendation, all-mode coverage and walking opt-in tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
