/* Independent application code. No application code imported from reference repositories. */
const MemoryCore = (() => {
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  function safeJSON(value) { return JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029'); }
  function validateGift(raw) {
    if (!raw || raw.kind !== 'memory-tree' || raw.version !== 1) throw Error('不是拾光树作品');
    const text=(key,max)=>String(raw[key]||'').slice(0,max);
    const photos=Array.isArray(raw.photos)?raw.photos:[];
    if(photos.length>12)throw Error('最多12张照片');
    photos.forEach(p=>{if(typeof p!=='string'||!/^data:image\/(jpeg|png|webp);base64,[a-z\d+/=]+$/i.test(p))throw Error('照片数据格式不正确');});
    const music=raw.music||'';
    if(music&&!/^data:audio\/(mpeg|mp3|wav|x-wav|ogg|mp4);base64,[a-z\d+/=]+$/i.test(music))throw Error('音乐格式不正确');
    return {kind:'memory-tree',version:1,to:text('to',30),from:text('from',30),title:text('title',50),message:text('message',1600),theme:['frost','rose'].includes(raw.theme)?raw.theme:'frost',photos,music};
  }
  function nextIndex(index,step,count){return count?((index+step)%count+count)%count:0;}
  function photoFlight(source,target){
    const frame=(r,rotation)=>({left:r.x+'px',top:r.y+'px',width:Math.max(1,r.width)+'px',height:Math.max(1,r.height)+'px',transform:`rotate(${rotation}rad)`});
    return [{...frame({x:source.x-source.w/2,y:source.y-source.h/2,width:source.w,height:source.h},source.angle||0),borderWidth:'3px 3px 8px'}, {...frame(target,0),borderWidth:'0px'}];
  }
  function particleCount(width){return width<600?3400:4800;}
  function fingerStates(p,aspect=4/3){
    const dist=(a,b)=>Math.hypot((p[a].x-p[b].x)*aspect,p[a].y-p[b].y);
    const straight=(tip,pip,mcp)=>{
      const ax=(p[tip].x-p[pip].x)*aspect,ay=p[tip].y-p[pip].y,bx=(p[pip].x-p[mcp].x)*aspect,by=p[pip].y-p[mcp].y;
      const distal=Math.hypot(ax,ay),proximal=Math.hypot(bx,by);
      // Judge a finger in its own joint chain, not relative to the wrist.
      // Wrist-distance ratios can invert on one side of an index-only tilt.
      if(distal<.005||proximal<.005)return false;
      return (ax*bx+ay*by)/(distal*proximal)>.45&&dist(tip,mcp)>proximal*1.15;
    };
    return [[8,6,5],[12,10,9],[16,14,13],[20,18,17]].map(f=>straight(...f));
  }
  function classifyHands(hands,aspect=4/3,photoMode=false){
    if(!hands.length)return 'none';
    if(hands.length!==1)return 'two';
    const p=hands[0],dist=(a,b)=>Math.hypot((p[a].x-p[b].x)*aspect,p[a].y-p[b].y),fingers=fingerStates(p,aspect);
    const span=palmSpan(p,aspect),othersFolded=fingers.slice(1).every(v=>!v);
    // Letter gesture: two independently extended, separated fingers (V).
    // Thumb position is deliberately irrelevant: a crossed thumb/index can
    // never turn a one-finger photo gesture into a letter command.
    const raised=(tip,pip,mcp)=>dist(tip,mcp)>span*.9&&dist(tip,0)-dist(pip,0)>span*.2;
    if(span>.015&&fingers[0]&&fingers[1]&&!fingers[2]&&!fingers[3]&&raised(8,6,5)&&raised(12,10,9)&&dist(8,12)>span*.55)return 'peace';
    if(fingers.every(Boolean))return 'palm';
    if(fingers.every(v=>!v))return 'fist';
    // In photo mode a noisy little finger must not cancel the index gesture.
    // Middle/ring still must be folded, so V and a genuine open palm stay distinct.
    if(fingers[0]&&!fingers[1]&&!fingers[2]&&(photoMode||!fingers[3]))return 'point';
    return 'none';
  }
  function heartToggle(state,isHeart,time){
    if(state.last!=null&&time-state.last>250){state.since=null;state.releaseSince=null;}
    state.last=time;
    if(!isHeart){
      state.since=null;
      if(state.releaseSince==null)state.releaseSince=time;
      if(time-state.releaseSince>=250)state.locked=false;
      return false;
    }
    state.releaseSince=null;
    if(state.locked||time<(state.until||0))return false;
    if(state.since==null)state.since=time;
    if(time-state.since<420)return false;
    state.locked=true;state.since=null;state.until=time+1800;
    return true;
  }
  function handEvidence(hand,aspect=4/3){
    if(!hand)return null;
    const d=(a,b)=>Math.hypot((hand[a].x-hand[b].x)*aspect,hand[a].y-hand[b].y),scale=d(0,9);
    if(scale<.015)return null;
    const ext=[8,12,16,20].map(i=>d(i,0)/scale);
    return {ext,point:ext[0]>1.5&&ext.slice(1).every(v=>v<1.35),relaxed:ext[0]>1.2&&ext.slice(1).every(v=>v<1.6),palm:ext.filter(v=>v>1.5).length>=3};
  }
  // Photo-only arbitration: a recent index pose has a bounded 650ms grace
  // window. Uncertain poses never refresh it; missing hands never supply angles.
  function photoGesture(state,hand,raw,time,aspect=4/3){
    const emit=(kind,reason)=>state.decision={kind,reason};
    if(state.last!=null&&time-state.last>900){state.lastPoint=null;state.candidate=null;}
    state.last=time;
    const evidence=handEvidence(hand,aspect);
    if(raw==='peace'){state.candidate=null;return emit('peace','明确V手势，等待读信确认');}
    const strict=hand&&(evidence?.point||raw==='point'&&!evidence?.palm);
    if(strict){state.lastPoint=time;state.candidate=null;return emit('point','明确食指，翻页优先');}
    const recent=state.lastPoint!=null&&time-state.lastPoint<=650;
    if(hand&&recent&&(raw==='none'||raw==='palm')&&evidence?.relaxed&&!evidence.palm){
      state.candidate=null;return emit('point','食指短时容错，剩余'+Math.max(0,Math.round(650-(time-state.lastPoint)))+'毫秒');
    }
    if(raw==='palm'||raw==='fist'){
      if(state.candidate!==raw){state.candidate=raw;state.since=time;}
      const wait=raw==='palm'?600:320;
      if(time-state.since>=wait){state.lastPoint=null;return emit(raw,raw==='palm'?'持续张手确认，允许缩放':'持续握拳确认，关闭照片');}
      return emit('pending',raw==='palm'?'张手确认中，不抢占翻页':'握拳确认中，不抢占翻页');
    }
    state.candidate=null;
    if(recent)return emit('pending',hand?'手形短暂不确定，保留翻页准备':'手短暂丢失，保留准备但不翻页');
    return emit('none','食指已离开超过0.65秒，请重新竖直准备');
  }
  function palmSpan(hand,aspect=4/3){
    const distance=(a,b)=>Math.hypot((hand[a].x-hand[b].x)*aspect,hand[a].y-hand[b].y);
    return (distance(0,9)+distance(5,17))/2;
  }
  function depthZoom(state,span,time,current){
    if(!Number.isFinite(span)||span<.015)return current;
    if(state.last==null||time-state.last>700){state.anchor=span;state.base=current;state.filtered=span;}
    state.last=time;state.filtered+=(span-state.filtered)*.3;
    const ratio=state.filtered/state.anchor;
    return clamp(state.base*Math.pow(ratio,1.4),.65,2.1);
  }
  function renderDocument(template,base64,gift){
    if(!template.includes('__GIFT_DATA__')||!template.includes('__EXPORT_BASE__'))throw Error('制作器模板不完整');
    const bootstrap='window.__EXPORT_BASE__='+safeJSON(base64)+';';
    return template.replace('__EXPORT_BASE__',()=>bootstrap).replace('__GIFT_DATA__',()=>safeJSON(gift?validateGift(gift):null));
  }
  // One turn per neutral→tilt cycle. Returning to neutral can never emit a turn.
  function turn(state,degrees,time){
    if(state.last!=null&&time-state.last>900){state.ready=false;state.center=null;state.side=0;}
    state.last=time;
    if(!Number.isFinite(degrees)){state.ready=false;state.center=null;state.side=0;return 0;}
    if(degrees>=72&&degrees<=108){
      state.side=0;
      state.center=time;state.ready=true;
      return 0;
    }
    state.center=null;
    if(!state.ready)return 0;
    const side=degrees<=65?1:degrees>=115?-1:0;
    if(!side){state.side=0;return 0;}
    if(side!==state.side){state.side=side;state.since=time;return 0;}
    if(time-state.since<110)return 0;
    if(state.firedAt!=null&&time-state.firedAt<260)return 0;
    state.ready=false;state.side=0;state.firedAt=time;return side;
  }
  return {clamp,safeJSON,validateGift,nextIndex,photoFlight,renderDocument,particleCount,fingerStates,classifyHands,heartToggle,handEvidence,photoGesture,palmSpan,depthZoom,turn};
})();
if(typeof module!=='undefined')module.exports=MemoryCore;
