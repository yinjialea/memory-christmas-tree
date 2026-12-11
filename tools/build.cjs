const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=n=>fs.readFileSync(path.join(root,'src',n),'utf8');
let template=read('index.html');
for(const [token,file]of [['__CSS__','style.css'],['__CORE__','core.js'],['__APP__','app.js']])template=template.replace(token,()=>read(file)+(file==='style.css'?'\n'+read('refinements.css'):''));
// Export a pristine build template, never document.outerHTML (extensions may inject private UI).
const C=require('../src/core.js');
const maker=C.renderDocument(template,Buffer.from(template).toString('base64'),null);
fs.mkdirSync(path.join(root,'dist'),{recursive:true});
fs.writeFileSync(path.join(root,'dist/index.html'),maker);
console.log('Built dist/index.html — '+(Buffer.byteLength(maker)/1024).toFixed(1)+' KB');
