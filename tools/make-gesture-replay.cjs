// QA ONLY. Replays generated landmarks through unchanged production functions.
// No camera / permission request. Never packaged into user downloads.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const hook=`
  const qa=document.createElement('aside');qa.style.cssText='position:fixed;top:5px;left:5px;z-index:100;background:#fff;color:#123;padding:10px;max-width:430px;font:12px sans-serif';
  qa.innerHTML='<b>合成关键点回放（非真人摄像头验收）</b><br><button id="qaRun">运行双向翻页与读信验收</button><pre id="qaResults">等待运行</pre>';document.body.append(qa);
  function qaPoint(deg){const p=Array.from({length:21},()=>({x:.5,y:.72}));p[0]={x:.9,y:.75};p[5]={x:.5,y:.65};p[9]={x:.5,y:.65};p[17]={x:.65,y:.7};for(const [i,r]of [[6,.12],[7,.21],[8,.3]])p[i]={x:.5+r*Math.cos(deg*Math.PI/180)/(4/3),y:.65-r*Math.sin(deg*Math.PI/180)};return p;}
  function qaV(){const p=qaPoint(90);p[0]={x:.5,y:.95};p[5]={x:.43,y:.65};p[6]={x:.4,y:.45};p[8]={x:.35,y:.23};p[10]={x:.54,y:.43};p[12]={x:.6,y:.2};return p;}
  function qaWeak(deg){const p=qaPoint(deg);p[0]={x:.5,y:.95};p[9]={x:.5,y:.65};p[10]={x:.5,y:.58};p[12]={x:.5,y:.51};p[13]={x:.55,y:.65};p[14]={x:.55,y:.58};p[16]={x:.55,y:.51};p[17]={x:.6,y:.7};p[18]={x:.6,y:.61};p[20]={x:.6,y:.52};return p;}
  function qaPalm(scale=1){const p=qaPoint(90);p[0]={x:.5,y:.95};for(const [m,j,k,x]of [[5,6,8,.4],[9,10,12,.5],[13,14,16,.6],[17,18,20,.7]]){p[m]={x,y:.65};p[j]={x,y:.4};p[k]={x,y:.15};}return p.map(v=>({x:.5+(v.x-.5)*scale,y:.6+(v.y-.6)*scale}));}
  async function qaHold(hand,ms){const end=performance.now()+ms;while(performance.now()<end){processHands(hand?[hand]:[],performance.now());await new Promise(r=>setTimeout(r,40));}}
  $('qaRun').onclick=async()=>{const rows=[];const result=$('qaResults');$('qaRun').disabled=true;try{
    document.body.classList.remove('editing');await refreshImages();await openPhoto(0);
    const expected=[0,1,1,0,0,5,5,0],angles=[90,50,90,130,90,130,90,50];
    for(let i=0;i<angles.length;i++){await qaHold(qaPoint(angles[i]),angles[i]===90?45:360);if(focused!==expected[i]||!$('letterModal').hidden)throw Error('照片回放失败 step '+i+' actual '+focused);rows.push('PASS '+angles[i]+'° → 照片'+(focused+1));result.textContent=rows.join('\\n');}
    await openPhoto(0);await qaHold(qaPoint(90),80);if(classifyHands([qaWeak(50)])!=='palm')throw Error('张手噪声样本构造不符');await qaHold(qaWeak(50),360);if(focused!==1||!$('letterModal').hidden)throw Error('张手噪声抢走下一张');rows.push('PASS 张手误判期间仍下一张');
    await qaHold(qaPoint(90),80);await qaHold(null,160);await qaHold(qaWeak(130),360);if(focused!==0||!$('letterModal').hidden)throw Error('丢帧/张手噪声抢走上一张');rows.push('PASS 短暂丢手/张手误判仍上一张');
    await qaHold(qaPalm(),750);await qaHold(qaPalm(1.3),400);if(focused!==0||photoZoomTarget<1.15)throw Error('持续明确张手未缩放');rows.push('PASS 持续明确张手才缩放照片');
    await qaHold(qaV(),1200);if($('letterModal').hidden)throw Error('V未打开信');rows.push('PASS V打开信');
    await qaHold(qaV(),2000);if($('letterModal').hidden)throw Error('持续V误关闭信');rows.push('PASS 持续V不误关');
    await qaHold(null,400);await qaHold(qaV(),600);if(!$('letterModal').hidden)throw Error('再次V未关闭信');rows.push('PASS 松开再V关闭信');
    await openPhoto(0);const fist=qaPoint(90);fist[8]={x:.5,y:.8};await qaHold(fist,420);if(focused!==-1)throw Error('握拳未关闭照片');rows.push('PASS 握拳关闭照片');
    rows.push('RESULT PASSED');result.textContent=rows.join('\\n');
  }catch(e){result.textContent=rows.join('\\n')+'\\nRESULT FAILED '+e.message;}finally{$('qaRun').disabled=false;}};
`;
const marker='  syncView();refreshImages();setAudio();\n})();';let html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');if(!html.includes(marker))throw Error('QA insertion point changed');
html=html.replace(marker,'  syncView();refreshImages();setAudio();\n'+hook+'\n})();');fs.writeFileSync(path.join(root,'dist/qa-gesture-replay.html'),html);console.log('Created local QA replay, no camera requested');
