const fs=require('node:fs'),assert=require('node:assert/strict'),C=require('../src/core.js');
const giftHTML=fs.readFileSync(process.argv[2],'utf8');
const payload=h=>JSON.parse(h.match(/id="giftData" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const g=C.validateGift(payload(giftHTML));assert.equal(g.to,'四场景验收');assert.equal(g.photos.length,2);assert.ok(g.music.startsWith('data:audio/'));assert.ok(g.message.includes('不应出现在空白原版'));
assert.ok(!giftHTML.includes('aitopia'));console.log('PASS actual gift: 2 photos, music and private letter embedded');
if(process.argv[3]){
  const blank=fs.readFileSync(process.argv[3],'utf8');assert.equal(payload(blank),null);
  for(const privateValue of [g.to,g.message,g.music,...g.photos])assert.ok(!blank.includes(privateValue),'private data leaked');
  const base=blank.match(/window\.__EXPORT_BASE__="([^"]+)"/)[1];
  const newGift=C.renderDocument(Buffer.from(base,'base64').toString(),base,{kind:'memory-tree',version:1,to:'另一个人',photos:[]});
  assert.equal(payload(newGift).to,'另一个人');assert.ok(!newGift.includes(g.to));
  console.log('PASS actual blank original: no gift photos/music/letter; can export another independent gift');
}
