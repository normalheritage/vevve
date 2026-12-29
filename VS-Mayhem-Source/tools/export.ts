/** Package the supplied song and new artwork as a V-Slice mod and Sparrow kit.
 * No files are fetched from the base game. bf and gf resolve in the host. */
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createCanvas, loadImage, GlobalFonts, type Image} from '@napi-rs/canvas';
import JSZip from 'jszip';
import {CEL_FILES, type CastImages} from '../lib/cels';
import {layouts,paintHeads,region,xml} from '../lib/atlas';
import {shots,timing} from '../lib/sequence';
import {buildHypocriticalChart} from '../lib/charts';
import {portFiles} from '../lib/port';
import {type Difficulty, DIFFICULTY_CONFIGS, SONG_BPM} from '../lib/engine';

const mod='dist/native/VS-Mayhem';
const kit='dist/kit';
const asset=(name:string)=>'public/images/'+name;
function save(file:string,data:string|Buffer) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,data);
}
const copy=(src:string,dst:string)=>save(dst,fs.readFileSync(src));
function json(file:string,data:unknown,pretty=true) {
  save(mod+'/'+file+'.json', JSON.stringify(data,null,pretty?2:undefined)+'\n');
}
const anim=(name:string)=>({name,prefix:name+'_',frameRate:24,looped:false,offsets:[0,0]});
function atlas(images:CastImages,base:keyof typeof layouts) {
  const layout=layouts[base],canvas=createCanvas(layout.w,layout.h);
  layout.paint(canvas.getContext('2d') as unknown as CanvasRenderingContext2D,images);
  const dir=mod+'/images/'+(base==='shots'||base==='tumble'?'mayhem/':'characters/')+base;
  save(dir+'.png',canvas.toBuffer('image/png'));
  save(dir+'.xml',xml(base,layout.frames));
  console.log(base,layout.names.length,'different drawings,',layout.frames.length,'exposures');
  return layout.clips.map(anim);
}
async function archive(dir:string,output:string,prefix:string){
  const z=new JSZip();
  const walk=(src:string,name:string)=>{
    for(const file of fs.readdirSync(src,{withFileTypes:true})){
      if(file.isDirectory())walk(src+'/'+file.name,name+file.name+'/');
      else z.file(name+file.name,fs.readFileSync(src+'/'+file.name));
    }
  };
  walk(dir,prefix);
  save(output,await z.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:5}}));
}
function stageImage(img:Image,name:string) {
  const c=createCanvas(img.width,img.height);
  c.getContext('2d').drawImage(img,0,0);
  save(mod+'/images/mayhem/'+name+'.png',c.toBuffer('image/png'));
}
/** Story Mode reserves 400 px for the band above the scrolling level titles.
 * Flixel adds a quarter of screen width to each consecutive prop's X offset. */
