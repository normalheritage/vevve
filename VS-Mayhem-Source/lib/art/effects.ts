import { Ink, K, TAU, GOLD, BONE, clamp, cycle, mix, out } from './ink';

export const W=1280, H=720;
export const rand = (n:number) => cycle(Math.sin(n*49.598+16.16)*37719.289);
export type Backdrops={night:CanvasImageSource|null; blaze:CanvasImageSource|null};

export function matte(g: Ink, base='#100d22') {
  g.rect(-2000,-1300,4800,3200,base);
}

// The far plate and the rooftop move at different speeds during camera pushes.
export function plate(g: Ink, art:Backdrops, t:number, burn=false, pan=0, smoke=true) {
  const img=burn?art.blaze:art.night;
  const c=g.c;
  if (img) c.drawImage(img,-48+pan,-24,1376,768);
  else matte(g,burn?'#671428':'#282840');
  if(!burn) {
    g.at(pan,0,0,()=>{
      for(const [x,y] of [[274,259],[1052,258]]){
        g.glow(x,y,136,'#ffb059',.17+Math.cos(t*.002)*.022);
      }
      for (const [x,y] of [[521,177],[877,199],[260,219],[455,211]]) {
        const p=clamp(Math.sin(t*.0027+x*.19)*2);
        if (p>0) g.alpha(.36+.6*p,()=>{g.glow(x,y,9,'#ff3033');g.e(x,y,1.7,1.7,'#ff8577')});
      }
    });
  } else {
    g.glow(1000,407,252,'#ff410c',.14+.08*Math.sin(t*.005));
    g.glow(531,288,352,'#ff3617',.21);
    if(smoke) {
      for(let i=0;i<10;i++){
        const phase=cycle(t*.00023+rand(i));
        const x=(i<6?977:257)+(phase-.3)*170+rand(i*9)*78;
        const y=494-phase*260;
        g.alpha(.19*Math.sin(phase*Math.PI),()=>g.e(x,y,32+phase*48,46+phase*67,'#321021',0,K,-36));
      }
    }
  }
}

export function lead(g:Ink, t:number, shake=0) {
  const sway=Math.sin(t*.0012)*9+Math.cos(t*.009)*shake;
  const wire=`M-30 -52Q176 127 451 -92M472 -90Q${468+sway*.53} -14 ${472+sway} 63`;
  g.s(wire,7,K);
  g.s(wire,1.4,'#373045');
  g.at(472+sway,57,sway*.4,()=>{
    g.p('M-5 0H5L7 24L4 30L-7 28Z','#3c3445',4);
    g.rect(-3,9,2,13,'#a98579');
    g.s('M-4 5L6 6',3);
  });
}

export function shadow(g:Ink,x:number,y:number,r:number,h:number) {
  g.e(x+7,y+1,r,h,'#08061385');
  g.e(x-4,y,r*.74,h*.67,'#08050ea6');
}

export function streaks(g: Ink, seed:number,x:number,y:number,power=1, color='#ffdd99') {
  if(power<=0)return;
  const c=g.c;
  g.alpha(power,()=>{
    c.fillStyle=color;
    c.beginPath();
    for(let i=0;i<66;i++) {
      const a=TAU*(i+rand(i+seed)*.88)/66;
      const min=185+rand(i*2+seed)*490;
      const w=.002+rand(i*3)*.009;
      c.moveTo(x+Math.cos(a)*min,y+Math.sin(a)*min*.61);
      c.lineTo(x+Math.cos(a-w)*1750,y+Math.sin(a-w)*1170);
      c.lineTo(x+Math.cos(a+w)*1750,y+Math.sin(a+w)*1170);
    }
    c.fill();
  });
}

/** Black and amber screen-printed marks on a held frame. */
export function star(g:Ink,x:number,y:number,k:number,color=BONE) {
  g.at(x,y,-12,()=>g.p('M-56 -3L-9 -6L-2 -47L5 -9L20 -17L13 -5L74 -1L7 5L2 46L-6 8L-20 16L-15 4Z',color),k);
}

export function embers(g:Ink,t:number,count=75,warm=true) {
  const c=g.c;
  c.save();
  for(let i=0;i<count;i++) {
    const seed=rand(i+4);
    const phase=cycle(t*(.000075+seed*.00019)+rand(i+13));
    const x=rand(i*9+2)*1540-130+Math.sin(i+t*.0013)*29-88*phase;
    const y=735-780*phase;
    const d=seed**3*3+.75;
    c.fillStyle=warm?(i%5===0?'#fffebb':i%3===0?'#fa402b':'#ff9022'):'#ffe5bf';
    c.globalAlpha=(warm?.84:.46)*Math.sin(phase*Math.PI);
    c.beginPath();
    c.moveTo(x,y);
    c.lineTo(x+d,y+1);
    c.lineTo(x+d+3,y+1+d*(warm?3:1));
    c.lineTo(x+1,y+d*1.5);
    c.fill();
  }
  c.restore();
}

