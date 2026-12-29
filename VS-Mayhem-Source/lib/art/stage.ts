import {Ink,type Cue,clamp,cycle,out,ease,within,mix,bounce,idle,BONE,GOLD} from './ink';
import {type Art} from '../assets';
import {type Cast,actor,bfFrame,gfFrame} from '../characters';
import {cel,cuts,phaseOneCel,phaseTwoCel,humanClips,type Pose} from '../cels';
import {type Shot, shots,shotRect,timing as at} from '../sequence';
import {plate,shadow,embers,dust,rubble,edgeShade,flare,collapse,star,streaks,lead,matte} from './effects';
import {type ModSettings} from '../engine';

export type Frame={film?:boolean;t:number;player:Cue;enemy:Cue;warning:number;hurt:number};
export type Loss={reason:'crown'|'health';elapsed:number};
type Flags=Pick<ModSettings,'reducedFlashing'|'reducedCameraShake'|'reducedBackgroundEffects'|'reducedChromatic'>;
const sky='#070611';

export function hudOpacity(t:number) {
  if(t<at.stage)return 0;
  if(t<at.turn)return Math.min(within(t,at.stage,3780),1-within(t,149700,150000));
  return Math.min(within(t,at.drop,156545),1-within(t,at.last,232090));
}

function shutter(g:Ink,height:number) {
  if(height<1)return;
  g.rect(-1,-1,1282,height+1,sky);
  g.rect(-1,720-height,1282,height+1,sky);
}
function flash(g:Ink,age:number,power:number,settings:Flags){
  if(age<0 || age>188 || settings.reducedFlashing)return;
  g.alpha(power*(1-age/188)**3,()=>g.rect(0,0,1280,720,'#ffdeb0'));
}
function kick(age:number,length:number){
  return age<0?0:(1-clamp(age/length))**2;
}
function shake(t:number,amp:number){
  return [amp*(Math.sin(t*.114)+Math.cos(t*.087))*.72,amp*Math.cos(t*.105)];
}
function print(g:Ink,art:Art,name:Shot,zoom:number,fx=.5,fy=.5,angle=0){
  const {file,panel}=shots.find(s=>s.name===name)!;
  const [x,y,w,h]=shotRect(panel);
  const im=art.cels[file]!;
  const scale=Math.max(1280/w,720/h)*zoom;
  g.at(640,360,angle,()=>{
    g.c.drawImage(im,x,y,w,h,-w*scale*fx,-h*scale*fy,w*scale,h*scale);
  });
}
function blink(g:Ink,open:number){
  const f=ease(open);
  if(f>=1)return;
  const top=mix(371,-90,f),bottom=mix(351,796,f);
  g.p('M0 -20H1280V'+(top+26)+'Q910 '+(top-27)+' 761 '+(top+25)+'L311 '+(top-16)+'L0 '+(top+5)+'Z','#06020b');
  g.p('M0 736H1280V'+(bottom-14)+'Q920 '+(bottom+36)+' 710 '+(bottom-26)+'L300 '+bottom+'L0 '+(bottom-22)+'Z','#06020b');
}
/** Full-screen ink inserts. All camera movement is applied to the whole
 * composition. Pose changes are discrete cels rather than bone distortion. */
