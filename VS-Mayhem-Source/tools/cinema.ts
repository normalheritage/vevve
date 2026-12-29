/** Render the same shots and cels as the playable edition, without a HUD.
 * Audio trims are excerpts from the supplied recording at their game cues. */
import fs from 'node:fs';
import {once} from 'node:events';
import {spawn,execFileSync} from 'node:child_process';
import {makeStudio} from './render-kit';
import {type as lettering} from '../lib/art/hud';
import {BONE,within,ease} from '../lib/art/ink';

const fps=24,w=1280,h=720;
const scenes=[
  {start:0,frames:220},
  {start:147.29,frames:326},
  {start:226.535,frames:214}
];
async function render(){
  const {g,canvas,draw,art}=await makeStudio(w,h);
  fs.mkdirSync('dist',{recursive:true});fs.mkdirSync('out',{recursive:true});
  // Assemble short audio regions before opening the video pipe so ffmpeg
  // cannot strand high-resolution video frames while seeking the input.
  const regions=scenes.map((part,i)=>{
    const length=(part.frames/fps);
    return '[0:a]atrim=start='+part.start+':duration='+length+',asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.008,afade=t=out:st='+(length-.018)+':d=0.018[a'+i+']';
  });
  const filter=regions.join(';')+';[a0][a1][a2]concat=n=3:v=0:a=1,apad=pad_dur=1.75[master]';
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i','public/audio/hypocritical.mp3','-filter_complex',filter,
    '-map','[master]','-c:a','pcm_s24le','out/reel.wav']);
  const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgba','-s',w+'x'+h,
    '-r',String(fps),'-i','pipe:0','-i','out/reel.wav','-map','0:v:0','-map','1:a:0','-threads','2',
    '-vf','scale=out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','fast','-crf','16','-g','48',
    '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-c:a','aac','-b:a','256k',
    '-movflags','+faststart','-metadata','title=VS. Mayhem — Hypocritical | Cutscenes','dist/Mayhem-Cutscenes.mp4'],{stdio:['pipe','ignore','inherit']});
  let count=0;
  const feed=async()=>{
    const buffer=Buffer.from(canvas.data());
    if(!encoder.stdin.write(buffer))await once(encoder.stdin,'drain');
    count++;
  };
  for(const part of scenes){
    console.log('Shot block',part.start,'to',part.start+part.frames/fps);
    for(let n=0;n<part.frames;n++){
      const t=part.start*1000+n*1000/fps;
      draw(t);
      if(t>235142)g.alpha(ease((t-235142)/302),()=>g.rect(0,0,w,h,'#090710'));
      await feed();
    }
  }
  for(let n=0;n<42;n++){
    g.rect(0,0,1280,720,'#090710');
    const alpha=Math.min(within(n,0,4),1-within(n,34,42));
    g.alpha(alpha,()=>{
      g.at(640,309,-4,()=>{
        g.c.drawImage(art.logo,0,162,1536,745,-376,-180,752,365);
      });
      lettering(g.c,'HYPOCRITICAL     /     METHODS OF MAYHEM',640,566,28,BONE,'center',0,'Barlow Condensed');
    });
    await feed();
  }
  encoder.stdin.end();
  const [code]=await once(encoder,'close');
  if(code)throw Error('Encoder stopped with code '+code);
  console.log('Finished',count,'frames');
}
render().catch(e=>{console.error(e);process.exitCode=1;});
