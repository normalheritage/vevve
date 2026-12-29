import fs from 'node:fs';
import {createCanvas,Path2D,GlobalFonts,loadImage} from '@napi-rs/canvas';
import {readArt} from '../lib/assets';
import {DEFAULT_SETTINGS} from '../lib/engine';
import {Ink,type Ctx} from '../lib/art/ink';
import {PerformanceRun} from '../lib/performance';
import {frame} from '../lib/art/stage';

export async function makeStudio(w=1280,h=720){
  Object.assign(globalThis,{Path2D});
  for(const [font,weight,family] of [['anton',400,'Anton'],['jetbrains-mono',500,'JetBrains Mono'],['barlow-condensed',700,'Barlow Condensed']]){
    GlobalFonts.registerFromPath('node_modules/@fontsource/'+font+'/files/'+font+'-latin-'+weight+'-normal.woff',String(family));
  }
  const art=await readArt(async source=>await loadImage('public'+source) as unknown as CanvasImageSource);
  const canvas=createCanvas(w,h);
  const c=canvas.getContext('2d') as unknown as Ctx;
  c.scale(w/1280,h/720);
  c.imageSmoothingQuality='high';
  const g=new Ink(c);
  let run=new PerformanceRun({difficulty:'hard',reel:'full'},DEFAULT_SETTINGS);
  function draw(t:number){
    if(t<run.t)run=new PerformanceRun({difficulty:'hard',reel:'full'},DEFAULT_SETTINGS);
    run.advance(t);
    frame(g,art,{},run.cues,DEFAULT_SETTINGS);
    return run;
  }
  return {g,c,canvas,art,draw};
}
export async function proof(times:number[],file:string,width=448,cols=2){
  const height=width*9/16;
  const {canvas,draw}=await makeStudio(width,height);
  const out=createCanvas(width*cols,Math.ceil(times.length/cols)*height);
  const o=out.getContext('2d');
  times.forEach((t,n)=>{
    draw(t);
    o.drawImage(canvas,width*(n%cols),Math.floor(n/cols)*height);
  });
  fs.mkdirSync('out',{recursive:true});
  fs.writeFileSync(file,out.toBuffer('image/png'));
}
if(process.argv[1]?.endsWith('render-kit.ts')){
  proof([405,1244,1953,2959,4520,7120,11020,25005,149501,150433,151063,153261,154294,155956,156441,163102,176859,183697,193246,202004,232241,232832,233738,235302],'out/test-stage.png',352,3).catch(console.error);
}
