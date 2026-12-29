import JSZip from 'jszip';
import {asset,type Art} from './assets';
import {layouts,xml,paintHeads} from './atlas';
import {portFiles} from './port';
import {DEFAULT_AUDIO_URL} from './engine';

function png(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void):Promise<Blob>{
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const ctx=c.getContext('2d');
  if(!ctx)throw new Error('Canvas unavailable');
  draw(ctx);
  return new Promise((resolve,reject)=>c.toBlob(blob=>{
    c.width=c.height=1;
    if(!blob)reject(new Error('Could not encode atlas.'));else resolve(blob);
  }));
}
export async function generateKadeModZip(art:Art){
  const zip=new JSZip();
  for(const [name,content] of Object.entries(portFiles()))zip.file(name,content);
  for(const key of Object.keys(layouts) as (keyof typeof layouts)[]){
    const atlas=layouts[key];
    const name='images/'+(key==='shots'||key==='tumble'?'mayhem/':'characters/')+key;
    zip.file(name+'.xml',xml(key,atlas.frames));
    zip.file(name+'.png',await png(atlas.w,atlas.h,c=>atlas.paint(c,art.cels)));
  }
  for(const giant of [false,true]){
    zip.file('images/icons/icon-mayhem'+(giant?'-giant':'')+'.png',await png(300,150,c=>paintHeads(c,art.heads,giant)));
  }
  zip.file('images/mayhem/midnight.png',await png(1376,768,c=>c.drawImage(art.night!,0,0)));
  zip.file('images/mayhem/inferno.png',await png(1376,768,c=>c.drawImage(art.blaze!,0,0)));
  zip.file('images/mayhem/crown.png',await png(180,180,c=>c.drawImage(art.crown,0,1,180,178)));
  zip.file('images/mayhem/breach.png',await png(2172,724,c=>c.drawImage(art.breach,0,0)));
  const res=await fetch(asset(DEFAULT_AUDIO_URL));
  if(!res.ok)throw Error('Song data unavailable.');
  zip.file('songs/hypocritical/Inst.mp3',await res.arrayBuffer());
  return zip.generateAsync({type:'blob'});
}
