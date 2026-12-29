import { createCanvas, loadImage } from '@napi-rs/canvas';
import {readdirSync} from 'node:fs';
export async function inspect(file) {
  const im=await loadImage(file);
  const {width:W,height:H}=im;
  const ctx=createCanvas(W,H).getContext('2d');
  ctx.drawImage(im,0,0);
  const pixels=ctx.getImageData(0,0,W,H).data;
  // Find the solid silhouettes of each drawing, without changing any pixels.
  const seen=new Uint8Array(W*H), queue=new Int32Array(W*H);
  const shapes=[];
  for(let j=0; j<W*H; j++) {
    if(seen[j] || pixels[j*4+3]<110)continue;
    let head=0,tail=1,xmin=W,xmax=0,ymin=H,ymax=0;
    queue[0]=j; seen[j]=1;
    while(head<tail) {
      const n=queue[head++],x=n%W,y=(n/W)|0;
      xmin=Math.min(x,xmin);ymin=Math.min(y,ymin);
      xmax=Math.max(x,xmax);ymax=Math.max(y,ymax);
      for(const d of [1,-1,W,-W]){
        if(!seen[n+d]&&pixels[(n+d)*4+3]>=110) {seen[n+d]=1;queue[tail++]=n+d;}
      }
    }
    if(tail<660)continue;
    const feet=[[W,0],[W,0],[W,0]];
    for(let k=0; k<tail;k++){
      const n=queue[k],x=n%W,y=(n/W)|0;
      for(let d=0;d<3;d++)if(y>=ymax-22-12*d){
        feet[d][0]=Math.min(feet[d][0],x);feet[d][1]=Math.max(feet[d][1],x);
      }
    }
    shapes.push({box:[xmin,ymin,xmax+1,ymax+1],pixels:tail,anchor:feet[1].reduce((a,b)=>a+b)/2,feet:feet[1]});
  }
  console.log(file,W,H);
  console.log(shapes.sort((a,b)=> (Math.abs(a.box[1]-b.box[1])>260)?a.box[1]-b.box[1]:a.box[0]-b.box[0]).map(o=>o.box));
}
for (const p of (process.argv.length>2 ? process.argv.slice(2) : readdirSync('public/cels'))) if(p.endsWith('png')) await inspect('public/cels/'+p);