export function insert(g:Ink,art:Art,name:Shot,age:number,opt:Flags){
  const still=opt.reducedCameraShake;
  const fx=!opt.reducedBackgroundEffects;
  const jitter=still?0:name==='impact'?kick(age,630)*31:name==='claw'?kick(age,450)*22:0;
  const [dx,dy]=shake(age,jitter);
  matte(g,sky);
  g.at(dx,dy,0,()=>{
    switch(name){
      case 'mic':{
        const f=out(age/1210);
        print(g,art,name,still?1.06:1.38-.34*f,.52,.5+(still?0:.10*(1-f)),still?0:-1.4*(1-f));
        if(fx)star(g,596,333,.35*Math.sin(Math.PI*within(age,200,610)),BONE);
        break;
      }
      case 'frontman':{
        const f=within(age,0,1130);
        print(g,art,name,still?1.04:1.03+.19*f,.5-.043*f,.5-.055*f);
        if(fx)embers(g,age,16,false);
        break;
      }
      case 'crown':{
        const f=within(age,0,1085);
        print(g,art,name,still?1.04:1.09+.27*f*f,.5-.044*f,.5+.075*f,still?0:-2.2*f);
        if(fx)streaks(g,13,575,366,.42*kick(age,300),'#1c0612');
        break;
      }
      case 'eyes':{
        const f=within(age,0,1705);
        print(g,art,name,still?1.03:1.22-.16*f,.5,.5);
        const x=640-(640-397)*(still?1.03:1.22-.16*f);
        g.glow(x,356,90,'#ffb000',.4+.25*f);
        blink(g,within(age,-20,545));
        if(fx && age>900)star(g,x,354,.53*Math.sin(within(age,900,1570)*Math.PI),GOLD);
        break;
      }
      case 'claw':{
        const f=out(age/1530);
        print(g,art,name,still?1.06:1.32-.255*f,.493,.5,still?0:-1.75*(1-f));
        if(fx){
          rubble(g,720,405,age,41,.83);
          rubble(g,520,386,age-140,14,.46);
          embers(g,age,50);
        }
        break;
      }
      case 'fists':{
        const f=within(age,0,1080);
        print(g,art,name,still?1.04:1.28-.25*ease(f),.5,.5-.063*(1-ease(f)));
        if(fx)embers(g,age*2,40);
        break;
      }
      case 'impact':{
        const f=out(age/800);
        print(g,art,name,still?1.03:1.27-.19*f,.5,.51);
        if(fx){
          rubble(g,670,510,age,83,1.13);
          streaks(g,75,640,407,.9*kick(age,260),BONE);
          collapse(g,Math.max(0,age-345)/1000);
        }
        break;
      }
      case 'aftermath':{
        const f=out(age/2550);
        print(g,art,name,still?1.03:1.12-.1*f,.505,.5+.041*(1-f));
        if(fx){embers(g,age+630,21);flare(g,858,411,(age-120)/540);}
        break;
      }
    }
  });
  if(name==='eyes' && !opt.reducedChromatic) {
    g.alpha(.32*kick(age-440,460),()=>g.rect(0,0,1280,720,'#ce0a18'));
  }
  edgeShade(g,name==='eyes'?.75:.44);
  if(name==='claw'||name==='impact')flash(g,age,.62,opt);
  shutter(g,name==='eyes'?56:name==='impact'?16:38);
}

