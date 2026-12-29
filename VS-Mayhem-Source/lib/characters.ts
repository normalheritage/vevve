/** Players can supply Sparrow or Adobe Animate atlases directly from a local install.
 * No network lookup. Sprite pixels are sampled from the original images at runtime. */
import { type Ctx, clamp, cycle, type Cue } from './art/ink';

export type Actor = {
  height:number;
  poses:string[];
  draw:(c:Ctx, pose:string, index:number, loop?:boolean)=>void;
};
export interface Cast { bf?:Actor; gf?:Actor; icon?:HTMLImageElement }
export type CastFiles = Record<string,Blob>;
type Region = {x:number;y:number;w:number;h:number;rotated?:boolean};
type Matrix = [number,number,number,number,number,number];
type Part = { region:Region; m:Matrix; alpha:number };
type Animation = Part[][];
const id:Matrix = [1,0,0,1,0,0];
const names = ['left','down','up','right'];
const norm=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const matrixProduct=([a,b,c,d,e,f]:Matrix,[p,q,r,s,t,u]:Matrix):Matrix=>
  [a*p+c*q,b*p+d*q,a*r+c*s,b*r+d*s,a*t+c*u+e,b*t+d*u+f];
function compile(img:HTMLImageElement,clips:Map<string,Animation>,bounds:number[]):Actor {
  const [x0,y0,x1,y1]=bounds;
  if(!clips.has('idle') || !Number.isFinite(x1-x0) || y1<=y0)throw new Error('No usable idle animation found. Check the selected character folder.');
  return {
    poses:Array.from(clips.keys()), height:y1-y0,
    draw(c,pose,index,loop=false) {
      const clip=clips.get(pose)||clips.get(pose.replace('miss',''))||clips.get('idle')!;
      const frame=clip[loop?Math.max(0,index)%clip.length:clamp(index,0,clip.length-1)];
      c.save();
      c.translate(-(x0+x1)*.5,-y1);
      for(const part of frame) {
        const {x,y,w,h,rotated}=part.region;
        c.save();c.transform(...part.m);
        if(rotated){c.translate(0,w);c.rotate(-Math.PI/2);}
        c.globalAlpha*=part.alpha;
        c.drawImage(img,x,y,w,h,0,0,w,h);
        c.restore();
      }
      c.restore();
    },
  };
}
function regionCheck(img:HTMLImageElement,r:Region) {
  if(![r.x,r.y,r.w,r.h].every(Number.isFinite)||r.w<1||r.h<1||r.x<0||r.y<0||
    r.x+r.w>img.naturalWidth+1||r.y+r.h>img.naturalHeight+1)throw new Error('Sprite coordinates do not fit this PNG. Select the matching animation file.');
}
function bfPose(s:string) {
  if(/shaking|scared/.test(s))return 'scared';
  if(/bfidledance|^idle|bfidle$/.test(s))return 'idle';
  if(/hey|cheer/.test(s))return 'hey';
  if(/dies|firstdeath/.test(s))return 'death';
  for(const lane of names)if(s.includes(lane))return lane+(s.includes('miss')?'miss':'');
  return '';
}
function gfPose(s:string) {
  if(/hairblow/.test(s))return 'wind';
  if(/hairlanding|hairfall/.test(s))return 'land';
  if(/cheer/.test(s))return 'cheer';
  if(/fear|scared/.test(s))return 'panic';
  if(/sad|cry/.test(s))return 'sad';
  if(/dancingbeat|idle|dance/.test(s))return 'idle';
  return '';
}

