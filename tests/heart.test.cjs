const assert=require('node:assert/strict'),C=require('../src/core.js'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
let checks=0;function test(name,fn){fn();checks++;console.log('PASS '+name);}
const privateSamplePath=path.join(__dirname,'hand-samples.cjs'),realSamples=fs.existsSync(privateSamplePath)?require(privateSamplePath):null;
if(!realSamples)console.log('SKIP private screenshot landmark regressions (local-only samples not distributed)');
function hand(heart=true){
  const p=Array.from({length:21},()=>({x:.5,y:.68}));
  p[0]={x:.5,y:.9};p[5]={x:.44,y:.65};p[9]={x:.5,y:.65};p[17]={x:.62,y:.7};
  p[6]={x:.44,y:.49};p[8]={x:.44,y:.3};p[4]=heart?{x:.46,y:.32}:{x:.23,y:.67};
  p[3]={x:.55,y:.48};
  return p;
}
test('single-hand heart wins over index point; normal index remains point',()=>{assert.equal(C.classifyHands([hand()]),'heart');assert.equal(C.classifyHands([hand(false)]),'point');});
test('mirrored, scaled and translated hearts still match',()=>{const p=hand().map(p=>({x:1-(.5+(p.x-.5)*.65),y:.5+(p.y-.5)*.65}));assert.equal(C.classifyHands([p]),'heart');assert.equal(C.classifyHands([hand(),hand()]),'two');});
function crossedHeart(){const p=hand(false);p[6]={x:.44,y:.5};p[8]={x:.32,y:.35};p[3]={x:.44,y:.53};p[4]={x:.5,y:.38};return p;}
test('crossed finger-heart matches even with widely separated tips',()=>{const p=crossedHeart();assert.ok(Math.hypot((p[4].x-p[8].x)*4/3,p[4].y-p[8].y)>C.palmSpan(p)*.34);assert.equal(C.classifyHands([p]),'heart');});
test('crossed hearts tolerate either hand, size and in-plane rotation',()=>{for(const mirror of [-1,1])for(const angle of [-.5,0,.5]){const p=crossedHeart().map(p=>{const x=(p.x-.5)*4/3*mirror*.7,y=(p.y-.5)*.7;return {x:.5+(x*Math.cos(angle)-y*Math.sin(angle))/(4/3),y:.5+x*Math.sin(angle)+y*Math.cos(angle)};});assert.equal(C.classifyHands([p]),'heart');}});
test('tucked thumb with a pointing finger is not a heart',()=>{const p=crossedHeart();p[3]={x:.48,y:.7};p[4]={x:.47,y:.67};assert.equal(C.classifyHands([p]),'point');});
if(realSamples)test('actual screenshot landmarks distinguish user fist and crossed heart',()=>{for(const s of realSamples)assert.equal(C.classifyHands([s.xy.map(([x,y])=>({x,y}))],s.aspect),s.expected,s.name);});
if(realSamples)test('real fist remains fist under mirror, rotation, scale and small landmark noise',()=>{const s=realSamples[0];for(const mirror of [-1,1])for(const angle of [-.4,0,.4])for(const scale of [.7,1,1.3])for(let n=0;n<10;n++){const p=s.xy.map(([x,y],i)=>{const u=(x-.6)*s.aspect*mirror*scale,v=(y-.6)*scale;return {x:.5+(u*Math.cos(angle)-v*Math.sin(angle))/s.aspect+Math.sin(i*7+n)*.002,y:.5+u*Math.sin(angle)+v*Math.cos(angle)+Math.cos(i*5+n)*.002};});assert.equal(C.classifyHands([p],s.aspect),'fist');}});
test('folded index never becomes heart just because tips are close',()=>{const p=crossedHeart();p[6]={x:.44,y:.4};p[8]={x:.45,y:.6};p[4]={x:.46,y:.59};assert.notEqual(C.classifyHands([p]),'heart');});
test('short gesture cannot trigger and holding cannot toggle twice',()=>{const s={};for(let t=0;t<=400;t+=100)assert.equal(C.heartToggle(s,true,t),false);assert.equal(C.heartToggle(s,true,500),true);for(let t=600;t<5000;t+=100)assert.equal(C.heartToggle(s,true,t),false);});
test('release plus cooldown required; detector flicker cannot rearm',()=>{const s={};for(let t=0;t<=500;t+=100)C.heartToggle(s,true,t);C.heartToggle(s,false,600);C.heartToggle(s,false,700);for(let t=800;t<=2500;t+=100)assert.equal(C.heartToggle(s,true,t),false);for(let t=2600;t<=2900;t+=100)C.heartToggle(s,false,t);for(let t=3000;t<3500;t+=100)assert.equal(C.heartToggle(s,true,t),false);assert.equal(C.heartToggle(s,true,3500),true);});
test('cooldown does not accumulate an early held gesture',()=>{const s={locked:false,until:1800};for(let t=0;t<2300;t+=100)assert.equal(C.heartToggle(s,true,t),false);assert.equal(C.heartToggle(s,true,2300),true);});
test('long tracking gaps reset dwell instead of causing instant action',()=>{const s={};C.heartToggle(s,true,0);assert.equal(C.heartToggle(s,true,1000),false);});
test('actual controller toggles letter and blocks scene gestures while reading',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8');
  const code=src.slice(src.indexOf('  function processHands('),src.indexOf('  function trackFrame('));
  const modal={hidden:true},status={},camera={videoWidth:640,videoHeight:480};let modeCalls=0,photoCalls=0,now=0;
  const ctx=vm.createContext({C,heartState:{},focused:-1,gestureName:'',gestureSince:0,gestureActed:false,zoomTrack:{},classifyHands:h=>h.length?h[0]:'none',$:id=>id==='letterModal'?modal:id==='camera'?camera:status,closePhoto:()=>photoCalls++,letter:()=>{modal.hidden=false;ctx.heartState={locked:true,until:now+1800};},mode:()=>modeCalls++,openPhoto:()=>photoCalls++});
  vm.runInContext(code,ctx);
  const frame=(name,t)=>{now=t;ctx.processHands(name?[name]:[],t);};
  for(let t=0;t<=500;t+=100)frame('heart',t);assert.equal(modal.hidden,false);
  for(let t=600;t<=3000;t+=100)frame('heart',t);assert.equal(modal.hidden,false);
  for(let t=3100;t<=3500;t+=100)frame('palm',t);assert.equal(modeCalls,0);
  for(let t=3600;t<=4100;t+=100)frame('heart',t);assert.equal(modal.hidden,true);assert.equal(photoCalls,1);
});
if(realSamples)test('actual controller clears old heart label immediately for a fist and never reads letter',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8'),code=src.slice(src.indexOf('  function processHands('),src.indexOf('  function trackFrame('));
  const modal={hidden:true},status={},camera={videoWidth:190,videoHeight:118};let opened=0;
  const ctx=vm.createContext({C,heartState:{},focused:-1,gestureName:'',gestureSince:0,gestureActed:false,zoomTrack:{},classifyHands:h=>C.classifyHands(h,camera.videoWidth/camera.videoHeight),$:id=>id==='letterModal'?modal:id==='camera'?camera:status,closePhoto:()=>{},letter:()=>opened++,mode:()=>{},openPhoto:()=>{}});
  vm.runInContext(code,ctx);const samples=realSamples,fist=samples[0].xy.map(([x,y])=>({x,y})),heart=samples[1].xy.map(([x,y])=>({x,y}));
  camera.videoWidth=188;camera.videoHeight=120;ctx.processHands([heart],0);assert.match(status.textContent,/比心/);
  camera.videoWidth=190;camera.videoHeight=118;ctx.processHands([fist],50);assert.match(status.textContent,/握拳/);
  for(let t=100;t<3000;t+=50)ctx.processHands([fist],t);assert.equal(opened,0);
});
console.log(checks+' heart checks passed');