// Cable remains attached to the jack across the pick-up, lift and release.
// Physics is solved in pose-local units. Only the cable uses interpolation.
function cable(g:Ink,pose:Pose,t:number){
  const [,,,,,cx,cy,mx,my]=cuts[pose];
  const x=mx-cx,y=my-cy;
  const motion=11*Math.sin(t*.0068)+4*Math.sin(t*.021);
  const bend=x-98+motion;
  const c=g.c;
  c.beginPath();
  c.moveTo(x,y);
  c.bezierCurveTo(x-20,y+107,bend,-65,-148,1);
  c.bezierCurveTo(-121,40,-374,-6,-358,41);
  c.bezierCurveTo(-329,83,-177,26,-228,24);
  c.bezierCurveTo(-317,22,-413,61,-705,54);
  c.lineWidth=6;c.strokeStyle='#080611';c.stroke();
  c.lineWidth=1.15;c.strokeStyle='#6e5263';c.stroke();
}
function exposure(name:string,ms:number) {
  const c=humanClips[name];
  return c[Math.min(c.length-1,Math.max(0,Math.floor(ms*.024)))];
}
const business:[number,string][]=[
  [4800,'adjust'],[16310,'laugh'],[24000,'flourish'],[33000,'adjust'],[51050,'flourish'],
  [68640,'laugh'],[77810,'adjust'],[84100,'flourish'],[95900,'laugh'],
  [106650,'adjust'],[115750,'laugh'],[125000,'flourish'],[128100,'adjust'],[141400,'laugh']
];
function humanPose({t,enemy:e}:Frame):Pose {
  if(t<660)return t<250?'idle':'step';
  if(t>=at.firstPose&&t<at.face)return exposure('flourish',t-at.firstPose);
  if(t>=at.stage&&t<4075)return exposure('laugh',t-at.stage);
  if(t>=at.turn)return exposure('transform',t-at.turn);
  const beat=e.beat;
  for(const [ms,clip] of business)if(t>=ms&&t<ms+humanClips[clip].length*1000/24)
    return exposure(clip,t-ms);
  if(t>149000)return t<149430?'idle':t<149820?'nod':'step';
  return phaseOneCel(beat,e.dir,e.age,e.length);
}
function beastPose({t,enemy:e,warning}:Frame):Pose {
  if(t>=at.last)return t<232105?'glare':t<at.slam?'lift':'crush';
  if(t<155865)return 'tense';
  if(t<156085)return 'rest';
  if(t<at.drop)return 'exhale';
  if(t<156635)return 'howl';
  if(t<156817)return 'exhale';
  if(warning<=1150&&warning>530)return warning>1060?'tense':'signal';
  if(warning<=530&&warning>410)return 'glare';
  return phaseTwoCel(e.beat,e.dir,e.age,e.length);
}
export function frontman(g:Ink,art:Art,pose:Pose,x:number,y:number,scale:number,t:number){
  shadow(g,x,y,168*scale,16*scale);
  g.at(x,y,0,()=>{
    cable(g,pose,t);
    cel(g.c,art.cels,pose);
  },scale);
}
function killer(g:Ink,art:Art,pose:Pose,x:number,y:number,scale:number,progress:number) {
  g.glow(x+64,y-194,411,'#f30411',.24);
  const k=.304*scale,top=y-469*k,left=x-1086*k;
  shadow(g,x,y-14,995*k,152*k);
  g.c.drawImage(art.breach,left,top,2172*k,724*k);
  g.c.save();
  g.c.beginPath();g.c.rect(-400,-450,2400,y+453);g.c.clip();
  g.at(x,y+(1-progress)*617,0,()=>cel(g.c,art.cels,pose),scale);
  g.c.restore();
  // The weight-bearing claws stay on the outside of the fracture.
  // The torso, raised arms and lunging poses disappear inside its lip.
  if(progress<1 || ['strike','lift','howl','exhale','glare','snatch','rake','signal','crush'].includes(pose)){
    g.c.drawImage(art.breach,0,462,2172,262,left,top+462*k,2172*k,262*k);
  }
}