export function sparrow(img:HTMLImageElement, xml:string, kind:'bf'|'gf'):Actor {
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.querySelector('parsererror'))throw new Error('Invalid Sparrow XML.');
  const groups=new Map<string,{n:number;region:Region;dx:number;dy:number;w:number;h:number}[]>();
  for(const entry of Array.from(doc.querySelectorAll('SubTexture'))) {
    const name=entry.getAttribute('name')||'';
    const key=norm(name.replace(/\d+(?:\.png)?$/i,''));
    const pose=kind==='bf'?bfPose(key):gfPose(key);
    if(!pose) continue;
    const read=(k:string)=>Number(entry.getAttribute(k) || 0);
    const region={x:read('x'),y:read('y'),w:read('width'),h:read('height'),rotated:entry.getAttribute('rotated')==='true'};
    regionCheck(img,region);
    const group=groups.get(pose)||[];
    group.push({n:Number(name.match(/(\d+)(?:\.png)?$/i)?.[1]||0),region,dx:-read('frameX'),dy:-read('frameY'),
      w:read('frameWidth')||region.w,h:read('frameHeight')||region.h});
    groups.set(pose,group);
  }
  const idle=groups.get('idle')?.[0];
  if(!idle)throw new Error('The '+kind.toUpperCase()+' sheet has no matching idle cels.');
  if(kind==='bf'&&!names.every(n=>groups.has(n)))throw new Error('This is not a playable Boyfriend sheet. All four singing poses are needed.');
  // Registration offsets supplied with the original project, in unscaled
  // Sparrow pixels. Apply them relative to the same (-5, 0) idle pivot.
  const offsets:Record<string,number[]>={idle:[-5,0],up:[-29,27],down:[-10,-50],left:[12,-6],right:[-38,-7],
    upmiss:[-29,27],downmiss:[-11,-19],leftmiss:[12,24],rightmiss:[-30,21],hey:[7,4],death:[37,11],scared:[-4,0]};
  const clips=new Map<string,Animation>();
  for(const [pose,frames] of groups) {
    frames.sort((a,b)=>a.n-b.n);
    // Anchor all frames of one animation against a common untrimmed rectangle.
    // A change of pose can have a different original rectangle.
    const w=frames[0].w, h=frames[0].h;
    const off=kind==='bf'&&idle.h>200?offsets[pose]:undefined;
    const dx=off?offsets.idle[0]-off[0]:(idle.w-w)*.5;
    const dy=off?-off[1]:idle.h-h;
    const seq:Animation=frames.map(f=>[{region:f.region,m:[1,0,0,1,dx+f.dx,dy+f.dy],alpha:1}]);
    if(kind==='gf'&&pose==='idle'&&seq.length===31) seq.unshift(seq.pop()!);
    clips.set(pose,seq);
  }
  return compile(img,clips,[0,0,idle.w,idle.h]);
}

interface RawTransform {
  MX?:number[];Matrix?:number[];M3D?:number[]|Record<string,number>;Matrix3D?:number[]|Record<string,number>;
  C?:{AM?:number};color?:{alphaMultiplier?:number};
}
interface Instance extends RawTransform { SN?:string;SYMBOL_name?:string;N?:string;name?:string;FF?:number;firstFrame?:number;LP?:string;loop?:string }
interface ElementData {SI?:Instance;SYMBOL_Instance?:Instance;ASI?:Instance;ATLAS_SPRITE_instance?:Instance}
interface RawFrame {I?:number;index?:number;DU?:number;duration?:number;N?:string;name?:string;E?:ElementData[];elements?:ElementData[]}
interface Layer {FR?:RawFrame[];Frames?:RawFrame[]}
type Timeline={L?:Layer[];LAYERS?:Layer[]};
type Sym={SN?:string;SYMBOL_name?:string;TL?:Timeline;TIMELINE?:Timeline};
type AnimateData={AN?:Sym;ANIMATION?:Sym;SD?:{S?:Sym[]};SYMBOL_DICTIONARY?:{Symbols?:Sym[]}};
interface Sheet {ATLAS:{SPRITES:{SPRITE:Region&{name:string}}[]}}
function matrix(node:RawTransform):Matrix {
  const two=node.MX??node.Matrix;
  if(Array.isArray(two)&&two.length===6)return two as Matrix;
  const m=node.M3D??node.Matrix3D??two;
  if(!m)return id;
  return Array.isArray(m)?[m[0],m[1],m[4],m[5],m[12],m[13]]:[m.m00,m.m01,m.m10,m.m11,m.m30,m.m31];
}
const layers=(sym:Sym)=>{const tl=sym.TL||sym.TIMELINE;return tl?.L||tl?.LAYERS||[];};
const frames=(l:Layer)=>l.FR||l.Frames||[];
const start=(f:RawFrame)=>f.I??f.index??0;
const stop=(f:RawFrame)=>start(f)+(f.DU??f.duration??1);
const duration=(s:Sym)=>layers(s).reduce((n,l)=>frames(l).reduce((m,f)=>Math.max(m,stop(f)),n),1);

/** Resolve Animate symbols once at import time. Preserve instance transforms,
 * rotations, first frames, nested loop modes, layer order and frame labels. */
