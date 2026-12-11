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
  function classifyHands(hands,aspect=4/3){
    if(!hands.length)return 'none';
    if(hands.length!==1)return 'two';
    const p=hands[0],dist=(a,b)=>Math.hypot((p[a].x-p[b].x)*aspect,p[a].y-p[b].y);
    const straight=(tip,pip,mcp)=>{
      const ax=(p[tip].x-p[pip].x)*aspect,ay=p[tip].y-p[pip].y,bx=(p[pip].x-p[mcp].x)*aspect,by=p[pip].y-p[mcp].y;
      return (ax*bx+ay*by)/(Math.hypot(ax,ay)*Math.hypot(bx,by)||1)>.65&&dist(tip,0)>dist(pip,0)*1.12;
    };
    const fingers=[[8,6,5],[12,10,9],[16,14,13],[20,18,17]].map(f=>straight(...f));
    const span=palmSpan(p,aspect),othersFolded=fingers.slice(1).every(v=>!v);
    // A finger-heart crosses the thumb and index shafts; the tips need not touch.
    // Measure proximity to the index shaft, not only tip-to-tip distance.
    const pointToSegment=(point,a,b)=>{
      const vx=(p[b].x-p[a].x)*aspect,vy=p[b].y-p[a].y,px=(p[point].x-p[a].x)*aspect,py=p[point].y-p[a].y;
      const t=clamp((px*vx+py*vy)/(vx*vx+vy*vy||1),0,1);
      return Math.hypot(px-t*vx,py-t*vy);
    };
    // A folded index in a fist can still lie far from the wrist. Require the
    // index chain to be straight AND its tip to extend past its middle joint.
    const indexRaised=fingers[0]&&dist(8,5)>span*.9&&dist(8,0)-dist(6,0)>span*.2;
    const thumbRaised=dist(4,0)>dist(5,0)+span*.08&&dist(4,5)>span*.35;
    const nearIndex=Math.min(pointToSegment(4,6,8),pointToSegment(3,6,8))<span*.42;
    const ix=(p[8].x-p[6].x)*aspect,iy=p[8].y-p[6].y,tx=(p[4].x-p[3].x)*aspect,ty=p[4].y-p[3].y;
    const directionCos=(ix*tx+iy*ty)/(Math.hypot(ix,iy)*Math.hypot(tx,ty)||1);
    const crossed=thumbRaised&&nearIndex&&dist(4,8)<span*1.15&&directionCos<.94;
    // Priority over point/fist; supports either hand and mirrored camera previews.
    if(span>.015&&othersFolded&&indexRaised&&crossed)return 'heart';
    if(fingers.every(Boolean))return 'palm';
    if(fingers.every(v=>!v))return 'fist';
    if(fingers[0]&&othersFolded)return 'point';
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
    if(degrees>=76&&degrees<=104){
      state.side=0;
      if(state.center==null)state.center=time;
      if(time-state.center>=170)state.ready=true;
      return 0;
    }
    state.center=null;
    if(!state.ready)return 0;
    const side=degrees<=65?1:degrees>=115?-1:0;
    if(!side){state.side=0;return 0;}
    if(side!==state.side){state.side=side;state.since=time;return 0;}
    if(time-state.since<110)return 0;
    state.ready=false;state.side=0;return side;
  }
  return {clamp,safeJSON,validateGift,nextIndex,photoFlight,renderDocument,particleCount,classifyHands,heartToggle,palmSpan,depthZoom,turn};
})();
if(typeof module!=='undefined')module.exports=MemoryCore;
