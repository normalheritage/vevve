'use client';
import {useEffect,useRef,useState} from 'react';
import {type Art} from '@/lib/assets';
import {type Cast,actor,bfFrame,gfFrame} from '@/lib/characters';
import {type Direction,type ModSettings,formatKeyCode,KEYBIND_PRESETS} from '@/lib/engine';
import {reels,type Reel,type Shot,shots,shotRect} from '@/lib/sequence';
import {type Panel} from './TitleScreen';

const cuts:[Reel,Shot][]=[['opening','frontman'],['turn','eyes'],['collapse','aftermath'],['crown','fists'],['health','mic'],['full','crown']];
const labels=['Left','Down','Up','Right'];
const switches=[
  ['downscroll','Downscroll'],
  ['practice','Practice · no fail'],
  ['reducedFlashing','Reduce flashes'],
  ['reducedCameraShake','Reduce camera motion'],
  ['reducedBackgroundEffects','Fewer particles'],
  ['reducedChromatic','Reduce red flashes'],
] as const;
interface DialogProps{
  panel:Panel;art:Art;cast:Cast;settings:ModSettings;
  update:(update:Partial<ModSettings>)=>void;close:()=>void;
  reel:(cut:Reel)=>void;accept:(safe:boolean)=>void;
  importCast:(files:File[])=>Promise<string>;removeCast:()=>void;
}
function Thumbnail({art,shot}:{art:Art;shot:Shot}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const s=shots.find(s=>s.name===shot)!;
    ref.current?.getContext('2d')?.drawImage(art.cels[s.file]!,...shotRect(s.panel),0,0,456,254);
  },[art,shot]);
  return <canvas width={456} height={254} ref={ref} aria-hidden/>;
}
function CastCheck({cast,art}:{cast:Cast;art:Art}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c=ref.current?.getContext('2d');if(!c)return;
    let raf=0;
    const draw=(t:number)=>{
      const dir=(Math.floor(t/936)%5-1) as Direction;
      const b=t*106/60000;
      c.drawImage(art.night!,0,0,472,255);
      actor(c,cast.gf,cast.bf?139:236,222,168,gfFrame(b,'idle',t));
      actor(c,cast.bf,cast.gf?335:236,228,149,bfFrame({beat:b,dir,age:t%936},'play',t));
      raf=requestAnimationFrame(draw);
    };
    raf=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(raf);
  },[art,cast]);
  return <canvas ref={ref} width={472} height={255} className="cast-check" aria-label="Local character preview"/>;
}
function CastPanel({cast,importCast,removeCast,art,close}:DialogProps){
  const [message,status]=useState('');
  const [busy,setBusy]=useState(false);
  const dir=useRef<HTMLInputElement>(null);
  const files=useRef<HTMLInputElement>(null);
  const load=async(list:FileList|null)=>{
    if(!list?.length||busy)return;
    setBusy(true);
    try{status('Reading animation data…');status(await importCast(Array.from(list)));}
    catch(e){status(e instanceof Error?e.message:'Choose the matching PNG and animation files.');}
    finally{setBusy(false);if(files.current)files.current.value='';if(dir.current)dir.current.value='';}
  };
  const has=!!(cast.bf||cast.gf);
  return <>
    <h2>Boyfriend + Girlfriend</h2>
    <div className="import-grid" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void load(e.dataTransfer.files);}}>
      <div>
        <p>Choose the game’s <b>characters</b> folder or a local assets ZIP. Files stay on this device.</p>
        <code>shared/images/characters/</code>
        <p className="manifest"><b>Boyfriend</b><br/>BOYFRIEND.png + BOYFRIEND.xml</p>
        <p className="manifest"><b>Girlfriend</b><br/>gf/Animation.json + spritemap1.json + spritemap1.png<br/>or GF_assets.png + GF_assets.xml</p>
      </div>
      <div>
        {has?<CastCheck cast={cast} art={art}/>:<div className="folder-help"><strong>Stage view</strong><p>Until you load a character, the camera follows Mayhem. The desktop mod uses both characters automatically.</p></div>}
        <div className="status-line">{cast.bf?'BF loaded':'BF empty'} &nbsp; / &nbsp; {cast.gf?'GF loaded':'GF empty'}</div>
      </div>
    </div>
    <input type="file" hidden multiple {...{webkitdirectory:''}} onChange={e=>void load(e.target.files)} ref={dir}/>
    <input type="file" hidden multiple accept=".zip,.png,.json,.xml" onChange={e=>void load(e.target.files)} ref={files}/>
    <div className="row">
      <button className="primary" disabled={busy} onClick={()=>dir.current?.click()}>Choose folder</button>
      <button className="minor" disabled={busy} onClick={()=>files.current?.click()}>Files or ZIP</button>
      {has&&<button className="minor" onClick={close}>Done</button>}
      {has&&<button className="subtle" disabled={busy} onClick={()=>{removeCast();status('Cleared from this browser.');}}>Clear</button>}
    </div>
    <div className="message" role="status">{message}</div>
  </>;
}

