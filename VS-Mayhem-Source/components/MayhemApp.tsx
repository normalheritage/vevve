'use client';
import {useEffect,useState,useRef,useCallback} from 'react';
import {type Attempt,PerformanceRun,type Summary} from '@/lib/performance';
import {loadArt,type Art} from '@/lib/assets';
import {type Cast,type CastFiles,castFrom,localCast,collectCast} from '@/lib/characters';
import {DEFAULT_SETTINGS,type ModSettings,type Difficulty,DIFFICULTY_CONFIGS} from '@/lib/engine';
import {Soundtrack} from '@/lib/audio';
import {GameplayStage} from './GameplayStage';
import {Modals} from './Modals';
import {TitleScreen,type Menu,type Panel} from './TitleScreen';

const getSetting=<T,>(key:string,fallback:T):T=>{
  try{const data=localStorage.getItem('mayhem.v3.'+key);if(data)return JSON.parse(data) as T;}catch{}
  return fallback;
};
const storeSetting=(key:string,value:unknown)=>{
  try{localStorage.setItem('mayhem.v3.'+key,JSON.stringify(value));}catch{}
};
const defaults={normal:0,hard:0,'fuck you':0};
const reduced={reducedCameraShake:true,reducedFlashing:true,reducedBackgroundEffects:true,reducedChromatic:true};
export function MayhemApp(){
  const [art,setArt]=useState<Art|null>(null);
  const [settings,setSettings]=useState<ModSettings>(DEFAULT_SETTINGS);
  const [difficulty,setDifficulty]=useState<Difficulty>('normal');
  const [scores,setScores]=useState(defaults);
  const [panel,setPanel]=useState<Panel>(null);
  const [take,setTake]=useState(0);
  const [run,setRun]=useState<PerformanceRun|null>(null);
  const [cast,setCast]=useState<Cast>({});
  const [sound,setSound]=useState<Soundtrack|null>(null);
  const [error,setError]=useState('');
  const files=useRef<CastFiles>({});
  const version=useRef(0);
  const active=useRef<PerformanceRun|null>(null);
  const pending=useRef<Attempt|null>(null);
  const box=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const layout=()=>{
      const scale=Math.min(window.innerWidth/1280,window.innerHeight/720);
      box.current?.style.setProperty('--scale',String(scale));
    };
    window.addEventListener('resize',layout);layout();
    const less=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const initial={...DEFAULT_SETTINGS,...(less?reduced:{}),...getSetting('options',{})};
    const level=getSetting<Difficulty>('difficulty','normal');
    const snd=new Soundtrack();
    snd.setVolume(initial.volume);
    let live=true;
    const restore=version.current;
    localCast().then(async dict=>{
      const result=await castFrom(dict);
      if(live&&version.current===restore){
        files.current=dict;setCast(result);
      }
    }).catch(()=>{});
    loadArt().then(a=>{
      if(!live)return;
      setArt(a);setSound(snd);setSettings(initial);
      setScores({...defaults,...getSetting('scores',{})});
      if(Object.hasOwn(DIFFICULTY_CONFIGS,level))setDifficulty(level);
    }).catch(err=>{if(live)setError(err.message);});
    return ()=>{window.removeEventListener('resize',layout);live=false;snd.dispose();};
  },[]);
  const update=useCallback((patch:Partial<ModSettings>)=>{
    const s={...settings,...patch};
    setSettings(s);storeSetting('options',s);sound?.setVolume(s.volume);
  },[settings,sound]);
  const change=(d:Difficulty)=>{storeSetting('difficulty',d);setDifficulty(d);};
  const launch=(attempt:Attempt,opts:ModSettings=settings)=>{
    if(!sound)return;
    if(!opts.photosensitivityAccepted){pending.current=attempt;setPanel('warning');return;}
    const game=new PerformanceRun(attempt,opts);
    active.current=game;
    setError('');setTake(v=>v+1);setRun(game);setPanel(null);
    sound.setVolume(opts.volume);
    sound.play(game.start).catch(err=>{
      if(active.current!==game)return;
      setError('Audio could not start. '+(err?.message||'Try again.'));
      setRun(null);active.current=null;
    });
  };
  const back=useCallback(()=>{
    const prior=active.current;
    active.current=null;sound?.pause();setRun(null);setPanel(prior?.reel?'cinema':null);
  },[sound]);
  const finish=useCallback((s:Summary)=>{
    const game=active.current;
    if(!game||game.reel||s.practice||s.result!=='victory')return;
    const d=game.difficulty;
    setScores(last=>{
      const next={...last,[d]:Math.max(last[d],s.score)};
      storeSetting('scores',next);
      return next;
    });
  },[]);
  const close=useCallback(()=>{
    setPanel(pending.current?.reel?'cinema':null);pending.current=null;
  },[]);
  const accept=(safer:boolean)=>{
    const patch={photosensitivityAccepted:true,...(safer?reduced:{})};
    update(patch);
    const a=pending.current;pending.current=null;
    if(a)launch(a,{...settings,...patch});
  };
  const menu=(name:Menu)=>{
    if(name==='play')launch({difficulty});
    else setPanel(name);
  };
  const read=async(input:File[])=>{
    const rev=++version.current;
    const found=await collectCast(input);
    const saved={...files.current,...found};
    // Treat a complete new GF atlas as a replacement, even when the user
    // switches from the old XML format to the layered Animate one.
    if(found['animation.json']&&found['spritemap1.json']&&found['spritemap1.png']){
      delete saved['gf_assets.png'];delete saved['gf_assets.xml'];
    }else if(found['gf_assets.png']&&found['gf_assets.xml']){
      delete saved['animation.json'];delete saved['spritemap1.json'];delete saved['spritemap1.png'];
    }
    const actors=await castFrom(saved);
    if(rev!==version.current)return '';
    if(!actors.bf&&!actors.gf){
      files.current=saved;
      return 'Part of the set loaded. Select the matching PNG and animation files too.';
    }
    files.current=saved;setCast(actors);
    try{
      await localCast(saved);
      return actors.bf&&actors.gf?'Both characters are ready. Saved in this browser.':
        'One character loaded. Add the other files when ready.';
    }catch{return 'Loaded for this session. Browser storage is unavailable.';}
  };
  const clear=()=>{
    version.current++;files.current={};setCast({});void localCast({}).catch(()=>{});
  };
  return <main className="shell">
    <div ref={box} className="game" data-page={run?(run.reel?'film':'playing'):(panel||'title')}>
      {!art||!sound?<section className="loader"><strong>VS. MAYHEM</strong><span>{error||'Loading the rooftop…'}</span>
        {error&&<button className="minor" onClick={()=>location.reload()}>Reload</button>}</section>:
        run?<GameplayStage key={take} run={run} art={art} sound={sound} cast={cast} back={back} finish={finish}
          restart={from=>launch({difficulty:run.difficulty,reel:run.reel,from:from??run.from})}/>:
        <>
          <TitleScreen art={art} cast={cast} settings={settings} difficulty={difficulty} best={scores[difficulty]} change={change} open={menu} blocked={!!panel}/>
          {!!panel&&<Modals panel={panel} art={art} cast={cast} settings={settings} update={update} close={close}
            accept={accept} importCast={read} removeCast={clear} reel={reel=>launch({difficulty,reel})}/>}
          {error&&<button className="error" role="alert" onClick={()=>setError('')}>{error} ×</button>}
        </>}
    </div>
  </main>;
}
