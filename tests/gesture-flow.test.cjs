const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),C=require('../src/core.js');
const src=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8'),code=src.slice(src.indexOf('  function processHands('),src.indexOf('  function trackFrame('));
let count=0;function test(name,fn){fn();console.log('PASS '+name);count++;}
function fixture(){
 const nodes={letterModal:{hidden:true},originalModal:{hidden:true},gestureStatus:{},camera:{videoWidth:640,videoHeight:480}},calls={open:0,close:0,modes:[],steps:[]};let current='none',now=0;
 const c=vm.createContext({C,heartState:{},focused:-1,gestureName:'',gestureSince:0,gestureActed:false,zoomTrack:{},turn:{},photoZoom:1,sceneZoom:1,photoZoomTarget:1,sceneZoomTarget:1,$:id=>nodes[id],classifyHands:()=>current,openPhoto:()=>{calls.open++;c.focused=0;c.turn={};},closePhoto:()=>{calls.close++;c.focused=-1;},mode:v=>calls.modes.push(v),stepPhoto:v=>calls.steps.push(v),letter:()=>{nodes.letterModal.hidden=false;c.heartState={locked:true,until:now+1800};}});
 vm.runInContext(code,c);
 function frame(name,t,angle=90){current=name;now=t;const h=Array.from({length:21},()=>({x:.5,y:.6}));h[0]={x:.5,y:.9};h[5]={x:.5,y:.65};h[9]={x:.5,y:.65};h[17]={x:.65,y:.65};h[8]={x:.5+.25*Math.cos(angle*Math.PI/180)/(4/3),y:.65-.25*Math.sin(angle*Math.PI/180)};c.processHands(name==='lost'?[]:[h],t);}
 return {c,nodes,calls,frame};
}
test('tilted index can become vertical and open after dwell without lowering hand',()=>{const f=fixture();f.frame('point',0,45);f.frame('point',400,45);assert.equal(f.calls.open,0);f.frame('point',450,90);assert.equal(f.calls.open,0);f.frame('point',750,90);assert.equal(f.calls.open,1);f.frame('point',800,90);assert.equal(f.calls.open,1);});
test('fist closes photo and restores tree once per stable gesture',()=>{const f=fixture();f.c.focused=0;f.frame('fist',0);f.frame('fist',350);f.frame('fist',500);assert.equal(f.c.focused,-1);assert.equal(f.calls.close,1);assert.deepEqual(f.calls.modes,[false]);});
test('palm zooms focused photo without closing it or scattering behind it',()=>{const f=fixture();f.c.focused=0;f.frame('palm',0);f.frame('palm',400);assert.equal(f.calls.close,0);assert.equal(f.calls.modes.length,0);assert.equal(f.c.focused,0);});
test('scene palm waits 320ms before scattering',()=>{const f=fixture();f.frame('palm',0);f.frame('palm',300);assert.equal(f.calls.modes.length,0);f.frame('palm',350);assert.deepEqual(f.calls.modes,[true]);});
test('point flip requires neutral rearm; holding or returning never repeats',()=>{const f=fixture();f.c.focused=0;for(const [t,a]of [[0,90],[200,90],[240,50],[370,50],[500,50],[600,90],[800,90],[900,130],[1030,130],[1100,90]])f.frame('point',t,a);assert.deepEqual(f.calls.steps,[1,-1]);});
test('losing hand clears flip and zoom anchors',()=>{const f=fixture();f.c.focused=0;f.frame('point',0);f.frame('point',200);f.c.zoomTrack={anchor:.5};f.frame('lost',240);assert.equal(Object.keys(f.c.zoomTrack).length,0);f.frame('point',280,50);f.frame('point',450,50);assert.equal(f.calls.steps.length,0);});
test('switching away from index requires neutral rearm on return',()=>{const f=fixture();f.c.focused=0;f.frame('point',0);f.frame('point',200);f.frame('none',230);f.frame('point',270,50);f.frame('point',430,50);assert.equal(f.calls.steps.length,0);});
test('download modal blocks all background gestures and heart action',()=>{const f=fixture();f.nodes.originalModal.hidden=false;for(let t=0;t<1500;t+=100)f.frame('heart',t);assert.equal(f.nodes.letterModal.hidden,true);assert.equal(f.calls.close,0);assert.equal(f.calls.open,0);});
test('reading letter blocks fist, palm, point and no-hand actions',()=>{const f=fixture();f.nodes.letterModal.hidden=false;for(const [n,t]of [['fist',0],['fist',400],['palm',500],['point',900],['lost',1000]])f.frame(n,t);assert.equal(f.nodes.letterModal.hidden,false);assert.equal(f.calls.open+f.calls.close+f.calls.modes.length,0);});
test('invalid index angle cancels a previously armed turn',()=>{const s={};C.turn(s,90,0);C.turn(s,90,200);C.turn(s,NaN,250);C.turn(s,50,300);assert.equal(C.turn(s,50,450),0);});
test('stopping camera cancels inference frame and clears gesture state',()=>{
 const nodes={letterModal:{hidden:true},camera:{},cameraPanel:{hidden:false},gestureButton:{}},cancelled=[];let stopped=0,closed=0;
 const c=vm.createContext({tracking:true,zoomTrack:{anchor:.4},turn:{ready:true},gestureName:'heart',gestureActed:true,heartState:{},stream:{getTracks:()=>[{stop:()=>stopped++}]},tracker:{close:()=>closed++},performance:{now:()=>100},cancelAnimationFrame:id=>cancelled.push(id),$:id=>nodes[id]});
 vm.runInContext(src.slice(src.indexOf('  let cameraFrame='),src.indexOf('  function classifyHands('))+'\ncameraFrame=42;haltCamera();',c);
 assert.deepEqual(cancelled,[42]);assert.equal(stopped,1);assert.equal(closed,1);assert.equal(c.tracking,false);assert.equal(c.gestureName,'');assert.equal(nodes.cameraPanel.hidden,true);assert.ok(src.includes("textContent='关闭手势';queueTracking();"));
});
console.log(count+' flow checks passed');