function CreditPanel({art}:DialogProps) {
  const [text,setText]=useState('Export art + charts');
  const save=async()=>{
    setText('Packing sheets…');
    try{
      const {generateKadeModZip}=await import('@/lib/kade-pack');
      const url=URL.createObjectURL(await generateKadeModZip(art));
      const a=document.createElement('a');a.href=url;a.download='Mayhem-Sparrow-Kade.zip';
      a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);setText('Export art + charts');
    }catch{setText('Retry export');}
  };
  return <>
    <h2>Credits</h2>
    <div className="credits">
      <div><b>Hypocritical</b><span>Methods of Mayhem · 1999</span></div>
      <div><b>Friday Night Funkin’</b><span>The Funkin’ Crew</span></div>
      <div><b>Mayhem + rooftop</b><span>VS. Mayhem project</span></div>
      <div><b>Animation</b><span>Image-generated cels, timed to the recording</span></div>
    </div>
    <p>Browser edition. The native mod runs in Friday Night Funkin’ 0.8.6. This export includes Sparrow sheets and chart files for a Kade 1.5.4 port.</p>
    <button className="minor" disabled={text.includes('…')} onClick={()=>void save()}>{text}</button>
  </>;
}

export function Modals(props:DialogProps){
  const {close,panel,art,reel,settings,update,accept}=props;
  const [bind,setBind]=useState<number|null>(null);
  const [problem,setProblem]=useState('');
  const box=useRef<HTMLElement>(null);
  useEffect(()=>{
    const first=panel==='warning'||panel==='cinema'?box.current?.querySelector('button.primary, .film-grid button'):null;
    if(first instanceof HTMLElement)first.focus();else box.current?.focus();
    const listener=(e:KeyboardEvent)=>{
      if(e.code==='Tab'){
        const all=box.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([hidden])');
        if(!all?.length)return;
        if(e.shiftKey&&(document.activeElement===all[0]||document.activeElement===box.current)){e.preventDefault();all[all.length-1].focus();}
        else if(!e.shiftKey&&document.activeElement===all[all.length-1]){e.preventDefault();all[0].focus();}
        return;
      }
      if(e.code==='Escape'){e.preventDefault();if(bind!==null){setBind(null);setProblem('');}else close();return;}
      if(panel==='warning'||panel==='cinema'){
        const choices=Array.from(box.current?.querySelectorAll<HTMLButtonElement>('.row button, .film-grid button')||[]);
        const index=choices.indexOf(document.activeElement as HTMLButtonElement);
        const jump=panel==='cinema'?3:1;
        const d=e.code==='ArrowUp'?-jump:e.code==='ArrowDown'?jump:e.code==='ArrowLeft'?-1:e.code==='ArrowRight'?1:0;
        if(d&&choices.length){
          e.preventDefault();
          choices[(index+d+choices.length)%choices.length].focus();
        }
      }
      if(bind!==null){
        e.preventDefault();
        if(e.repeat)return;
        if(!/^(Key[A-Z]|Arrow(Up|Down|Left|Right)|Digit[0-9]|Semicolon|Quote|Slash|Comma|Period|Bracket(Left|Right))$/.test(e.code)||e.code==='KeyR'||e.code==='KeyP'){
          setProblem('Use a letter, arrow or number. R and P are reserved.');return;
        }
        const keys=[...settings.keybinds] as ModSettings['keybinds'];
        const prev=keys.indexOf(e.code);
        if(prev>=0)keys[prev]=keys[bind];
        keys[bind]=e.code;update({keybinds:keys});setBind(null);setProblem('');
      }
    };
    window.addEventListener('keydown',listener);
    return ()=>window.removeEventListener('keydown',listener);
  },[bind,close,settings,update,panel]);
  return <div className="scrim" onClick={e=>{if(e.target===e.currentTarget)close();}}>
    <section ref={box} className={'menu-panel dialog-'+panel} tabIndex={-1} role="dialog" aria-modal={true} aria-label={panel||'Menu'}>
      <button className="close" aria-label="Close" onClick={close}>×</button>
      {panel==='cast'&&<CastPanel {...props}/>}
      {panel==='credits'&&<CreditPanel {...props}/>}
      {panel==='cinema'&&<>
        <div className="eyebrow">Hypocritical &nbsp; / &nbsp; Replay</div>
        <h2>Cutscenes</h2>
        <div className="film-grid">
          {cuts.map(([key,shot],i)=><button key={key} onClick={()=>reel(key)}>
            <Thumbnail art={art} shot={shot}/>
            <span><small>0{i+1}</small>{reels[key].label}</span>
          </button>)}
        </div>
        <div className="film-hint">Space to pause &nbsp; / &nbsp; Esc to return &nbsp; / &nbsp; Full set plays the whole track</div>
      </>}
      {panel==='warning'&&<>
        <div className="eyebrow">Before the show</div>
        <h2>Heads up</h2>
        <p>This song has flashing lights, camera shake, horror imagery and explicit lyrics.</p>
        <div className="controls-hint">
          {settings.keybinds.map((k,i)=><div key={i}><strong>{formatKeyCode(k)}</strong>{labels[i]}</div>)}
        </div>
        <p><b>Hold long notes. Skip gold crowns.</b> &nbsp; Space pauses. R retries.</p>
        <div className="row">
          <button className="primary" onClick={()=>accept(false)}>Continue</button>
          <button className="minor" onClick={()=>accept(true)}>Reduce effects</button>
        </div>
      </>}
      {panel==='options'&&<>
        <h2>Options</h2>
        <div className="options-grid">
          <section>
            <div className="eyebrow">Controls</div>
            <div className="row presets">{Object.keys(KEYBIND_PRESETS).map(name=><button key={name}
              className={settings.keybinds.join()===KEYBIND_PRESETS[name].join()?'selected':''}
              onClick={()=>{setBind(null);update({keybinds:KEYBIND_PRESETS[name]});}}>{name}</button>)}</div>
            <div className="bindings">{settings.keybinds.map((key,i)=><button key={i} className={bind===i?'selected':''}
              onClick={()=>setBind(i)}>{labels[i]}<strong>{bind===i?'…':formatKeyCode(key)}</strong></button>)}</div>
            <div className="option-help">{problem||(bind!==null?'Press a key or Esc to cancel':'Select a key to change it.')}</div>
            <label className="slider">Volume <b>{Math.round(settings.volume*100)}%</b>
              <input type="range" min="0" max="100" value={Math.round(settings.volume*100)}
              onChange={e=>update({volume:Number(e.target.value)/100})}/></label>
            <label className="slider">Input offset <b>{settings.offsetMs} ms</b>
              <input type="range" min="-150" max="150" step="5" value={settings.offsetMs}
              onChange={e=>update({offsetMs:Number(e.target.value)})}/></label>
            <div className="option-help">Positive offset compensates for late inputs.</div>
          </section>
          <section>
            <div className="eyebrow">Playfield</div>
            {switches.map(([field,label])=><button className="switch" role="switch" aria-checked={settings[field]} key={field}
               onClick={()=>update({[field]:!settings[field]})}>{label}<strong>{settings[field]?'On':'Off'}</strong></button>)}
          </section>
        </div>
        <button className="primary" onClick={close}>Done</button>
      </>}
    </section>
  </div>;
}
