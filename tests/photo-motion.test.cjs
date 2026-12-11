const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),C=require('../src/core.js');
const src=fs.readFileSync(path.join(__dirname,'../src/app.js'),'utf8');
const code=src.slice(src.indexOf('  let photoMotion='),src.indexOf("  $('photoViewer').onclick"));
function fixture(reduce=false){
  const records=[],flyers=[];
  const animate=(frames,opts)=>{records.push({frames,opts});return {finished:Promise.resolve(),cancel(){}};};
  const image={style:{},src:'',decode:()=>Promise.resolve(),animate,getBoundingClientRect:()=>({x:300,y:120,width:500,height:350})};
  const dialog={animate},viewer={hidden:true,animate,querySelector:()=>dialog};
  const nodes={focusedPhoto:image,photoViewer:viewer,photoCount:{},photoClose:{},photoPrev:{},photoNext:{}};
  const context=vm.createContext({C,reduce,focused:-1,photoImages:[{src:'data:image/jpeg;base64,YQ=='}],photoPositions:[{index:0,x:100,y:200,w:50,h:40}],photoZoom:1,photoZoomTarget:1,zoomTrack:{},$:id=>nodes[id],toast:()=>{},document:{createElement:()=>({style:{},setAttribute(){},animate,remove(){this.removed=true;}}),body:{append(node){flyers.push(node);}}}});
  vm.runInContext(code,context);return {context,nodes,records,flyers};
}
(async()=>{
  const f=C.photoFlight({x:100,y:200,w:50,h:40,angle:.1},{x:300,y:120,width:500,height:350});
  assert.equal(f[0].left,'75px');assert.equal(f[0].top,'180px');assert.equal(f[1].left,'300px');assert.equal(f[1].borderWidth,'0px');
  console.log('PASS thumbnail origin and image destination match');
  const a=fixture();await a.context.openPhoto(0);assert.equal(a.nodes.photoViewer.hidden,false);assert.equal(a.records.find(r=>r.opts.duration===340).frames[0].left,'75px');assert.ok(a.flyers[0].removed);assert.equal(a.nodes.focusedPhoto.style.visibility,'');
  console.log('PASS opening animates from actual thumbnail and cleans proxy');
  const before=a.records.length;await a.context.openPhoto(0);assert.equal(a.records.length,before+1);assert.equal(a.records.at(-1).opts.duration,140);
  console.log('PASS switching an open photo uses short fade, not another fly-in');
  const b=fixture();let decode; b.nodes.focusedPhoto.decode=()=>new Promise(r=>decode=r);const p=b.context.openPhoto(0);vm.runInContext('closePhoto(true)',b.context);decode();await p;assert.equal(b.nodes.photoViewer.hidden,true);assert.equal(b.flyers.length,0);
  console.log('PASS closing while decoding does not reopen stale photo');
  const r=fixture(true);await r.context.openPhoto(0);assert.equal(r.records.length,0);assert.equal(r.nodes.photoViewer.hidden,false);
  console.log('PASS reduced-motion skips movement');
})().catch(e=>{console.error(e);process.exitCode=1;});
