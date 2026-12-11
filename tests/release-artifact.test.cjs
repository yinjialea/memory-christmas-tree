const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../src/core.js');
const file=process.argv[2];if(!file)throw Error('Provide locally exported non-personal acceptance gift HTML');
const html=fs.readFileSync(file,'utf8'),root=path.resolve(__dirname,'..'),maker=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');
const read=h=>JSON.parse(h.match(/id="giftData" type="application\/json">([\s\S]*?)<\/script>/)[1]);
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}
const data=C.validateGift(read(html)),base=html.match(/window\.__EXPORT_BASE__="([^"]+)"/)[1],template=Buffer.from(base,'base64').toString(),blank=C.renderDocument(template,base,null);
test('real browser export embeds receiver, sender, title and multiline letter',()=>{assert.equal(data.to,'RELEASE_QA_RECIPIENT');assert.equal(data.from,'RELEASE_QA_SENDER');assert.equal(data.title,'礼物链路验收');assert.ok(data.message.includes('RELEASE_QA_PRIVATE_LETTER\n'));});
test('photo exists as self-contained valid JPEG bytes',()=>{assert.equal(data.photos.length,1);assert.ok(data.photos[0].startsWith('data:image/jpeg;base64,'));assert.equal(Buffer.from(data.photos[0].split(',')[1],'base64').subarray(0,3).toString('hex'),'ffd8ff');});
test('music is a complete valid WAV with expected local test duration',()=>{const wave=Buffer.from(data.music.split(',')[1],'base64');assert.equal(wave.toString('ascii',0,4),'RIFF');assert.equal(wave.toString('ascii',8,12),'WAVE');assert.equal(wave.readUInt32LE(40)/(wave.readUInt32LE(24)*2),.25);});
test('gift contains app, scene and independent pristine export template',()=>{assert.ok(html.includes('function paint('));assert.ok(template.includes('__GIFT_DATA__'));assert.ok(template.includes('__EXPORT_BASE__'));assert.equal(base,maker.match(/window\.__EXPORT_BASE__="([^"]+)"/)[1]);});
test('downloaded blank original is byte-identical to clean maker',()=>assert.equal(blank,maker));
test('blank original inherits none of test recipient, letter, music or photo',()=>{assert.equal(read(blank),null);for(const s of ['RELEASE_QA_RECIPIENT','RELEASE_QA_PRIVATE_LETTER',data.music,...data.photos])assert.ok(!blank.includes(s));});
test('blank can export another gift without inheriting first gift',()=>{const next=C.renderDocument(template,base,{...data,to:'SECOND_ACCEPTANCE',message:'second',photos:[],music:''});assert.equal(read(next).to,'SECOND_ACCEPTANCE');assert.ok(!next.includes('RELEASE_QA_PRIVATE_LETTER'));assert.equal(read(next).music,'');});
test('browser extension injected UI does not leak into gift',()=>{for(const s of ['aitopia-sidebar','ait-sidebar-chat','ait_clipboard'])assert.ok(!html.includes(s),s);});
test('gift decorative English stays removed',()=>{for(const s of ['MEMORY TREE','A LETTER FOR YOU','MAKE IT PERSONAL'])assert.ok(!html.includes(s));});
test('unpacked release HTML matches built maker hash',()=>{const unpacked=fs.readFileSync(path.join(root,'tests/output/unpacked-v0.7/拾光树-电脑体验版-v0.7/打开我-拾光树.html'));const sha=b=>crypto.createHash('sha256').update(b).digest('hex');assert.equal(sha(unpacked),sha(maker));});
fs.writeFileSync(path.join(root,'tests/output/accepted-gift.html'),html);fs.writeFileSync(path.join(root,'tests/output/accepted-blank.html'),blank);
console.log(count+' release artifact checks passed');
