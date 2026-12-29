import {Ink,type Ctx,clamp,within,cycle,bounce,BONE,K,GOLD} from './ink';
import {type Art} from '../assets';
import {type Cast} from '../characters';
import {type PerformanceRun,beatAt} from '../performance';
import {formatKeyCode,formatSongTime,SONG_DURATION_MS,TRANSFORMATION_END_MS} from '../engine';
import {star} from './effects';
import {hudOpacity} from './stage';

const colors=['#f492fa','#59e8ff','#43f484','#ff5469'];
const deep=['#ac47c9','#2487da','#13a472','#cf214d'];
const angles=[-90,180,0,90];
const arrow='M0 -33L32 -3L18 11L12 5L13 30L-13 30L-12 5L-19 11L-32 -3Z';
const center=(i:number,player:boolean)=>player?951+i*88:62+i*66;
export function type(c:Ctx,text:string,x:number,y:number,px:number,col=BONE,align:CanvasTextAlign='left',weight=5,face='Anton'){
  c.save();
  c.font=(face==='Barlow Condensed'?'700 ':face==='JetBrains Mono'?'500 ':'400 ')+px+'px "'+face+'", Impact, sans-serif';
  c.lineWidth=weight;c.strokeStyle='#090713';c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';
  if(weight)c.strokeText(text,x,y);
  c.fillText(text,x,y);
  c.restore();
}
function note(g:Ink,x:number,y:number,lane:number,k:number,mode:'slot'|'hit'|'note'|'held'){
  const slot=mode==='slot',hit=mode==='hit';
  const fill=slot?'#78809e':hit?'#fffaf1':mode==='held'?deep[lane]:colors[lane];
  g.at(x,y,angles[lane],()=>{
    g.p(arrow,fill,9,'#080512');
    g.p(arrow,'',3,slot?'#34344d':deep[lane]);
    if(slot){
      g.p('M-25 -2L0 -25L23 -3L6 -13L0 -17L-15 -1Z','#cbd7dc');
      g.p('M-7 2L7 11V25H-7Z','#525972');
    }else{
      g.p('M-27 -3L0 -28L25 -4L13 -11L0 -20L-22 1Z','#fffbedbc');
      g.p('M-10 17L10 6V26H-10Z',deep[lane]+'a6');
      g.p('M15 -2L28 -4L18 7L13 3Z',deep[lane]+'94');
    }
  },k);
}
function burst(g:Ink,x:number,y:number,i:number,age:number){
  if(age<0||age>235)return;
  const f=age/235;
  g.alpha(1-f,()=>{
    for(let n=0;n<8;n++){
      const a=n*Math.PI*.25+.32+i;
      const r=34+f*(n%2?18:32);
      const u=x+Math.cos(a)*r,v=y+Math.sin(a)*r;
      g.at(u,v,a*180/Math.PI,()=>g.p('M-7 -3L15 0L-7 4L-2 0Z',n%2?colors[i]:BONE,1.3),1-.38*f);
    }
  });
}
function rail(g:Ink,down:boolean) {
  const c=g.c;
  const side=c.createLinearGradient(874,0,1280,0);
  side.addColorStop(0,'#07031200');side.addColorStop(.19,'#10091b61');side.addColorStop(.86,'#0b05145e');side.addColorStop(1,'#06050d90');
  c.fillStyle=side;c.fillRect(874,0,406,720);
  const grad=c.createLinearGradient(0,down?720:0,0,down?98:622);
  grad.addColorStop(0,'#eee9ff20');grad.addColorStop(.52,'#eee9ff07');grad.addColorStop(1,'#eee9ff00');
  c.fillStyle=grad;
  for(let i=0;i<5;i++)c.fillRect(907+i*88,0,1.7,720);
}
function tail(g:Ink,x:number,a:number,b:number,w:number,lane:number){
  const y=Math.min(a,b),h=Math.abs(b-a);
  if(h<4)return;
  const c=g.c;c.save();c.lineCap='round';
  c.beginPath();c.moveTo(x,y);c.lineTo(x,y+h);
  c.lineWidth=w+8;c.strokeStyle='#0d081a';c.stroke();
  c.lineWidth=w;c.strokeStyle=deep[lane];c.stroke();
  c.lineWidth=w*.59;c.strokeStyle=colors[lane];c.stroke();
  c.restore();
}
function highway(g:Ink,run:PerformanceRun,art:Art) {
  const st=run.settings, t=run.t,down=st.downscroll,sign=down?-1:1;
  const base=down?641:79,px=run.config.scrollSpeed*.36;
  rail(g,down);
  const begin=run.firstVisible(t-1060);
  let end=begin;
  while(end<run.chart.length && run.chart[end].timeMs<t+1160/px+170)end++;
  for(const player of [false,true]){
    const now=player?run.keyTime:t;
    const h=player?base:down?649:71;
    const size=player?1:.715;
    g.alpha(player?1:.59,()=>{
      for(let i=0;i<4;i++){
        const x=center(i,player);
        const age=now-(player?run.flashes[i]:run.rivalFlashes[i]);
        const struck=age>=0&&age<133 || player&&run.holds[i]>=0;
        const pressed=player&&run.held[i];
        if(struck && !st.reducedFlashing)g.glow(x,h,60*size,colors[i],.52);
        note(g,x,h,i,size*(pressed?.93:struck?1.08:1),struck?'hit':pressed?'held':'slot');
        if(struck&&player&&!st.reducedBackgroundEffects)burst(g,x,h,i,age);
        if(player&&now-run.missed[i]<236)g.alpha(1-within(now-run.missed[i],0,236),()=>type(g.c,'×',x,h,54,'#ff344b','center',6));
        if(player&&t<9000)g.alpha(1-within(t,7900,9000),()=>{
          type(g.c,formatKeyCode(st.keybinds[i]),x,h-sign*51,17,'#fff8cf','center',4,'JetBrains Mono');
        });
      }
      for(let i=end-1;i>=begin;i--){
        const n=run.chart[i], status=run.state[i];
        if(n.mustHit!==player || (status&&status!==4))continue;
        const x=center(n.lane,player),y=h+(n.timeMs-now)*px*sign;
        const b=y+n.sustainMs*px*sign;
        if((Math.max(y,b)<-65)||(Math.min(y,b)>785))continue;
        if(n.sustainMs>0)tail(g,x,status===4?h:y,b,20*size,n.lane);
        if(status===4)continue;
        if(n.kind==='crown'){
          g.glow(x,y,61,'#ff9c0c',.62);
          g.at(x,y,Math.sin(t*.009)*7,()=>{
            g.c.drawImage(art.crown,-45,-43,90,89);
          });
        }else note(g,x,y,n.lane,size,'note');
      }
    });
  }
  if(run.warning>0&&run.warning<=1150) {
    const w=run.chart.find(n=>n.kind==='crown'&&n.timeMs>=run.t);
    if(w){
      const x=center(w.lane,true);
      const s=1-within(run.warning,0,1150);
      g.alpha(Math.min(1,3*s+.2),()=>{
        g.rect(x-38,base+sign*38,76,sign*645,'#ffa40015');
        g.s('M'+(x-38)+' '+base+'v'+(sign*652)+' M'+(x+38)+' '+base+'v'+(sign*652),2.1,'#ffc72aab');
      });
      type(g.c,'DODGE!',829,base,31,GOLD,'center',8);
      g.c.drawImage(art.crown,707,base-33,68,65);
    }
  }
}
function health(g:Ink,run:PerformanceRun,art:Art,cast:Cast){
  const t=run.t;
  const y=run.settings.downscroll?42:650;
  const split=Math.round(351+532*clamp(1-run.health/2));
  const urgent=run.health<.36;
  const alive=run.health>0;
  g.rect(344,y-13,546,27,'#09050f');
  g.rect(351,y-7,532,14,urgent?'#dc1222':'#ee2c48');
  g.rect(split,y-7,883-split,14,alive?'#48edda':'#111');
  g.rect(351,y-7,532,4,'#fff7ec4d');
  const shake=run.settings.reducedCameraShake?0:bounce(beatAt(t));
  const k=1+.102*shake;
  const icon=cast.icon;
  const offset=icon?31:6;
  g.at(split-offset,y-3,shake*-4,()=>{
    g.c.drawImage(art.heads,run.health>1.59?633:0,t>=TRANSFORMATION_END_MS?616:0,621,t>=TRANSFORMATION_END_MS?638:616,-36,-37,71,72);
  },k);
  if(icon)g.at(split+34,y-3,shake*4,()=>{
    const sz=icon.naturalHeight;
    g.c.drawImage(icon,urgent&&icon.naturalWidth>=sz*2?sz:0,0,sz,sz,-36,-36,72,72);
  },-k,k);
  const textY=run.settings.downscroll?83:697;
  const score=String(Math.max(0,run.score)).padStart(6,'0');
  type(g.c,'SCORE '+score+'    MISSES '+run.marks.miss+'    ACC '+run.accuracy.toFixed(1)+'%',617,textY,18,BONE,'center',5,'JetBrains Mono');
  const pos=run.settings.downscroll?678:32;
  type(g.c,formatSongTime(t)+' / '+formatSongTime(SONG_DURATION_MS),616,pos,16,BONE,'center',4,'JetBrains Mono');
  g.rect(497,pos+15,238,5,'#110912d9');
  g.rect(497,pos+15,Math.floor(t/SONG_DURATION_MS*238),4,urgent?'#ff4455':'#ffdd5c');
  if(urgent && !run.settings.reducedFlashing)g.alpha(.22+.16*Math.sin(t*.006),()=>g.rect(0,0,1280,6,'#ff003a'));
}
export function drawHud(g:Ink,run:PerformanceRun,art:Art,cast:Cast){
  const opacity=hudOpacity(run.t);
  if(opacity<=0)return;
  g.alpha(opacity,()=>{
    highway(g,run,art);
    health(g,run,art,cast);
    const down=run.settings.downscroll;
    const j=run.judgment,age=run.keyTime-run.judgedAt;
    if(j && age>=0 && age<456){
      const warning=j==='MISS'||j==='CROWN';
      const color=warning?'#ff324a':j==='SICK'?'#ffed83':j==='GOOD'?'#4afaaa':'#ff855a';
      const x=cast.bf?767:739,y=(cast.bf?225:268)-age*.075;
      g.alpha(1-within(age,209,452),()=>g.at(x,y,-9,()=>{
        type(g.c,j+'!',0,0,37,color,'center',8);
        if(run.combo>=2)type(g.c,String(run.combo).padStart(3,'0'),15,42,27,BONE,'center',6);
        if(j==='SICK'&&!run.settings.reducedFlashing)star(g,59,-19,.28*(1-within(age,50,313)));
      },1+.14*(1-within(age,0,138))));
    }
    const yy=down?51:653;
    type(g.c,'HYPOCRITICAL',26,yy,26,'#fff3d4','left',6);
    type(g.c,run.practice?'PRACTICE':run.difficulty.toUpperCase(),27,yy+29,17,'#ffbf20','left',5,'Barlow Condensed');
    if(run.t<7300)g.alpha(1-within(run.t,6400,7300),()=>type(g.c,'YOU',841,down?640:80,30,'#fff3cf','center',6));
  });
}