export function animateAtlas(img:HTMLImageElement, data:AnimateData, map:Sheet):Actor {
  const root=data.AN||data.ANIMATION;
  if(!root||!map.ATLAS?.SPRITES) throw new Error('Select gf/Animation.json and the matching spritemap1 JSON and PNG.');
  const symbols=new Map((data.SD?.S||data.SYMBOL_DICTIONARY?.Symbols||[]).map(s=>[s.SN??s.SYMBOL_name,s]));
  const tiles=new Map(map.ATLAS.SPRITES.map(({SPRITE:r})=>{regionCheck(img,r);return [r.name,r];}));
  const compose=(sym:Sym,index:number,m:Matrix,alpha:number,parts:Part[],depth:number)=>{
    if(depth>20||parts.length>320)throw new Error('The animation has an invalid symbol hierarchy.');
    const stack=layers(sym);
    for(let z=stack.length-1;z>=0;z--){
      const f=frames(stack[z]).find(f=>start(f)<=index && index<stop(f));
      if(!f)continue;
      for(const e of f.E||f.elements||[]) {
        const tile=e.ASI||e.ATLAS_SPRITE_instance;
        const inst=e.SI||e.SYMBOL_Instance;
        if(tile){
          const r=tiles.get(tile.N||tile.name||'');
          if(r)parts.push({region:r,m:matrixProduct(m,matrix(tile)),alpha});
        }else if(inst) {
          const item=symbols.get(inst.SN||inst.SYMBOL_name);
          if(!item)continue;
          const first=inst.FF??inst.firstFrame??0;
          const t=index-start(f)+first, mode=inst.LP||inst.loop||'LP', len=duration(item);
          const sub=/^(SF|singleframe)$/i.test(mode)?first:/^(PO|playonce|once)$/i.test(mode)?Math.min(t,len-1):t%len;
          compose(item,sub,matrixProduct(m,matrix(inst)),alpha*(inst.C?.AM??inst.color?.alphaMultiplier??1),parts,depth+1);
        }
      }
    }
  };
  const clips=new Map<string,Animation>();
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  const add=(key:string,s:Sym,from:number,to:number,append=false)=>{
    if(!key||(clips.has(key)&&!append))return;
    const result:Animation=[];
    for(let n=from;n<Math.min(from+160,to);n++) {
      const parts:Part[]=[];
      compose(s,n,id,1,parts,0);
      if(parts.length)result.push(parts);
      if(key==='idle')for(const {m:[a,b,c,d,x,y],region:r} of parts) {
        for(const w of [0,r.rotated?r.h:r.w])for(const h of [0,r.rotated?r.w:r.h]) {
          minX=Math.min(minX,a*w+c*h+x);maxX=Math.max(maxX,a*w+c*h+x);
          minY=Math.min(minY,b*w+d*h+y);maxY=Math.max(maxY,b*w+d*h+y);
        }
      }
    }
    if(result.length)clips.set(key,append?[...(clips.get(key)||[]),...result]:result);
  };
  const labels=layers(root).flatMap(l=>frames(l)).filter(f=>f.name||f.N).sort((a,b)=>start(a)-start(b));
  labels.forEach((f,i)=>{
    const from=start(f);
    const label=norm(f.N||f.name||'');
    const next=labels.slice(i+1).find(frame=>start(frame)>from);
    add(gfPose(label),root,from,next?start(next):duration(root),/dance(left|right)/.test(label));
  });
  if(!clips.has('idle'))add('idle',root,0,Math.min(30,duration(root)));
  for(const [name,s] of symbols)if(name)add(gfPose(norm(name)),s,0,duration(s));
  return compile(img,clips,[minX,minY,maxX,maxY]);
}
export function bfFrame(cue:Cue,action:'play'|'hey'|'scared'|'death',eventMs:number):[string,number,boolean] {
  if(action!=='play')return [action,Math.floor(eventMs*.024),action==='scared'];
  if(cue.dir!==-1 && cue.age<Math.max(cue.miss?480:355,(cue.length||0)+75)){
    return [names[cue.dir]+(cue.miss?'miss':''),Math.floor(cue.age*.024),false];
  }
  return ['idle',Math.floor(cycle(cue.beat)*13.55),false];
}
export function gfFrame(beat:number,pose:string,time:number):[string,number,boolean] {
  return pose==='idle'?['idle',Math.floor(cycle(beat/2)*30),true]:[pose,Math.floor(time*.024),pose==='panic'||pose==='wind'];
}
export function actor(c:Ctx,model:Actor|undefined,x:number,y:number,h:number,pose:[string,number,boolean]) {
  if(!model)return;
  c.save();c.translate(x,y);c.scale(h/model.height,h/model.height);model.draw(c,...pose);c.restore();
}