function stage(g:Ink,art:Art,cast:Cast,f:Frame,opt:Flags,fail?:Loss) {
  const {t,enemy,player,warning}=f;
  const wide=!!cast.bf || !!cast.gf;
  const fire=t>=at.rise || fail?.reason==='crown';
  const less=opt.reducedCameraShake,fx=!opt.reducedBackgroundEffects;
  const beat=enemy.beat;
  const attack=fire?kick(enemy.age,272):0;
  const zoomIn=t>=at.turn&&t<at.close?ease((t-at.turn)/713):0;
  const crash=fail?within(fail.elapsed,0,700):0;
  const shakePower=less?0:22*kick(t-at.drop,620)+2.2*attack+8*kick(f.hurt,224)+4*kick(t-at.last,300);
  const [dx,dy]=shake(t,shakePower);
  const solo=f.film&&!wide;
  const baseX=solo?(fire?634:586):fire?(wide?285:507):(wide?286:486);
  const rise=ease(within(t,at.rise,at.drop));
  const ph=fire?(wide?1.12:1.17):(wide?1.04:1.135);
  const cy=fire?619:620;
  const pace=less?0:7*Math.cos(t*.000715)+(fire?6:3)*Math.sin(t*.002);
  const zoom=less?1:1.016+(fire?.022:.011)*bounce(beat)+.019*attack+zoomIn*.86+crash*.24+(fire?.075*(1-rise):0);
  const focalX=fail?.reason==='health'&&cast.bf?(f.film?974:848):baseX;
  const targetX=mix(640+pace,focalX,Math.max(zoomIn,crash*.74));
  const targetY=mix(360,fire?237:272,zoomIn);
  if(zoomIn>0||crash>0)g.rect(0,0,1280,720,sky);
  g.at(640+dx,360+dy,0,()=>{
    g.at(-targetX,-targetY,0,()=>{
      plate(g,art,t,fire,pace*.48,fx);
      if(fx&&!fire)lead(g,t);
      if(!fire&&t>110000){
        const signal=within(t,110000,150000);
        g.alpha(.215*signal,()=>g.rect(-100,-50,1480,850,'#770622'));
        g.glow(766,234,306,'#e31138',signal*.13);
        if(fx&&!opt.reducedFlashing && (t>127930&&t<128151||t>145480&&t<145800))
          g.alpha(.36,()=>g.rect(-100,-40,1500,820,sky));
      }
      if(fx)embers(g,t,fire?76:29,fire);
      const monster=beastPose(f);
      if(fire){
        const sprite=fail?.reason==='crown'?(fail.elapsed<254?'glare':'lift'):monster;
        killer(g,art,sprite,baseX,cy,ph,rise);
        if(fx){
          dust(g,baseX,cy,t-at.drop,.96);
          rubble(g,baseX,cy-6,t-at.drop,27,.9);
          if(monster==='smash' && enemy.age<340){
            dust(g,baseX,cy,enemy.age,.52);
            rubble(g,baseX+137,cy,enemy.age,15,.37);
          }
        }
      }
      const crisis=fail || (t>=at.turn&&t<at.drop+445)||t>=at.last;
      const alarm=warning>430&&warning<1150;
      if(cast.gf) {
        const x=cast.bf?(f.film?630:582):(f.film?893:804),y=584;
        shadow(g,x,y,144,18);
        const pose=crisis||alarm?'panic':f.hurt<620?'sad':t>=at.drop+445&&t<at.drop+975?'land':
          fire&&cycle(beat/16)<.063?'wind':t>=3475&&t<4260?'cheer':'idle';
        const age=fail?fail.elapsed:alarm?1150-warning:pose==='sad'?f.hurt:pose==='land'?t-at.drop-445:pose==='cheer'?t-3475:t;
        actor(g.c,cast.gf,x,y,353,gfFrame(beat,pose,Math.max(0,age)));
      }
      if(!fire){
        const pose=fail?'laugh':humanPose(f);
        frontman(g,art,pose,baseX,cy,ph,t);
        if(fx&&(pose==='tip'||pose==='reach'))flare(g,baseX+31,cy-451*ph,cycle(beat*1.45));
      }
      if(cast.bf){
        const x=cast.gf?(f.film?983:847):(f.film?943:796),y=623;
        shadow(g,x,y,123,17);
        const action=fail?.reason==='health'?'death':crisis?'scared':t>=3490&&t<4100?'hey':'play';
        const time=fail?fail.elapsed:action==='hey'?t-3490:t;
        actor(g.c,cast.bf,x,y,276,bfFrame(player,action,time));
      }
    });
  },zoom);
  edgeShade(g,fire?.36:.46);
  if(fire && fx){
    embers(g,t*.76+853,25);
    streaks(g,71,baseX+122,274,kick(t-at.drop,440)*.91);
  }
  if(f.hurt<400)g.alpha(kick(f.hurt,400)*.38,()=>g.rect(0,0,1280,720,'#d9032c'));
  if(!fire && t<at.mic)g.alpha(1-out(t/560),()=>g.rect(0,0,1280,720,sky));
  if(!fire && t<at.stage)shutter(g,35);
  if(t>=at.turn && t<at.close)shutter(g,42*zoomIn);
  if(t>=at.rise && t<at.drop)shutter(g,40*(1-rise));
  if(t>=at.last)shutter(g,44*within(t,at.last,at.lift));
  if(f.film && !fail && t>=at.stage&&t<at.turn)shutter(g,18);
  flash(g,t-at.drop,.69,opt);
}
export function crownFall(g:Ink,art:Art,progress:number,opt:Flags){
  const u=clamp(progress);
  const cell=[3,3,4,4,2,2,1,1,0,0,5,5,5][Math.min(12,Math.floor(u*13))];
  const x=640+91*u,y=-117+128*u+446*u*u;
  const wind=opt.reducedCameraShake?0:-24+46*u;
  g.glow(x,y,248,'#ff7b0d',.21);
  g.at(x,y,wind,()=>g.c.drawImage(art.cels.tumble!,cell%3*512,Math.floor(cell/3)*512,512,512,-144,-144,288,288));
  if(!opt.reducedBackgroundEffects){
    for(let n=0;n<7;n++){
      const a=clamp(u-n*.024);
      g.alpha(.7*(1-n/7),()=>g.rect(x-79+Math.sin(n*8)*52,-129+128*a+446*a*a,2+n*.5,9,'#ffa027'));
    }
  }
}
function defeat(g:Ink,art:Art,cast:Cast,f:Frame,opt:Flags,loss:Loss){
  const age=loss.elapsed,crushed=loss.reason==='crown';
  if(crushed && age>=567){
    if(age<1210)insert(g,art,'fists',age-567,opt);
    else if(age<1720)insert(g,art,'impact',age-1210,opt);
    else {
      matte(g,sky);
      const p=ease((age-1800)/475);
      g.alpha(p,()=>{
        g.glow(640,353,217,'#ac1022',.49);
        g.c.drawImage(art.cels.tumble!,1024,512,512,512,481,193,318,318);
      });
    }
    return;
  }
  if(!crushed&&age>835){
    insert(g,art,'mic',age-835,opt);
    g.alpha(.8*ease((age-910)/750),()=>g.rect(0,0,1280,720,'#0b0515'));
    shutter(g,38+287*ease((age-1015)/910));
    return;
  }
  const broken={...f,enemy:idle(f.enemy.beat),player:idle(f.player.beat)};
  stage(g,art,cast,broken,opt,loss);
  if(crushed){
    const x=cast.bf?(f.film?985:860):847,y=cast.bf?267:247;
    g.alpha(1-within(age,433,566),()=>{
      g.glow(x,y,190,'#ee0b23',.56);
      g.at(x,y,-17,()=>g.c.drawImage(art.cels.tumble!,1024,512,512,512,-72,-72,144,144));
    });
  }else edgeShade(g,.8*within(age,30,620));
  flash(g,age,.32,opt);
}
export function frame(g:Ink,art:Art,cast:Cast,f:Frame,opt:Flags,loss?:Loss|null){
  const t=f.t;
  if(loss){defeat(g,art,cast,f,opt,loss);return;}
  if(t>=at.mic && t<at.firstPose){insert(g,art,'mic',t-at.mic,opt);return;}
  if(t>=at.face && t<at.stage){insert(g,art,'frontman',t-at.face,opt);return;}
  if(t>=at.close && t<at.dark){insert(g,art,'crown',t-at.close,opt);return;}
  if(t>=at.dark && t<at.stare){matte(g,sky);return;}
  if(t>=at.stare && t<at.grip){insert(g,art,'eyes',t-at.stare,opt);return;}
  if(t>=at.grip && t<at.rise){insert(g,art,'claw',t-at.grip,opt);return;}
  if(t>=at.lift && t<at.slam){insert(g,art,'fists',t-at.lift,opt);return;}
  if(t>=at.slam && t<at.silence){insert(g,art,'impact',t-at.slam,opt);return;}
  if(t>=at.silence && t<at.crown){
    matte(g,sky);
    if(t>=at.fall)crownFall(g,art,within(t,at.fall,at.crown),opt);
    return;
  }
  if(t>=at.crown){
    insert(g,art,'aftermath',t-at.crown,opt);
    if(!opt.reducedBackgroundEffects)rubble(g,730,553,t-at.crown,17,.33);
    return;
  }
  stage(g,art,cast,f,opt);
}
