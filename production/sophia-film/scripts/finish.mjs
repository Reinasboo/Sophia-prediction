import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';import probe from 'ffprobe-static';import ffmpegBin from 'ffmpeg-static';
const ffmpeg=ffmpegBin;
const full=JSON.parse(fs.readFileSync('src/full-story.json'));const pitch=JSON.parse(fs.readFileSync('src/pitch-story.json'));
const duration=file=>Number(JSON.parse(execFileSync(probe.path,['-v','quiet','-show_format','-of','json',file],{encoding:'utf8'})).format.duration);
const run=args=>execFileSync(ffmpeg,['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
const fmt=t=>new Date(Math.round(t*1000)).toISOString().slice(11,23).replace('.',',');
let base=0,at=0,subs=[],storyboard=[];fs.mkdirSync('out/pitch-parts',{recursive:true});
for(let i=0;i<pitch.length;i++){
 const s=pitch[i],original=full[i],audio='public/audio/'+s.audio+'.mp3';
 s.duration=Math.ceil(Math.max(s.duration,duration(audio)+1)*30)/30;
 const clip='out/pitch-parts/'+String(i).padStart(2,'0')+'.mp4';
 if(!fs.existsSync(clip))run(['-ss',String(base),'-i','out/sophia-complete-product-film.mp4','-i',audio,'-t',String(s.duration),'-filter_complex','[1:a]aformat=channel_layouts=stereo,adelay=350|350,apad[a]','-map','0:v','-map','[a]','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k',clip]);
 const words=s.text.split(/\s+/),voiceDuration=duration(audio);for(let w=0;w<words.length;w+=9){const end=Math.min(words.length,w+9);subs.push(`${subs.length+1}\n${fmt(at+.35+w/words.length*voiceDuration)} --> ${fmt(at+.35+end/words.length*voiceDuration)}\n${words.slice(w,end).join(' ')}\n`);}
 storyboard.push({scene:s.id,start:at,duration:s.duration,narration:s.text});at+=s.duration;base+=original.duration;
}
if(at>180)throw Error('Pitch exceeds three minutes: '+at);
fs.writeFileSync('out/sophia-pitch.srt',subs.join('\n'));fs.writeFileSync('out/pitch-timing.json',JSON.stringify(storyboard,null,2));
fs.writeFileSync('out/pitch-parts/list.txt',pitch.map((_,i)=>`file '${String(i).padStart(2,'0')}.mp4'`).join('\n'));
run(['-f','concat','-safe','0','-i','out/pitch-parts/list.txt','-i','public/audio/score.wav','-filter_complex',`[1:a]volume=0.22,afade=t=out:st=${at-4}:d=4[bed];[0:a][bed]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[a]`,'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart','out/sophia-hackathon-pitch.mp4']);
console.log('Finished pitch:',at,'seconds');
