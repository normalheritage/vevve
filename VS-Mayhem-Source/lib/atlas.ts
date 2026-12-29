/** The native and browser exporters share the exact same Sparrow coordinates.
 * Several exposures can refer to one drawing without duplicating its pixels. */
import {cel, humanClips, giantClips, type CastImages, type Exposures} from './cels';
import {shotRect,shots} from './sequence';
type Ctx=CanvasRenderingContext2D;
export const xml=(base:string,items:string[])=>'<?xml version="1.0" encoding="utf-8"?>\n<TextureAtlas imagePath="'+base+'.png">\n  '+items.join('\n  ')+'\n</TextureAtlas>\n';
export const region=(name:string,x:number,y:number,w:number,h:number)=>'<SubTexture name="'+name+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'"/>';
function makeLayout(clips:Exposures,columns:number,w:number,h:number){
  const names=[...new Set(Object.values(clips).flat())];
  const coords=(n:number)=>[(n%columns)*w,Math.floor(n/columns)*h];
  const frames=Object.entries(clips).flatMap(([name,exposures])=>
    exposures.map((pose,n)=>{
      const [x,y]=coords(names.indexOf(pose));
      return region(name+'_'+String(n).padStart(4,'0'),x,y,w,h);
    }));
  const paint=(ctx:Ctx,images:CastImages)=>{
    names.forEach((pose,n)=>{
      const [x,y]=coords(n);
      cel(ctx,images,pose,x+w/2,y+h-9);
    });
  };
  return {w:columns*w,h:Math.ceil(names.length/columns)*h,clips:Object.keys(clips),names,frames,paint};
}
export const layouts={
  mayhem:makeLayout(humanClips,4,456,528),
  'mayhem-giant':makeLayout(giantClips,3,728,540),
  tumble:{
    w:1536,h:1024,clips:['tumble','cracked'],names:['0','1','2','3','4','5'],
    frames:[...[3,3,4,4,2,2,1,1,0,0,5,5,5].map((n,i)=>
      region('tumble_'+String(i).padStart(4,'0'),(n%3)*512,Math.floor(n/3)*512,512,512)),
      region('cracked_0000',1024,512,512,512)],
    paint:(ctx:Ctx,images:CastImages)=>ctx.drawImage(images.tumble!,0,0)
  },
  shots:{
    w:1672,h:1882,clips:shots.map(s=>s.name),names:shots.map(s=>s.name),
    frames:shots.map(s=>{
      const [x,y,w,h]=shotRect(s.panel);
      return region(s.name+'_0000',x,y+(s.file==='impact'?941:0),w,h);
    }),
    paint:(ctx:Ctx,images:CastImages)=>{
      ctx.drawImage(images.contact!,0,0);
      ctx.drawImage(images.impact!,0,941);
    }
  }
};
export function paintHeads(c:Ctx,img:CanvasImageSource,giant:boolean){
  for(let col=0;col<2;col++)c.drawImage(img,633*col,giant?616:0,621,giant?638:616,col*150,0,150,150);
}
