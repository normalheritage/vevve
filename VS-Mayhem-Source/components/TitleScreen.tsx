'use client';

import {useEffect,useRef,useState} from 'react';
import type {Art} from '@/lib/assets';
import type {Cast} from '@/lib/characters';
import type {Difficulty, ModSettings} from '@/lib/engine';
import {Ink,cycle} from '@/lib/art/ink';
import {plate,edgeShade,embers,rip,streaks} from '@/lib/art/effects';
import {frontman} from '@/lib/art/stage';
import {humanClips,phaseOneCel,type Pose} from '@/lib/cels';
import {MayhemLogo} from './MayhemLogo';

const chartNames:Difficulty[]=['normal','hard','fuck you'];
const names=['play','cinema','options','cast','credits'] as const;
export type Menu=(typeof names)[number];
export type Panel=Exclude<Menu,'play'>|'warning'|null;

function poster(g:Ink,art:Art,ms:number,settings:ModSettings,difficulty:Difficulty) {
  const t=settings.reducedCameraShake?455:ms;
  const beat=t*106/60000;
  const time=cycle(beat/16)*16;
  const inferno=difficulty==='fuck you';
  const pose=(name:string,from:number):Pose=>{
    const seq=humanClips[name];
    return seq[Math.min(seq.length-1,Math.floor((time-from)*13.58))];
  };
  const p:Pose=inferno&&time<1.62?pose('transform',0):
    time>2.96&&time<4?pose('laugh',2.96):
    time>7.76&&time<8.79?pose('adjust',7.76):
    time>12&&time<12.9?pose('flourish',12):
    phaseOneCel(beat,-1,0);
  plate(g,art,t,inferno,7*Math.sin(t*.00058),false);
  edgeShade(g,.44);
  const fringe='#080712';
  g.rect(0,0,1280,720,'#110a2044');
  g.glow(1004,294,315,'#ff9e38',.17);
  g.p('M0 0H694L647 95L678 82L606 201L641 195L557 415L601 397L452 720H0Z','#0a0612e8');
  g.p('M0 0H468L331 191L395 160L155 497L206 480L34 720H0Z','#31081b91');
  g.p('M0 468L224 375L64 491L99 488L0 633Z','#ed152226');
  g.p('M813 0L719 78L751 73L649 212L680 201L556 409L628 229L621 234Z','#e1142c');
  g.p('M434 720L611 396L574 519L627 472L516 720Z','#a40b26');
  rip(g,706,-25,18,847,'#160918',12);
  rip(g,685,-32,18,873,'#ec1d38',23);
  rip(g,664,-42,18,845,fringe,17);
  // A cropped portrait with a live performance loop, at the scale of a poster.
  if(!settings.reducedBackgroundEffects)streaks(g,57,951,265,.22,'#130919');
  frontman(g,art,p,939,1025,1.958,t);
  if(!settings.reducedBackgroundEffects)embers(g,t,inferno?72:34,inferno);
  edgeShade(g,.32);
}
interface Props{
  art:Art;cast:Cast;settings:ModSettings;difficulty:Difficulty;best:number;
  change:(d:Difficulty)=>void;open:(name:Menu)=>void;blocked:boolean;
}
export function TitleScreen({art,cast,settings,difficulty,best,change,open,blocked}:Props){
  const ref=useRef<HTMLCanvasElement>(null);
  const [selected,setSelected]=useState<Menu>('play');
  const difficultyIndex=chartNames.indexOf(difficulty);
  const step=(dir:number)=>change(chartNames[(difficultyIndex+dir+3)%3]);
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d');
    if(!ctx||blocked)return;
    const g=new Ink(ctx),start=performance.now();let raf=0,last=-1;
    function loop(now:number) {
      if(last<0||now-last>1000/30){
        poster(g,art,now-start,settings,difficulty);
        last=now;
      }
      if(!settings.reducedCameraShake)raf=requestAnimationFrame(loop);
    }
    loop(start);
    return ()=>cancelAnimationFrame(raf);
  },[art,blocked,settings,difficulty]);
  useEffect(()=>{
    if(blocked)return;
    const onKey=(e:KeyboardEvent)=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return;
      if(!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft','Enter','Space'].includes(e.code))return;
      if((e.code==='Enter'||e.code==='Space')&&document.activeElement instanceof HTMLButtonElement)return;
      e.preventDefault();if(e.repeat)return;
      const i=names.indexOf(selected);
      if(e.code==='ArrowUp'||e.code==='ArrowDown'){
        if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
        setSelected(names[(i+(e.code==='ArrowUp'?-1:1)+names.length)%names.length]);
      }else if(e.code==='ArrowLeft'||e.code==='ArrowRight')step(e.code==='ArrowLeft'?-1:1);
      else open(selected);
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  });
  const props=(name:Menu)=>({
    className:'choice '+(selected===name?'current ':'')+'choose-'+name,
    onMouseEnter:()=>setSelected(name),onFocus:()=>setSelected(name),
    onClick:()=>open(name)
  });
  const loaded=!!(cast.bf&&cast.gf);
  return <section className="title-screen" aria-label="Main menu" inert={blocked}>
    <canvas ref={ref} className="picture" aria-hidden width={1280} height={720}/>
    <div className="poster-print"/>
    <div className="headline"><MayhemLogo art={art}/></div>
    <div className="track"><strong>Hypocritical</strong><span>Methods of Mayhem</span></div>
    <nav className="setlist" aria-label="Game">
      <div className="first-choice">
        <button {...props('play')}>Play</button>
        <div className="difficulty" aria-label="Difficulty">
          <button aria-label="Previous difficulty" onClick={e=>{step(-1);e.currentTarget.blur();}}><span className="dir left" aria-hidden/></button>
          <button aria-label={'Difficulty '+difficulty} className={'level level'+difficultyIndex} onClick={e=>{step(1);e.currentTarget.blur();}}>{difficulty}</button>
          <button aria-label="Next difficulty" onClick={e=>{step(1);e.currentTarget.blur();}}><span className="dir" aria-hidden/></button>
        </div>
      </div>
      <button {...props('cinema')}>Cutscenes</button>
      <button {...props('options')}>Options</button>
    </nav>
    <div className="foot-menu">
      <button {...props('cast')}>{loaded?'BF + GF  ✓':'Load BF + GF'}</button>
      <span>/</span>
      <button {...props('credits')}>Credits</button>
    </div>
    {!!best && <div className="best">BEST&nbsp; {String(best).padStart(6,'0')}</div>}
    {settings.practice&&<div className="practice-stamp">Practice</div>}
  </section>;
}