function chip(g:Ink,k:number) {
  g.p('M-21 -5L-3 -20L17 -12L23 6L7 21L-15 16Z','#302233',4);
  g.p('M-20 -5L-4 -18L18 -10L6 2L-12 5Z',k%2?'#a76256':'#725166');
  g.p('M-15 9L2 4L5 18L-10 14Z','#462f43');
  g.p('M-19 -6L-4 -18L14 -11L-2 -14Z','#f58957');
}

/** Deterministic ballistic scatter. Coordinates stay identical on pause or replay. */
export function rubble(g:Ink,x:number,y:number,age:number,n=45,force=1) {
  if (age<0 || age>1700)return;
  for(let i=0;i<n;i++) {
    const f=age*.001-rand(i+4)*.09;
    if(f<0)continue;
    const speed=200+rand(i+9)*850;
    const vx=(rand(i+71)-.48)*1610;
    const chipX=x+force*(vx*f+(rand(i+49)-.52)*140);
    const chipY=y-force*speed*f+1080*f*f;
    const k=(.07+rand(i+10)**3)*force;
    if(chipY>840 || chipX<-180 || chipX>1480)continue;
    g.at(chipX,chipY,i*180+f*(660-i*23),()=>chip(g,i),k*(.68+.39*Math.sin(f*7+i)),k);
  }
}

export function dust(g:Ink,x:number,y:number,age:number,scale=1) {
  if(age<0||age>1150)return;
  const f=age/1150;
  g.alpha(.9*(1-f)**2,()=>{
    for(let i=0;i<14;i++) {
      const r=(20+39*rand(i))*scale*(.3+out(f)*1.3);
      const cx=x+(rand(i*3)-.5)*(110+out(f)*580)*scale;
      const cy=y-(rand(i+9)*85+12)*out(f)*scale;
      g.glow(cx,cy,r*1.9,'#da6a2c',.57);
    }
  });
}

/** Layer atmosphere from behind the characters. */
export function edgeShade(g:Ink,power=.48,color='#050410') {
  const c=g.c;
  c.save();
  c.translate(640,323);
  c.scale(1.31,.86);
  const v=c.createRadialGradient(0,0,195,0,0,631);
  v.addColorStop(0,color+'00');
  v.addColorStop(1,color);
  c.globalAlpha*=clamp(power);
  c.fillStyle=v;
  c.fillRect(-800,-550,1600,1100);
  c.restore();
}

export function rip(g:Ink,x:number,top:number,ang:number,length:number,color:string,seed=1) {
  g.at(x,top,ang,()=>{
    const c=g.c;
    c.beginPath();
    c.moveTo(-6,0);
    for(let i=1;i<=44;i++) {
      const y=i*length/44;
      c.lineTo(rand(i+seed)*8,y);
    }
    c.lineTo(-16,length);
    for(let i=44;i>=0;i--)c.lineTo(-8-rand(i*2+seed)*17,i*length/44);
    c.closePath();
    c.fillStyle=color;c.fill();
  });
}

export function flare(g:Ink,x:number,y:number,t:number) {
  g.glow(x,y,107,'#ff9218',.62*Math.sin(clamp(t)*Math.PI));
  if(t>0 && t<1)star(g,x,y,1.03*Math.sin(t*Math.PI),GOLD);
}

/** Debris falling past the lens after the slab gives way. */
export function collapse(g:Ink,t:number) {
  for(let i=0;i<22;i++){
    const f=t-rand(i+4)*.12;
    if(f<0)continue;
    const dx=rand(i+63)*1590-150;
    const z=.56+rand(i+5)*1.91;
    const dy=H+160-(1320*z-740*f)*f;
    g.at(dx+(dx-640)*f*.13,dy,f*mix(-142,131,rand(i+2)),()=>{
      g.p('M-85 0L-101 -34L-43 -26L-15 -53L7 -39L91 -46L80 -4L87 3L42 37L-55 28Z','#26182b',6);
      g.p('M-99 -31L-43 -24L-17 -50L6 -37L85 -41L42 -11L-22 -4L-69 -20Z','#7b4549');
      g.p('M46 -7L80 -30L74 0L42 26L17 12Z','#4b2839');
      g.p('M-44 -23L-15 -52L-29 -24L9 -9L-27 -14L-63 -5Z',K);
      g.s('M-97 -31L-63 -26M-15 -50L6 -37L84 -42',3,'#ff8956');
    },z);
  }
}