export function loadImage(src:string):Promise<HTMLImageElement> {
  return new Promise((resolve,reject)=>{
    const i=new Image();
    i.onload=()=>resolve(i);
    i.onerror=()=>reject(new Error('Unable to read '+(src.startsWith('blob:')?'the selected PNG':src.slice(0,65))));
    i.src=src;
  });
}
async function readImage(blob:Blob) {
  const url=URL.createObjectURL(blob);
  try {return await loadImage(url);}finally{URL.revokeObjectURL(url);}
}
const allowed=/^(boyfriend\.(png|xml)|gf_assets\.(png|xml)|animation\.json|spritemap1\.(png|json)|icon-bf\.png)$/;
function wanted(path:string) {
  const split=path.toLowerCase().replaceAll('\\','/').split('/');
  const basename=split.pop()||'';
  // The results screen has another gf/ atlas with the same three file names.
  // Always take the onstage one, independent of archive entry order.
  if (!allowed.test(basename)||split.includes('__macosx')||split.includes('resultscreen'))return '';
  if (/^(animation|spritemap1)/.test(basename)&&split.length&&split.at(-1)!=='gf')return '';
  return basename;
}
const limit=32*1024*1024;
function checkSize(bytes:number) {
  if(bytes>limit)throw new Error('Character file too large. Choose the PNG, XML and JSON files in the characters folder.');
}
export async function collectCast(files:File[]):Promise<CastFiles>{
  const out:CastFiles={};
  // Pick entries before reading any pixel data. A complete assets ZIP can
  // weigh over a gigabyte while the stage actors occupy only a few MiB.
  const matches=new Map<string,{priority:number;read:()=>Promise<Blob>}>();
  const select=(path:string,read:()=>Promise<Blob>)=>{
    const name=wanted(path);
    if(!name)return;
    const canonical=path.toLowerCase().replaceAll('\\','/');
    const priority=/(^|\/)shared\/images\/characters\//.test(canonical)?4:
      /(^|\/)characters\//.test(canonical)?3:/(^|\/)preload\/images\/icons\//.test(canonical)?2:1;
    if((matches.get(name)?.priority||0)<=priority)matches.set(name,{priority,read});
  };
  const close:(()=>Promise<void>)[]=[];
  try{
    for(const f of files){
      if(!f.webkitRelativePath&&f.name.toLowerCase().endsWith('.zip')){
        const {BlobReader,BlobWriter,ZipReader}=await import('@zip.js/zip.js/lib/zip-core.js');
        const archive=new ZipReader(new BlobReader(f),{useWebWorkers:false});
        close.push(()=>archive.close());
        for(const entry of await archive.getEntries()){
          if(entry.directory)continue;
          select(entry.filename,async()=>{
            checkSize(entry.uncompressedSize);
            return await entry.getData<Blob>(new BlobWriter(),{checkSignature:true});
          });
        }
      }else{
        select(f.webkitRelativePath||f.name,async()=>{
          checkSize(f.size);
          // Browser storage should never depend on a live file handle.
          return new Blob([await f.arrayBuffer()],{type:f.type});
        });
      }
    }
    for(const [name,match] of matches){
      const b=await match.read();
      checkSize(b.size);
      out[name]=b;
    }
  }finally{
    for(const done of close)await done();
  }
  if(!Object.keys(out).length)throw new Error('No character files found. Select the game’s characters folder or its PNG, XML and JSON files.');
  return out;
}
export async function castFrom(files:CastFiles):Promise<Cast> {
  const cast:Cast={};
  if(files['boyfriend.png']&&files['boyfriend.xml'])cast.bf=sparrow(await readImage(files['boyfriend.png']),await files['boyfriend.xml'].text(),'bf');
  if(files['gf_assets.png']&&files['gf_assets.xml'])cast.gf=sparrow(await readImage(files['gf_assets.png']),await files['gf_assets.xml'].text(),'gf');
  else if(files['animation.json']&&files['spritemap1.json']&&files['spritemap1.png']) {
    cast.gf=animateAtlas(await readImage(files['spritemap1.png']),JSON.parse(await files['animation.json'].text()),JSON.parse(await files['spritemap1.json'].text()));
  }
  if(files['icon-bf.png'])cast.icon=await readImage(files['icon-bf.png']);
  return cast;
}
// IndexedDB stores only the matching local blobs, including the XML/JSON.
// No object URLs or system paths survive a reload.
export function localCast(write?:CastFiles):Promise<CastFiles> {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('mayhem-cast-v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('sheets');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result, tx=db.transaction('sheets',write?'readwrite':'readonly');
      const store=tx.objectStore('sheets');
      const row=write?store.put(write,'original'):store.get('original');
      tx.oncomplete=()=>{db.close();resolve(write||row.result||{});};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
