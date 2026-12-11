const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),tag='v'+require('../package.json').version.split('.').slice(0,2).join('.'),out=path.join(root,'交付',tag,'拾光树-电脑体验版-'+tag);
fs.mkdirSync(out,{recursive:true});
for(const [src,dest]of [['dist/index.html','打开我-拾光树.html'],['四种使用方式.md','使用说明.md'],['手势操作说明.md','手势操作说明.md'],['手势示意-v0.6.png','手势示意-v0.6.png'],['RELEASE_NOTES.md','版本说明.md'],['LICENSE','LICENSE.txt'],['THIRD_PARTY.md','第三方说明.md']])fs.copyFileSync(path.join(root,src),path.join(out,dest));
console.log(out);
