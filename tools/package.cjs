const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),version=require('../package.json').version,tag='v'+(version.endsWith('.0')?version.slice(0,-2):version),out=path.join(root,'交付',tag,'拾光树-电脑体验版-'+tag);
fs.mkdirSync(out,{recursive:true});
for(const [src,dest]of [['dist/index.html','打开我-拾光树.html'],['四种使用方式.md','使用说明.md'],['手势操作说明.md','手势操作说明.md'],['RELEASE_NOTES.md','版本说明.md'],['LICENSE','LICENSE.txt'],['THIRD_PARTY.md','第三方说明.md']])fs.copyFileSync(path.join(root,src),path.join(out,dest));
console.log(out);
