import fs from 'node:fs';import {spawn} from 'node:child_process';
const run=(cmd,args)=>new Promise((resolve,reject)=>{const p=spawn(cmd,args,{stdio:'inherit'});p.on('error',reject);p.on('exit',code=>code===0?resolve():reject(Error(cmd+' exited '+code)));});
const readLog=()=>{const b=fs.readFileSync('out/render.log');return b[0]===255&&b[1]===254?b.toString('utf16le'):b.toString('utf8');};
console.log('Waiting for the full-resolution render.');
for(;;){const log=readLog();if(/\+\s+out[\\/]sophia-full-film\.mp4/.test(log))break;if(/Error:/.test(log))throw Error('Full render failed; inspect out/render.log');await new Promise(r=>setTimeout(r,5000));}
for(;;){const b=fs.readFileSync('out/wide-render.log');const log=b[0]===255&&b[1]===254?b.toString('utf16le'):b.toString('utf8');if(/\+\s+out[\\/]desk-wide\.mp4/.test(log))break;if(/Error:/.test(log))throw Error('Wide scene render failed');await new Promise(r=>setTimeout(r,5000));}
await run(process.execPath,['scripts/master.mjs']);
await run(process.execPath,['scripts/finish.mjs']);
await run(process.execPath,['scripts/aligned-subtitles.mjs']);
await run(process.execPath,['scripts/mux-captions.mjs']);
await run(process.execPath,['scripts/qa.mjs']);
await run('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File','scripts/package.ps1']);
fs.writeFileSync('out/COMPLETE.json',JSON.stringify({completedAt:new Date().toISOString(),full:'sophia-complete-product-film.mp4',pitch:'sophia-hackathon-pitch.mp4',source:'Sophia-film-project.zip'},null,2));console.log('DELIVERY COMPLETE');
