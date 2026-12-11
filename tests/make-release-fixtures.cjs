// Disposable, non-personal browser acceptance data. Never shipped in a release.
const fs=require('node:fs'),path=require('node:path');
const out=path.join(__dirname,'output');fs.mkdirSync(out,{recursive:true});
const rate=16000,n=rate/4,b=Buffer.alloc(44+n*2);
b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
for(let i=0;i<n;i++)b.writeInt16LE(Math.round(Math.sin(i/rate*2*Math.PI*440)*600),44+i*2);
fs.writeFileSync(path.join(out,'release-tone.wav'),b);console.log('Created local 0.25s low-volume test WAV');
