// Development only; end users open the distributed HTML directly.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../dist'),port=Number(process.env.PORT||8771);
if(!fs.existsSync(path.join(root,'index.html'))){console.error('请先运行 npm run build');process.exit(1);}
http.createServer((req,res)=>{
  let file;
  try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));}catch(e){res.writeHead(400);res.end('Bad request');return;}
  if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);res.end('Forbidden');return;}
  fs.stat(file,(err,stat)=>{if(err||!stat.isFile()){res.writeHead(404);res.end('Not found');return;}res.setHeader('Content-Type',path.extname(file)==='.html'?'text/html; charset=utf-8':'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(file).pipe(res);});
}).listen(port,'127.0.0.1',()=>console.log(`拾光树开发预览 http://127.0.0.1:${port}/ — 仅本机，不是对外分享链接`));
