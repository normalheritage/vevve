'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Ink} from '@/lib/art/ink';
import {frame, insert,type Loss} from '@/lib/art/stage';
import {drawHud} from '@/lib/art/hud';
import {type PerformanceRun,type Summary} from '@/lib/performance';
import {type Art} from '@/lib/assets';
import {type Cast} from '@/lib/characters';
import {type Soundtrack} from '@/lib/audio';
import {type Direction,formatKeyCode,formatSongTime} from '@/lib/engine';

type Props={run:PerformanceRun;art:Art;cast:Cast;sound:Soundtrack;back:()=>void;restart:(from?:number)=>void;finish:(s:Summary)=>void};
type Screen='play'|'pause'|'outro'|'result';
export function GameplayStage({run,art,cast,sound,back,restart,finish}:Props){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [screen,setScreen]=useState<Screen>('play');
  const [summary,setSummary]=useState<Summary|null>(null);
  const mode=useRef<Screen>('play');
  const death=useRef(0);
  const fingers=useRef(new Map<number,Direction>());
  const uiTimer=useRef<number>(0);
  const [awake,setAwake]=useState(true);
  const touch=()=>{
    setAwake(true);window.clearTimeout(uiTimer.current);
    uiTimer.current=window.setTimeout(()=>setAwake(false),1840);
  };
  const show=(s:Screen)=>{mode.current=s;setScreen(s);};
  const pause=()=>{
    if(mode.current!=='play'||run.result)return;
    sound.pause();show('pause');run.forgetKeys();fingers.current.clear();
  };
  const resume=()=>{
    if(mode.current!=='pause')return;
    show('play');touch();sound.play().catch(pause);
  };
  const report=useCallback(()=>{
    if(mode.current==='result')return;
    show('result');
    const s=run.snapshot();setSummary(s);finish(s);
  },[finish,run]);
  useEffect(()=>{
    const c=canvas.current?.getContext('2d',{alpha:false});
    if(!c)return;
    c.imageSmoothingQuality='high';
    const g=new Ink(c);
    let raf=0;
    const render=(now:number)=>{
      const m=mode.current;
      if(m==='play'||m==='outro'){
        if(m==='play'&&!run.result)run.advance(sound.ms);
        if(sound.ended && !run.result)run.advance(run.ending);
        if(run.result && m==='play'){
          sound.pause();
          if(run.viewOnly){back();return;}
          if(run.result==='victory'){
            insert(g,art,'aftermath',1640,run.settings);report();return;
          }
          show('outro');death.current=now;
        }
        const gameOver=run.result==='health'||run.result==='crown';
        const loss:Loss|null=gameOver?{reason:run.result==='health'?'health':'crown',elapsed:now-death.current}:run.forcedLoss;
        frame(g,art,cast,run.cues,run.settings,loss);
        if(!run.viewOnly&&!loss)drawHud(g,run,art,cast);
        if(gameOver && loss && loss.elapsed>(loss.reason==='crown'?2340:1780)){
          report();return;
        }
      }
      raf=requestAnimationFrame(render);
    };
    touch();raf=requestAnimationFrame(render);
    return ()=>{window.clearTimeout(uiTimer.current);cancelAnimationFrame(raf);};
  },[art,cast,run,sound,back,report]);
  useEffect(()=>{
    const key=(e:KeyboardEvent,down:boolean)=>{
      if(e.ctrlKey||e.altKey||e.metaKey)return;
      const lane=run.settings.keybinds.indexOf(e.code);
      const m=mode.current;
      if(lane!==-1&&m==='play'&&!run.reel){
        e.preventDefault();
        if(!e.repeat){
          if(down)run.down(lane as Direction,sound.ms);
          else run.up(lane as Direction,sound.ms);
        }
        return;
      }
      if(!down||e.repeat)return;
      if(e.code==='Escape'&&run.reel){e.preventDefault();back();return;}
      if(m==='pause'||m==='result'){
        if(e.code==='Escape'){
          e.preventDefault();if(m==='pause')resume();else back();
        }else if(e.code==='KeyR'){e.preventDefault();restart();}
        else if(['Space','Enter'].includes(e.code)&&!(document.activeElement instanceof HTMLButtonElement)){
          e.preventDefault();
          if(m==='pause')resume();
          else if(run.result==='victory')back();else restart();
        }
        return;
      }
      if(e.code==='KeyR'){e.preventDefault();restart();return;}
      if(m==='outro'&&['Space','Enter','Escape'].includes(e.code)){e.preventDefault();report();return;}
      if(['Escape','Space','KeyP'].includes(e.code)){
        e.preventDefault();pause();
      }
    };
    const down=(e:KeyboardEvent)=>key(e,true),up=(e:KeyboardEvent)=>key(e,false);
    const visibility=()=>{if(document.hidden)pause();};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);
    document.addEventListener('visibilitychange',visibility);window.addEventListener('blur',pause);
    return ()=>{
      window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);
      document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',pause);
    };
  });
  const point=(e:React.PointerEvent<HTMLCanvasElement>)=>{
    if(mode.current!=='play'||e.button>0)return;
    if(run.viewOnly){touch();return;}
    const rect=e.currentTarget.getBoundingClientRect();
    const localX=(e.clientX-rect.left)/rect.width*1280;
    const lane=(e.pointerType==='mouse'?Math.floor((localX-907)/88):Math.floor(localX/320)) as Direction;
    if(lane<0||lane>3)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId,lane);run.down(lane,sound.ms);
  };
  const release=(e:React.PointerEvent<HTMLCanvasElement>)=>{
    const lane=fingers.current.get(e.pointerId);
    if(lane!==undefined && mode.current==='play')run.up(lane,sound.ms);
    fingers.current.delete(e.pointerId);
  };
  const victory=summary?.result==='victory';
  return <section className="stage" aria-label="Hypocritical">
    <canvas ref={canvas} width={1280} height={720} className="picture" aria-label="Four lane rhythm game"
      onPointerDown={point} onPointerUp={release} onPointerCancel={release} onPointerMove={e=>{if(e.pointerType==='mouse')touch();}}/>
    {screen==='play'&&<>
      <div className={'stage-buttons '+(awake?'awake':'')+(run.settings.downscroll?' reverse':'')}>
        {run.viewOnly&&<button className="small" onClick={back}>Exit film</button>}
        <button onClick={pause} aria-label="Pause" className="pause-symbol">Ⅱ</button>
      </div>
      {!run.viewOnly&&<div className="touch-keys" aria-hidden>{['←','↓','↑','→'].map((k,i)=><span key={k} data-n={i}>{k}</span>)}</div>}
    </>}
    {screen==='pause'&&<div className="scrim"><section className="pause-panel" role="dialog" aria-label="Paused">
      <span className="eyebrow">Hypocritical &nbsp; / &nbsp; {formatSongTime(run.t)}</span>
      <h2>Paused</h2>
      {!run.reel&&<p>{run.settings.keybinds.map(formatKeyCode).join('   /   ')} &nbsp; · &nbsp; Skip gold crowns</p>}
      <div className="pause-list">
        <button className="primary" onClick={resume}>Resume</button>
        <button className="minor" onClick={()=>restart()}>Restart</button>
        <button className="minor" onClick={back}>{run.reel?'Cutscenes':'Main menu'}</button>
      </div>
      {!run.reel&&run.settings.practice&&<button className="subtle" onClick={()=>restart(148200)}>Practice the transformation</button>}
    </section></div>}
    {screen==='result'&&summary&&<div className={'result-page '+(victory?'clear':'defeat')}>
      <section className="results" aria-label="Results">
        <div className="eyebrow">{summary.practice?'Practice':run.difficulty} &nbsp; / &nbsp; {formatSongTime(summary.t)}</div>
        <h2>{victory?'Clear!':summary.result==='crown'?'Crowned.':'Mic down.'}</h2>
        {victory?<div className="grade">{summary.rank}</div>:<p>{summary.result==='crown'?'Gold crowns are traps. Let them pass.':'You ran out of health. Try the section in practice mode.'}</p>}
        <div className="scores">
          <div>Score<strong>{summary.score.toLocaleString('en-US')}</strong></div>
          <div>Accuracy<strong>{summary.accuracy.toFixed(2)}%</strong></div>
          <div>Combo<strong>{summary.combo}</strong></div>
          <div>Misses<strong>{summary.misses}</strong></div>
          {summary.crownsSeen>0&&<div>Avoided<strong>{summary.skipped}/{summary.crownsSeen}</strong></div>}
        </div>
        <div className="row">
          <button className={victory?'minor':'primary'} onClick={()=>restart()}>{victory?'Play again':'Retry'}</button>
          <button className={victory?'primary':'minor'} onClick={back}>Main menu</button>
        </div>
      </section>
    </div>}
  </section>;
}