async function storyStage(night:Image,fire:Image){
  const poster=createCanvas(1280,400), c=poster.getContext('2d');
  c.drawImage(night,0,93,1280,400,0,0,1280,400);
  c.save();
  c.beginPath();
  c.moveTo(743,0);c.lineTo(593,193);c.lineTo(646,169);c.lineTo(477,400);
  c.lineTo(1280,400);c.lineTo(1280,0);c.clip();
  c.drawImage(fire,96,90,1280,400,0,0,1280,400);c.restore();
  const shade=c.createLinearGradient(0,0,1280,0);
  shade.addColorStop(0,'#06041955');shade.addColorStop(.43,'#09040edc');
  shade.addColorStop(.58,'#120313bd');shade.addColorStop(1,'#11050a30');
  c.fillStyle=shade;c.fillRect(0,0,1280,400);
  for(const [x,y,w] of [[199,374,132],[1069,371,186]]){
    c.fillStyle='#05020cba';c.beginPath();c.ellipse(x,y,w,14,0,0,2*Math.PI);c.fill();
  }
  const logo=await loadImage('public/cels/logo.png');
  c.save();c.translate(621,196);c.rotate(-.06);
  c.drawImage(logo,0,162,1536,745,-308,-150,616,299);
  c.restore();
  save(mod+'/images/mayhem/story.png',poster.toBuffer('image/png'));
  const actor=(file:string,scale:number,offsets:number[],flipX:boolean,confirm:string)=>({
    assetPath:'characters/'+file,scale,offsets,flipX,flipY:false,alpha:1,isPixel:false,
    animations:[anim('idle'),{...anim(confirm),name:'confirm'}],startingAnimation:'idle',danceEvery:1
  });
  return [actor('mayhem',.692,[-29,-10],false,'flourish'),actor('mayhem-giant',.685,[385,-18],true,'singUP')];
}
async function generate() {
  fs.mkdirSync(mod,{recursive:true});
  const images=Object.fromEntries(await Promise.all(CEL_FILES.map(async file=>[file,await loadImage('public/cels/'+file+'.png')]))) as Record<string,Image>;
  const cels=images as unknown as CastImages;
  const human=atlas(cels,'mayhem');
  const giant=atlas(cels,'mayhem-giant');
  atlas(cels,'shots');
  atlas(cels,'tumble');
  const night=await loadImage(asset('rooftop_phase1.jpg'));
  const blaze=await loadImage(asset('rooftop_phase2.jpg'));
  stageImage(night,'midnight');
  stageImage(blaze,'inferno');
  copy('public/cels/breach.png',mod+'/images/mayhem/breach.png');
  const heads=await loadImage('public/cels/icons.png');
  for(let row=0;row<2;row++){
    const strip=createCanvas(300,150);
    paintHeads(strip.getContext('2d') as unknown as CanvasRenderingContext2D,heads as unknown as CanvasImageSource,row===1);
    save(mod+'/images/icons/icon-'+(row?'mayhem-giant':'mayhem')+'.png',strip.toBuffer('image/png'));
  }
  const crown=await loadImage(asset('crown_emblem.png'));
  const icon=createCanvas(180,180);
  icon.getContext('2d').drawImage(crown,0,1,180,178);
  save(mod+'/_polymod_icon.png',icon.toBuffer('image/png'));
  save(mod+'/images/mayhem/crown.png',icon.toBuffer('image/png'));
  save(mod+'/images/mayhem/crown.xml',xml('crown',[region('hazard_0000',0,0,180,180)]));
  GlobalFonts.registerFromPath('node_modules/@fontsource/anton/files/anton-latin-400-normal.woff','Anton');
  const banner=createCanvas(646,132);
  const b=banner.getContext('2d');
  b.drawImage(crown,4,7,122,121);
  b.font='98px Anton, sans-serif';b.textBaseline='middle';
  b.lineJoin='round';b.strokeStyle='#150915';b.lineWidth=15;
  b.strokeText('VS. MAYHEM',126,72,502);
  b.fillStyle='#f23240';b.fillText('VS. MAYHEM',126,72,502);
  b.fillStyle='#fff0c8';b.fillText('VS. MAYHEM',124,66,502);
  save(mod+'/images/mayhem/title.png',banner.toBuffer('image/png'));
  json('_polymod_meta',{
    title:'VS. Mayhem — Hypocritical',description:'One song. Two forms. Stay off the gold crowns.',
    contributors:[{name:'VS. Mayhem'},{name:'Methods of Mayhem',role:'Original recording'}],api_version:'0.8.0',mod_version:'1.0.0',
    license:'Personal use. The original recording and base game remain the property of their respective rights holders.'
  });
  json('data/levels/mayhem',{
    version:'1.0.2',name:'VS. MAYHEM',titleAsset:'mayhem/title',props:await storyStage(night,blaze),visible:true,
    songs:['hypocritical'],background:'mayhem/story',capsule:{name:'Mayhem',offsets:[0,0]}
  });
  json('data/characters/mayhem',{
    version:'1.0.2',name:'Mayhem',renderType:'sparrow',assetPath:'characters/mayhem',
    scale:1,offsets:[0,0],cameraOffsets:[360,0],healthIcon:{id:'mayhem',scale:1,offsets:[0,0],flipX:false,isPixel:false},
    singTime:2.4,danceEvery:1,flipX:false,isPixel:false,startingAnimation:'idle',animations:human
  });
  const prop=(name:string,assetPath:string,position:number[],zIndex:number,scale:number|number[]=1,alpha=1)=>({
    name,assetPath,position,zIndex,scale,alpha,scroll:[1,1],danceEvery:0,animations:[] as ReturnType<typeof anim>[]
  });
  json('data/stages/mayhem-rooftop',{
    version:'1.0.2',name:'Mayhem / Rooftop',cameraZoom:1,directory:'shared',
    props:[
      prop('midnight','mayhem/midnight',[-48,-24],-10),
      prop('inferno','mayhem/inferno',[-48,-24],-9,1,0),
      prop('breach','mayhem/breach',[-36,447],-4,.35,0),
      {...prop('beast','characters/mayhem-giant',[-75,6],-2,1.15,0),animType:'sparrow',startingAnimation:'idle',animations:giant},
      {...prop('insert','mayhem/shots',[-47,-23],20,1.66,0),animType:'sparrow',startingAnimation:'mic',animations:shots.map(s=>anim(s.name))},
      prop('blackout','#07050D',[-360,-240],21,[2000,1200],0),
      {...prop('fallingGold','mayhem/tumble',[609,-310],22,.55,0),animType:'sparrow',startingAnimation:'cracked',animations:layouts.tumble.clips.map(anim)}
    ],
    characters:{
      dad:{position:[277,628],scale:1.05,zIndex:4,cameraOffsets:[0,0]},
      bf:{position:[1015,631],scale:.72,zIndex:5,cameraOffsets:[-340,-100]},
      gf:{position:[640,588],scale:.58,zIndex:3,cameraOffsets:[0,0]}
    }
  });
  const hazard={prefix:'hazard_',offsets:[0,0],looped:false,frameRate:24};
  json('data/notestyles/mayhem-crown',{
    version:'1.1.0',name:'Mayhem / Crown',author:'VS. Mayhem',fallback:'funkin',assets:{
      note:{assetPath:'mayhem/crown',scale:.64,isPixel:false,animated:false,offsets:[0,0],
        data:{left:hazard,down:hazard,up:hazard,right:hazard}}
    }
  });
  const names={easy:'normal',normal:'hard',hard:'fuck you'} as const;
  const tracks=Object.keys(names) as Array<keyof typeof names>;
  const songPath='data/songs/hypocritical/hypocritical';
  json(songPath+'-metadata',{
    version:'2.2.4',songName:'Hypocritical',artist:'Methods of Mayhem',charter:'VS. Mayhem',divisions:96,looped:false,
    offsets:{instrumental:0,altInstrumentals:{},vocals:{}},
    playData:{songVariations:[],difficulties:tracks,ratings:{easy:6,normal:12,hard:17},album:null,
      characters:{player:'bf',opponent:'mayhem',girlfriend:'gf',instrumental:'',altInstrumentals:[],opponentVocals:[],playerVocals:[]},
      stage:'mayhem-rooftop',noteStyle:'funkin',previewStart:0.04,previewEnd:0.16},
    generatedBy:'VS. Mayhem',timeFormat:'ms',timeChanges:[{t:0,bpm:SONG_BPM,n:4,d:4,bt:[4,4,4,4]}]
  });
  const rows=(d:Difficulty)=>buildHypocriticalChart(d).map(n=>({
    t:n.timeMs,d:n.lane+(n.mustHit?0:4),l:n.sustainMs,...(n.kind==='crown'?{k:'mayhem-crown'}:{})
  }));
  const notes=Object.fromEntries(tracks.map(d=>[d,rows(names[d])]));
  json(songPath+'-chart',{
    version:'2.0.0',scrollSpeed:Object.fromEntries(tracks.map(d=>[d,DIFFICULTY_CONFIGS[names[d]].scrollSpeed])),
    events:[{t:0,e:'FocusCamera',v:{char:-1,x:640,y:360,duration:0,ease:'CLASSIC'}}],
    notes,generatedBy:'VS. Mayhem'
  },false);
  const warnings=Object.fromEntries(tracks.map(d=>[d,notes[d].filter(n=>n.k).map(n=>n.t)]));
  fs.cpSync('native',mod,{recursive:true});
  const script=mod+'/scripts/stages/MayhemRooftop.hxc';
  const hx=fs.readFileSync(script,'utf8').replace(/__CROWNS_(\w+)__/g,(_,key)=>JSON.stringify(warnings[key]))
    .replace(/__AT_(\w+)__/g,(_,key)=>String(timing[key as keyof typeof timing]));
  if(hx.includes('__AT_')||hx.includes('undefined'))throw Error('Bad cue in HScript');
  save(script,hx);
  const ogg=mod+'/songs/hypocritical/Inst.ogg';
  const mp3='public/audio/hypocritical.mp3';
  fs.mkdirSync(path.dirname(ogg),{recursive:true});
  if(!fs.existsSync(ogg)||fs.statSync(ogg).mtimeMs<fs.statSync(mp3).mtimeMs){
    execFileSync('ffmpeg',['-nostdin','-loglevel','error','-y','-i',mp3,'-map','0:a:0','-c:a','libvorbis','-q:a','9',ogg]);
  }
  for (const [file,contents] of Object.entries(portFiles()))save(kit+'/'+file,contents);
  for (const name of ['mayhem','mayhem-giant'])for(const ext of ['.png','.xml'])
    copy(mod+'/images/characters/'+name+ext,kit+'/images/characters/'+name+ext);
  for(const name of ['tumble.png','tumble.xml','shots.xml','shots.png','midnight.png','inferno.png','crown.png','breach.png'])
    copy(mod+'/images/mayhem/'+name,kit+'/images/mayhem/'+name);
  for(const name of ['mayhem','mayhem-giant'])copy(mod+'/images/icons/icon-'+name+'.png',kit+'/images/icons/icon-'+name+'.png');
  await archive(mod,'dist/VS-Mayhem.zip','VS-Mayhem/');
  await archive(kit,'dist/Mayhem-Sparrow.zip','Mayhem-Sparrow/');
}
generate().catch(e=>{console.error(e);process.exitCode=1;});
