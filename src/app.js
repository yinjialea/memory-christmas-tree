(() => {
  'use strict';
  const C=MemoryCore,$=id=>document.getElementById(id),canvas=$('scene'),ctx=canvas.getContext('2d');
  const example={kind:'memory-tree',version:1,to:'特别的你',from:'一个惦记你的人',title:'愿你，日日有光',message:'这一年，有些瞬间很小，却一直记得。\n\n把它们挂在这棵树上，送给你。\n愿接下来的日子，有人陪你看雪，也有人陪你等春天。',theme:'frost',photos:[],music:''};
  let embedded=null;try{embedded=JSON.parse($('giftData').textContent);}catch(e){}
  let data=C.validateGift(embedded||example),gift=!!embedded;
  let W=0,H=0,dpr=1,rotation=0,spread=0,targetSpread=0,drag=null,focused=-1,toastTimer=0,photoImages=[],audio=null,lastT=0;
  let sceneZoom=1,sceneZoomTarget=1,photoZoom=1,photoZoomTarget=1,zoomTrack={};
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rng=(min,max)=>min+Math.random()*(max-min);
  const particles=Array.from({length:C.particleCount(innerWidth)},(_,i)=>{
    const y=rng(-1.15,1.12),f=(1.12-y)/2.27,r=.72*f*Math.sqrt(Math.random()),a=rng(0,Math.PI*2);
    const cloudAngle=rng(0,6.283),z=rng(-1,1),rad=rng(.65,1.7);
    return {x:Math.cos(a)*r,y,z:Math.sin(a)*r,cx:Math.cos(cloudAngle)*rad,cy:z*.9,cz:Math.sin(cloudAngle)*rad,s:rng(.7,1.65),phase:rng(0,7),gold:i%5===0};
  });
  const snow=Array.from({length:75},()=>({x:Math.random(),y:Math.random(),r:rng(.4,1.3),speed:rng(.007,.023)}));
  let photoPositions=[];
  function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3500);}
  function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,1.7);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
  addEventListener('resize',resize);resize();
  function sceneCenter(){return {x:W<600?W*.52:W*.66,y:W<600?H*.58:H*.49,scale:(W<600?Math.min(W*.59,H*.245):H*.32)*sceneZoom};}
  let projection=null;
  function project(x,y,z){const center=projection||sceneCenter(),cs=projection?projection.cs:Math.cos(rotation),sn=projection?projection.sn:Math.sin(rotation),rx=x*cs+z*sn,rz=z*cs-x*sn,k=3.8/(3.8+rz);return {x:center.x+rx*center.scale*k,y:center.y-y*center.scale*k,k,z:rz};}
  function roundRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
  function placeholder(i){const c=document.createElement('canvas');c.width=400;c.height=300;const g=c.getContext('2d'),colors=[['#b5d4df','#324f64'],['#e5c3bf','#76606b'],['#c8cfaf','#4e685b'],['#c5bfdf','#4e4d72']][i%4];const gr=g.createLinearGradient(0,0,400,300);gr.addColorStop(0,colors[0]);gr.addColorStop(1,colors[1]);g.fillStyle=gr;g.fillRect(0,0,400,300);g.fillStyle='#ffffff60';g.beginPath();g.arc(280,90,40,0,7);g.fill();g.fillStyle=colors[1];g.beginPath();g.moveTo(0,300);g.lineTo(0,240);g.lineTo(160,125);g.lineTo(280,245);g.lineTo(400,190);g.lineTo(400,300);g.fill();g.fillStyle='#ffffffbb';g.font='16px sans-serif';g.fillText(['冬日的光','一起走过','那些小事','留在心里'][i%4],24,270);return c;}
  let imageGeneration=0;
  async function refreshImages(){const generation=++imageGeneration;const list=await Promise.all(data.photos.map(src=>new Promise(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=src;})));if(generation!==imageGeneration)return;photoImages=list.filter(Boolean);if(!photoImages.length)photoImages=Array.from({length:6},(_,i)=>placeholder(i));drawThumbs();}
  function paint(time){const dt=Math.min((time-lastT)/1000||.016,.05);lastT=time;if(!drag&&!reduce)rotation+=dt*.1;spread+=(targetSpread-spread)*Math.min(1,dt*3);sceneZoom+=(sceneZoomTarget-sceneZoom)*Math.min(1,dt*5);photoZoom+=(photoZoomTarget-photoZoom)*Math.min(1,dt*5);if(focused>=0)$('focusedPhoto').style.transform=`scale(${photoZoom})`;ctx.clearRect(0,0,W,H);const c=sceneCenter();
    projection={...c,cs:Math.cos(rotation),sn:Math.sin(rotation)};
    const bg=ctx.createRadialGradient(c.x,c.y,10,c.x,c.y,Math.max(W,H)*.7);bg.addColorStop(0,data.theme==='rose'?'#25212f':'#172e40');bg.addColorStop(.45,'#0c1a29');bg.addColorStop(1,'#060e18');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
    for(const s of snow){if(!reduce)s.y=(s.y+dt*s.speed)%1;ctx.fillStyle='#d7e9f0';ctx.globalAlpha=.12+s.r*.1;ctx.beginPath();ctx.arc(s.x*W,s.y*H,s.r,0,7);ctx.fill();}ctx.globalAlpha=1;
    ctx.save();ctx.translate(c.x,c.y+c.scale*1.2);ctx.scale(1,.18);const ground=ctx.createRadialGradient(0,0,0,0,0,c.scale*.95);ground.addColorStop(0,'#b9dcec28');ground.addColorStop(1,'#b9dcec00');ctx.fillStyle=ground;ctx.fillRect(-c.scale,-c.scale,c.scale*2,c.scale*2);ctx.restore();
    // Small translucent lights do not need per-frame object sorting.
    // Keep the richer canopy affordable while camera inference is active.
    for(const p of particles){const q=project(p.x*(1-spread)+p.cx*spread,p.y*(1-spread)+p.cy*spread,p.z*(1-spread)+p.cz*spread);const flicker=.78+.22*Math.sin(time*.001+p.phase),size=p.s*q.k;ctx.globalAlpha=(.54+.25*q.k)*flicker;ctx.fillStyle=p.gold?'#e6c18b':data.theme==='rose'?'#e5bdd8':'#bde9f7';ctx.beginPath();ctx.arc(q.x,q.y,size,0,7);ctx.fill();if(p.gold||p.s>1.55){ctx.globalAlpha=.045;ctx.beginPath();ctx.arc(q.x,q.y,size*3.5,0,7);ctx.fill();}}
    ctx.globalAlpha=1;
    for(let i=0;i<175;i++){const u=i/174,angle=u*6.283*4.2,r=(1-u)*.74,y=-1.15+u*2.3;const p=project(Math.cos(angle)*r,y,Math.sin(angle)*r);ctx.globalAlpha=.75*(1-spread);ctx.fillStyle='#e4c595';ctx.beginPath();ctx.arc(p.x,p.y,1.15*p.k,0,7);ctx.fill();}
    const star=project(0,1.28,0);ctx.globalAlpha=1-spread;const glow=ctx.createRadialGradient(star.x,star.y,1,star.x,star.y,35);glow.addColorStop(0,'#fff0c3ad');glow.addColorStop(1,'#ffdfa000');ctx.fillStyle=glow;ctx.fillRect(star.x-35,star.y-35,70,70);ctx.strokeStyle='#ffe7b5';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(star.x-10,star.y);ctx.lineTo(star.x+10,star.y);ctx.moveTo(star.x,star.y-15);ctx.lineTo(star.x,star.y+15);ctx.stroke();ctx.globalAlpha=1;
    photoPositions=[];photoImages.forEach((im,i)=>{const u=(i+.7)/(photoImages.length+1),a=i*2.399,r=.23+(1-u)*.36;const x=Math.cos(a)*r*(1-spread)+Math.cos(a)*1.26*spread,y=(-.85+u*1.8)*(1-spread)+Math.sin(a)*.73*spread,z=Math.sin(a)*r*(1-spread)+Math.sin(a)*.64*spread;const p=project(x,y,z),width=(W<600?38:48)*p.k*(1+spread*.55),height=width*.78;photoPositions.push({x:p.x,y:p.y,w:width,h:height,index:i});ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.sin(a+rotation)*.08);ctx.shadowColor='#010911';ctx.shadowBlur=16;ctx.fillStyle='#e7e6df';roundRect(-width/2-3,-height/2-3,width+6,height+13,2);ctx.fill();ctx.shadowBlur=0;ctx.save();roundRect(-width/2,-height/2,width,height,1);ctx.clip();const ar=im.width/im.height,target=width/height;let sw=im.width,sh=im.height;if(ar>target)sw=sh*target;else sh=sw/target;ctx.drawImage(im,(im.width-sw)/2,(im.height-sh)/2,sw,sh,-width/2,-height/2,width,height);ctx.restore();ctx.restore();});requestAnimationFrame(paint);
  }requestAnimationFrame(paint);
  function mode(scatter){targetSpread=scatter?1:0;if(!scatter){sceneZoomTarget=1;zoomTrack={};}$('treeButton').classList.toggle('active',!scatter);$('scatterButton').classList.toggle('active',scatter);$('sceneMode').textContent=scatter?'02 / 散落的回忆':'01 / 回忆成树';}
  $('treeButton').onclick=()=>mode(false);$('scatterButton').onclick=()=>mode(true);
  canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,startX:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!drag)return;const delta=e.clientX-drag.x;rotation+=delta*.006;drag.moved ||= Math.abs(e.clientX-drag.startX)>8;drag.x=e.clientX;});
  canvas.addEventListener('pointerup',e=>{if(drag&&!drag.moved){const hit=photoPositions.map(p=>({...p,d:Math.hypot(p.x-e.clientX,p.y-e.clientY)})).sort((a,b)=>a.d-b.d)[0];if(hit&&hit.d<Math.max(30,hit.w*.8))openPhoto(hit.index);}drag=null;});
  canvas.addEventListener('pointercancel',()=>drag=null);
  let photoMotion=0,photoAnimations=[],flyingPhoto=null;
  function stopPhotoMotion(){
    photoMotion++;
    for(const a of photoAnimations)a.cancel();
    photoAnimations=[];
    if(flyingPhoto){flyingPhoto.remove();flyingPhoto=null;}
    $('focusedPhoto').style.visibility='';
    return photoMotion;
  }
  async function openPhoto(i){
    if(!photoImages.length)return;
    const wasOpen=!$('photoViewer').hidden,ticket=stopPhotoMotion();
    focused=C.nextIndex(i,0,photoImages.length);photoZoom=photoZoomTarget=1;zoomTrack={};
    const image=$('focusedPhoto'),im=photoImages[focused];
    image.style.transform='scale(1)';image.src=im.src||im.toDataURL('image/jpeg');
    $('photoCount').textContent=`${focused+1} / ${photoImages.length}`;
    try{await image.decode();}catch(e){}
    if(ticket!==photoMotion||focused<0)return;
    const viewer=$('photoViewer');viewer.hidden=false;
    const source=photoPositions.find(p=>p.index===focused);
    if(reduce)return;
    if(wasOpen||!source){
      const fade=image.animate([{opacity:.35},{opacity:1}],{duration:140,easing:'ease-out'});
      photoAnimations.push(fade);return;
    }
    const target=image.getBoundingClientRect();
    if(!target.width||!target.height)return;
    const flyer=document.createElement('img');flyer.src=image.src;flyer.alt='';flyer.className='photo-fly';flyer.setAttribute('aria-hidden','true');
    // Visible proxy starts at the actual canvas thumbnail, not at screen center.
    const frames=C.photoFlight(source,{x:target.x,y:target.y,width:target.width,height:target.height});
    Object.assign(flyer.style,frames[0]);document.body.append(flyer);flyingPhoto=flyer;image.style.visibility='hidden';
    const backdrop=viewer.animate([{opacity:0},{opacity:1}],{duration:260,easing:'ease-out'});
    const dialog=viewer.querySelector('.photo-dialog').animate([{opacity:0},{opacity:1}],{duration:180,delay:140,fill:'backwards'});
    const flight=flyer.animate(frames,{duration:340,easing:'cubic-bezier(.2,.75,.25,1)',fill:'forwards'});
    photoAnimations.push(backdrop,dialog,flight);
    try{await flight.finished;}catch(e){return;}
    if(ticket!==photoMotion)return;
    image.style.visibility='';flyer.remove();flyingPhoto=null;
  }
  function stepPhoto(d){if(photoImages.length<2){toast('只有一张照片，可以再加几张');return;}openPhoto(C.nextIndex(focused,d,photoImages.length));}
  const closePhoto=(immediate=false)=>{
    const ticket=stopPhotoMotion(),viewer=$('photoViewer');focused=-1;
    if(viewer.hidden)return;
    if(reduce||immediate===true){viewer.hidden=true;return;}
    const fade=viewer.animate([{opacity:1},{opacity:0}],{duration:130,easing:'ease-out'});photoAnimations.push(fade);
    fade.finished.then(()=>{if(ticket===photoMotion)viewer.hidden=true;}).catch(()=>{});
  };$('photoClose').onclick=()=>closePhoto();$('photoPrev').onclick=()=>stepPhoto(-1);$('photoNext').onclick=()=>stepPhoto(1);
  $('photoViewer').onclick=e=>{if(e.target===$('photoViewer'))closePhoto();};let touchX=0;$('focusedPhoto').addEventListener('touchstart',e=>touchX=e.touches[0].clientX,{passive:true});$('focusedPhoto').addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-touchX;if(Math.abs(dx)>45)stepPhoto(dx<0?1:-1);},{passive:true});
  let heartState={};
  function letter(){syncFields();$('letterTo').textContent=`致 ${data.to||'你'}`;$('letterTitle').textContent=data.title||'有些话，想对你说';$('letterBody').textContent=data.message||'愿你，日日有光。';$('letterFrom').textContent=data.from?`—— ${data.from}`:'';$('letterModal').hidden=false;heartState={locked:true,until:performance.now()+1800};}
  $('letterButton').onclick=letter;$('letterClose').onclick=()=>$('letterModal').hidden=true;$('letterModal').onclick=e=>{if(e.target===$('letterModal'))$('letterModal').hidden=true;};
  addEventListener('keydown',e=>{if(/INPUT|TEXTAREA/.test(e.target.tagName))return;if(e.key==='Escape'){closePhoto();$('letterModal').hidden=true;document.body.classList.remove('editing');}if(focused>=0&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();stepPhoto(e.key==='ArrowLeft'?-1:1);}});
  function syncFields(){if(gift)return;for(const k of ['to','from','title','message'])data[k]=$(k+'Input').value;}
  function syncView(){document.body.classList.toggle('rose',data.theme==='rose');if(gift){$('heroTitle').textContent=data.title||'给你的，一点光。';$('heroCopy').textContent=`给 ${data.to||'你'}\n${data.from?'来自 '+data.from:'这个冬天，留一点光给彼此。'}`;$('dedication').textContent='每一张照片，都是认真留下的瞬间。';}}
  for(const k of ['to','from','title','message']){$(k+'Input').value=data[k];$(k+'Input').addEventListener('input',syncFields);}
  $('editToggle').onclick=()=>document.body.classList.toggle('editing');$('editorClose').onclick=() => document.body.classList.remove('editing');$('previewButton').onclick=()=>{syncFields();document.body.classList.remove('editing');toast('可以拖动、散开，或者点开一张照片');};
  document.querySelectorAll('[data-theme]').forEach(b=>b.onclick=()=>{data.theme=b.dataset.theme;document.querySelectorAll('[data-theme]').forEach(s=>s.classList.toggle('selected',s===b));syncView();});
  function drawThumbs(){const list=$('photoList');if(!list)return;list.replaceChildren();data.photos.forEach((src,i)=>{const item=document.createElement('div');item.className='photo-thumb';const img=document.createElement('img');img.src=src;img.alt=`照片${i+1}`;const btn=document.createElement('button');btn.textContent='×';btn.setAttribute('aria-label',`移除照片${i+1}`);btn.onclick=()=>{data.photos.splice(i,1);refreshImages();};item.append(img,btn);list.append(item);});}
  function readFile(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('文件读取失败'));r.readAsDataURL(file);});}
  async function shrink(file){if(!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('请选择 JPG、PNG 或 WebP');if(file.size>25*1024*1024)throw Error('单张图片请小于25MB');const im=new Image();const url=URL.createObjectURL(file);try{await new Promise((res,rej)=>{im.onload=res;im.onerror=()=>rej(Error('图片无法读取'));im.src=url;});const scale=Math.min(1,1200/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.84);}finally{URL.revokeObjectURL(url);}}
  $('photosInput').onchange=async e=>{const files=[...e.target.files],btn=$('exportButton');btn.disabled=true;try{if(files.length+data.photos.length>12)throw Error('一棵树最多放12张照片');for(const f of files)data.photos.push(await shrink(f));await refreshImages();toast(`已放入 ${data.photos.length} 张照片`);}catch(err){toast(err.message);await refreshImages();}finally{btn.disabled=false;e.target.value='';}};
  $('musicInput').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>6*1024*1024)throw Error('音乐请控制在6MB以内');const uri=await readFile(f);C.validateGift({...data,music:uri});data.music=uri;setAudio();toast('音乐已加入；请确认你有使用和分享权限');}catch(err){toast(err.message);}e.target.value='';};
  function setAudio(){if(audio)audio.pause();audio=data.music?new Audio(data.music):null;if(audio)audio.loop=true;$('musicButton').hidden=!audio;$('musicButton').textContent='播放音乐';}
  $('musicButton').onclick=async()=>{if(!audio)return;try{if(audio.paused){await audio.play();$('musicButton').textContent='暂停音乐';}else{audio.pause();$('musicButton').textContent='播放音乐';}}catch(e){toast('请再次点击播放音乐');}};
  function downloadDocument(payload,name){
    const base64=window.__EXPORT_BASE__;
    if(!base64)throw Error('原版模板缺失，请重新获取制作器');
    const template=new TextDecoder().decode(Uint8Array.from(atob(base64),c=>c.charCodeAt(0)));
    const html=C.renderDocument(template,base64,payload);
    const blob=new Blob([html],{type:'text/html;charset=utf-8'}),a=document.createElement('a'),url=URL.createObjectURL(blob);
    a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
  }
  $('exportButton').onclick=()=>{try{syncFields();if(!data.photos.length){toast('先放几张自己的照片，再送给 TA');return;}downloadDocument(data,'拾光树-送给'+(data.to||'你').replace(/[<>:"/\\|?*\u0000-\u001f]/g,'').slice(0,20)+'.html');toast('礼物已导出：照片、音乐和信已放进文件，可单独发给朋友。');}catch(e){toast('导出失败：'+e.message);}};
  const showOriginal=()=>{$('originalModal').hidden=false;};
  $('originalButton').onclick=showOriginal;
  $('originalClose').onclick=()=>$('originalModal').hidden=true;
  $('originalModal').onclick=e=>{if(e.target===$('originalModal'))$('originalModal').hidden=true;};
  $('downloadOriginal').onclick=()=>{try{downloadDocument(null,'拾光树-空白原版.html');toast('已下载空白原版，不含礼物内容。');}catch(e){toast(e.message);}};
  $('copyCreator').onclick=async()=>{try{await navigator.clipboard.writeText('小尹同学聊AI');toast('账号名已复制，到抖音搜索即可');}catch(e){toast('抖音搜索：小尹同学聊AI');}};
  addEventListener('keydown',e=>{if(e.key==='Escape')$('originalModal').hidden=true;});
  // Optional MediaPipe integration. Core scene/photo/letter/export has no network dependency.
  let tracker=null,stream=null,tracking=false,starting=false,lastFrame=-1,turn={},gestureName='',gestureSince=0,gestureActed=false;
  const gestureTime=()=>performance.now();
  let cameraFrame=0;
  function haltCamera(){tracking=false;cancelAnimationFrame(cameraFrame);cameraFrame=0;zoomTrack={};turn={};gestureName='';gestureActed=false;heartState={locked:!$('letterModal').hidden,until:performance.now()+1800};if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('camera').srcObject=null;$('cameraPanel').hidden=true;$('gestureButton').textContent='手势';if(tracker){tracker.close();tracker=null;}}
  function classifyHands(hands){const v=$('camera');return C.classifyHands(hands,v.videoWidth/v.videoHeight||4/3);}
  function processHands(hands,t){
    try{
      if($('originalModal').hidden===false){C.heartToggle(heartState,false,t);delete heartState.photoTrack;zoomTrack={};turn={};gestureName='';$('gestureStatus').textContent='先关闭原版下载窗口';return;}
      const raw=classifyHands(hands),letterOpen=!$('letterModal').hidden,photoMode=focused>=0&&!letterOpen,h=hands[0],v=$('camera'),aspect=v.videoWidth/v.videoHeight||4/3;
      let name=raw,intent=null;
      if(photoMode){
        const state=heartState.photoTrack||(heartState.photoTrack={});
        intent=C.photoGesture(state,h,raw,t,aspect);name=intent.kind;
        if(name==='point')heartState.photoPointAt=t;
      }else delete heartState.photoTrack;
      const letterAllowed=name==='peace'&&(focused<0||t-(heartState.photoPointAt??-Infinity)>=600);
      if(C.heartToggle(heartState,letterAllowed,t)){
        if(letterOpen)$('letterModal').hidden=true;else{closePhoto(true);letter();}
        delete heartState.photoTrack;zoomTrack={};turn={};gestureName='';return;
      }
      if(letterOpen){zoomTrack={};turn={};gestureName='';$('gestureStatus').textContent=t<(heartState.until||0)?'读信中 · 稍等，再比V关闭':'松开后，再比V关闭信件';return;}
      if(photoMode&&(name==='pending'||name==='none')){
        zoomTrack={};if(name==='none')turn={};else if(!h){turn.side=0;turn.since=null;}$('gestureStatus').textContent=intent.reason;return;
      }
      if(!h){zoomTrack={};turn={};gestureName='';gestureActed=false;$('gestureStatus').textContent='请把手放进画面';return;}
      if(name==='peace'){
        zoomTrack={};gestureName='';$('gestureStatus').textContent=letterAllowed?'单手比V · 稍停读信':'先停下翻页 · 保持V读信';return;
      }
      const dy=h[5].y-h[8].y,dx=(h[8].x-h[5].x)*aspect,angle=dy>0?Math.atan2(dy,dx)*180/Math.PI:NaN;
      // Photo navigation is resolved BEFORE global gesture timers and zoom.
      if(photoMode&&name==='point'){
        zoomTrack={};const step=C.turn(turn,angle,t);
        if(step){stepPhoto(step);if(typeof reportGestureAction==='function')reportGestureAction(step>0?'下一张':'上一张',t);}
        $('gestureStatus').textContent=intent.reason+' · 左倾下一张 / 右倾上一张';return;
      }
      if(photoMode&&name==='fist'){delete heartState.photoTrack;turn={};zoomTrack={};closePhoto(true);mode(false);$('gestureStatus').textContent='握拳确认 · 关闭照片';return;}
      if(name!==gestureName){gestureName=name;gestureSince=t;gestureActed=false;}
      if(name!=='point')turn={};
      $('gestureStatus').textContent={point:'食指 · 竖直稍停看照片',palm:'张手',fist:'握拳 · 成树',two:'请只用一只手',none:'未识别 · 调整一下手势'}[name]||'手势识别中';
      if(name==='point'&&!photoMode&&!(Math.abs(angle-90)<20)){gestureSince=t;return;}
      if(name==='palm'){
        const zoom=C.depthZoom(zoomTrack,C.palmSpan(h,aspect),t,photoMode?photoZoom:sceneZoom);
        if(photoMode)photoZoomTarget=zoom;else sceneZoomTarget=zoom;
        $('gestureStatus').textContent=`张手 · 前推放大 / 后拉缩小 · ${zoom.toFixed(1)}×`;
        if(!photoMode&&t-gestureSince>=320)mode(true);return;
      }
      zoomTrack={};if(t-gestureSince<320||name==='two'||gestureActed)return;
      if(name==='fist'){gestureActed=true;closePhoto(true);mode(false);}else if(name==='point'&&Math.abs(angle-90)<20){gestureActed=true;openPhoto(0);turn={};}
    }finally{if(typeof showGestureDebug==='function')showGestureDebug(hands,t);}
  }
  function trackFrame(t){if(!tracking)return;const v=$('camera');if(v.readyState>=2&&lastFrame!==v.currentTime){lastFrame=v.currentTime;try{const r=tracker.detectForVideo(v,t);processHands((r.landmarks||[]).slice(0,1),t);}catch(e){haltCamera();toast('手势运行中断，仍可用鼠标和触屏操作');return;}}queueTracking();}
  function queueTracking(){cameraFrame=requestAnimationFrame(trackFrame);}
  $('gestureButton').onclick=async()=>{if(starting)return;if(tracking){haltCamera();return;}starting=true;$('gestureButton').textContent='加载中…';try{if(!navigator.mediaDevices?.getUserMedia)throw Error('当前浏览器不支持摄像头，请用桌面Chrome/Edge打开');toast('手势增强需联网加载引擎；摄像头画面仅本地处理');const mp=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');const files=await mp.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');tracker=await mp.HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',delegate:'CPU'},runningMode:'VIDEO',numHands:1});stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:480}},audio:false});$('camera').srcObject=stream;await $('camera').play();$('cameraPanel').hidden=false;tracking=true;turn={};gestureName='';gestureActed=false;lastFrame=-1;$('gestureButton').textContent='关闭手势';queueTracking();}catch(e){haltCamera();toast('手势未开启：'+(e.message||'引擎加载失败')+'。点击操作不受影响。');}finally{starting=false;}};
  addEventListener('pagehide',haltCamera);
  function compactCamera(compact){$('cameraPanel').classList.toggle('compact',compact);document.body.classList.toggle('camera-expanded',!compact);$('cameraToggle').textContent=compact?'展开':'收起';$('cameraToggle').setAttribute('aria-expanded',String(!compact));}
  const syncCameraDock=()=>document.body.classList.toggle('camera-on',!$('cameraPanel').hidden);
  new MutationObserver(syncCameraDock).observe($('cameraPanel'),{attributes:true,attributeFilter:['hidden']});syncCameraDock();
  const debug=document.createElement('pre');debug.id='gestureDebug';debug.setAttribute('aria-label','实时手势识别详情');debug.textContent='等待摄像头识别';$('cameraPanel').append(debug);
  let debugAction='尚未翻页',debugActionAt=0;
  function reportGestureAction(action,t){debugAction=action;debugActionAt=t;}
  function showGestureDebug(hands,t){
    const name=classifyHands(hands),h=hands[0],v=$('camera'),aspect=v.videoWidth/v.videoHeight||4/3;
    let angle=NaN;if(h){const dy=h[5].y-h[8].y,dx=(h[8].x-h[5].x)*aspect;if(dy>0)angle=Math.atan2(dy,dx)*180/Math.PI;}
    const label={point:'只伸食指',palm:'张开手掌',peace:'V手势',fist:'握拳',two:'两只手',none:'未识别'}[name]||name;
    const decision=heartState.photoTrack?.decision,effective=focused>=0&&decision?decision.kind:name;
    let gate=effective!=='point'?(decision?.reason||'不是单食指，本帧不翻页'):focused<0?'尚未打开照片':!Number.isFinite(angle)?'角度无效':turn.ready?'已回正就绪，可以倾斜':'已翻一次：食指回到竖直附近即可复位，不用停住';
    const flags=h?C.fingerStates(h,aspect).map((up,i)=>['食指','中指','无名指','小指'][i]+(up?'伸直':'收起')).join(' / '):'未检出手';
    debug.textContent='原始手形：'+label+' · '+hands.length+'只手\n手指判定：'+flags+'\n预览食指角度：'+(Number.isFinite(angle)?(180-angle).toFixed(0)+'°（右为0°）':'无效/未检出')+'\n看图处理：'+(decision?.reason||'未进入看图分支')+'\n翻页状态：'+gate+'\n当前页面：'+(!$('letterModal').hidden?'信件':focused>=0?'照片 '+(focused+1):'树形场景')+'\n最近翻页：'+debugAction+(debugActionAt?'（'+((t-debugActionAt)/1000).toFixed(1)+'秒前）':'')+'\n处理提示：'+$('gestureStatus').textContent;
  }
  compactCamera(false);
  $('cameraToggle').onclick=()=>compactCamera(!$('cameraPanel').classList.contains('compact'));
  // Diagnostic build: never auto-collapse the camera when resizing or opening photos.
  if(gift){document.body.classList.add('gift');$('editToggle').textContent='我也做一棵 ↗';$('editToggle').onclick=showOriginal;$('editor').remove();$('footerMark').textContent='一份专属你的冬日回忆';}else{document.body.classList.add('editing');}
  if(!gift)$('footerMark').textContent='拾光树 · 照片专用识别诊断版';
  syncView();refreshImages();setAudio();
})();
