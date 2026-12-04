import fs from 'node:fs';
const scenes=JSON.parse(fs.readFileSync('src/full-story.json'));const times=JSON.parse(fs.readFileSync('audio-timing.json'));const fmt=x=>new Date(Math.round(x*1000)).toISOString().slice(11,23).replace('.',',');let at=0,cues=[];
for(const scene of scenes){const words=scene.text.split(/\s+/);for(let n=0;n<words.length;n+=9){const end=Math.min(n+9,words.length);cues.push(`${cues.length+1}\n${fmt(at+.5+n/words.length*times[scene.id])} --> ${fmt(at+.5+end/words.length*times[scene.id])}\n${words.slice(n,end).join(' ')}\n`);}at+=scene.duration;}
fs.writeFileSync('out/sophia-full.srt',cues.join('\n'));
