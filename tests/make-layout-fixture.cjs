// Layout-only camera placeholder: no camera permissions and no fake inference results.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8').replace('id="cameraPanel" hidden','id="cameraPanel"');
fs.writeFileSync(path.join(root,'dist/qa-camera-layout.html'),html);
console.log('Created ignored QA camera layout fixture (not a real camera session).');
