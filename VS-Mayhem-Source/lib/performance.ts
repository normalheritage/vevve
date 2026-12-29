import {buildHypocriticalChart} from './charts';
import {type Cue,idle} from './art/ink';
import {type ChartNote,type Difficulty,type Direction,type Judgment,
  type ModSettings, JUDGMENT_SCORES, HEALTH_START, HEALTH_MAX, SAFE_ZONE_OFFSET_MS,
  SONG_BEAT_OFFSET_MS, SONG_BPM, applyPhase2HealthDrain, applyCrownNoteHit,
  DIFFICULTY_CONFIGS, calculateKadeAccuracy, calculateKadeRank, judgeTimingMs} from './engine';
import {reels,type Reel} from './sequence';

export type Result='health'|'crown'|'victory';
export interface LastNote {dir:Direction;time:number;length:number;miss?:boolean}
export interface Marks { sick:number;good:number;bad:number;shit:number;miss:number }
export type Attempt={difficulty:Difficulty;reel?:Reel;from?:number};
export const beatAt=(ms:number)=>(ms-SONG_BEAT_OFFSET_MS)*SONG_BPM/60000;
export function cueAt(note:LastNote|null,ms:number):Cue{
  const beat=beatAt(ms);
  if (!note || ms<note.time)return idle(beat);
  return {dir:note.dir,age:ms-note.time,beat,length:note.length,miss:note.miss};
}
export const files={normal:buildHypocriticalChart('normal'),hard:buildHypocriticalChart('hard'),'fuck you':buildHypocriticalChart('fuck you')};
const later=(a:ChartNote[],time:number)=>{
  let l=0,h=a.length;
  while(l<h){const m=(l+h)>>>1;if(a[m].timeMs<time)l=m+1;else h=m;}
  return l;
};
const hit=(n:ChartNote,at:number,miss=false):LastNote=>({dir:n.lane,time:at,length:miss?0:n.sustainMs,miss});
const hitState={SICK:'sick',GOOD:'good',BAD:'bad',SHIT:'shit',MISS:'miss'} as const;

export class PerformanceRun {
  chart:ChartNote[];
  // 0 waiting, 1 struck, 2 missed, 3 avoided, 4 sustaining
  state:Uint8Array;
  held=[false,false,false,false];
  holds=[-1,-1,-1,-1];
  presses=[-999,-999,-999,-999];
  flashes=[-999,-999,-999,-999];
  rivalFlashes=[-999,-999,-999,-999];
  missed=[-999,-999,-999,-999];
  player:LastNote|null=null;
  rival:LastNote|null=null;
  marks:Marks={sick:0,good:0,bad:0,shit:0,miss:0};
  health=HEALTH_START;
  score=0;combo=0;bestCombo=0;hazards=0;clearedHolds=0;
  judgment:Judgment|'CROWN'|null=null;
  judgedAt=-999;
  delta=0;
  result:Result|null=null;
  start:number;
  from:number;
  t=0;
  keyTime=0;
  cursor=0;
  earliest=0;
  warningTimes:number[];
  difficulty:Difficulty;
  reel?:Reel;
  lastDamage=-9999;
  viewOnly:boolean;
  constructor(attempt:Attempt,public settings:ModSettings){
    this.difficulty=attempt.difficulty;
    this.chart=files[this.difficulty];
    this.reel=attempt.reel;
    this.viewOnly=!!this.reel;
    this.start=this.reel?reels[this.reel].start:attempt.from||0;
    this.from=this.start;
    this.t=this.keyTime=this.start;
    this.state=new Uint8Array(this.chart.length);
    this.cursor=this.earliest=later(this.chart,this.start);
    this.state.fill(3,0,this.cursor);
    this.warningTimes=this.chart.filter(n=>n.kind==='crown').map(n=>n.timeMs);
  }
  get accuracy(){return calculateKadeAccuracy(this.marks);}
  get rank(){return calculateKadeRank(this.accuracy,this.marks.miss);}
  get practice(){return this.settings.practice || this.from>0;}
  get warning(){
    if (this.reel==='crown')return 177573-this.t;
    const next=this.warningTimes.find(a=>a>this.t-140);
    return next===undefined?Infinity:next-this.t;
  }
  get config(){return DIFFICULTY_CONFIGS[this.difficulty];}
  get ending(){return this.reel?reels[this.reel].end:reels.full.end;}
  get cues(){
    return {t:this.t,film:this.viewOnly,player:cueAt(this.player,this.keyTime),enemy:cueAt(this.rival,this.t),
      warning:this.warning,hurt:this.t-this.lastDamage};
  }
  get forcedLoss(){
    if(this.reel==='crown'&&this.t>=177573)return {reason:'crown' as const,elapsed:this.t-177573};
    if(this.reel==='health'&&this.t>=37780)return {reason:'health' as const,elapsed:this.t-37780};
    return null;
  }
  private damage(n:ChartNote,at:number,crown=false){
    this.combo=0;this.lastDamage=this.t;this.missed[n.lane]=at;
    this.judgment=crown?'CROWN':'MISS';this.judgedAt=at;
    this.score+=JUDGMENT_SCORES.MISS;this.marks.miss++;
    this.player=hit(n,at,true);
    if(crown){this.hazards++;this.health=applyCrownNoteHit(this.health,this.difficulty).health;}
    else this.health=Math.max(0,this.health-this.config.missDamage);
    if(this.health<=0){
      if(this.practice)this.health=.08;
      else this.result=crown?'crown':'health';
    }
  }
  private strike(i:number,at:number,judgment:Judgment){
    const n=this.chart[i],key=n.lane;
    if(n.kind==='crown'){this.state[i]=2;this.damage(n,at,true);return;}
    this.state[i]=1;this.flashes[key]=at;
    this.player=hit(n,at);
    this.judgment=judgment;this.judgedAt=at;this.delta=at-n.timeMs;
    this.marks[hitState[judgment]]++;this.score+=JUDGMENT_SCORES[judgment];
    this.combo=judgment==='SHIT'?0:this.combo+1;
    this.bestCombo=Math.max(this.combo,this.bestCombo);
    const heal=judgment==='SICK'?1:judgment==='GOOD'?.7:judgment==='BAD'?.25:0;
    this.health=Math.min(HEALTH_MAX,this.health+this.config.hitHeal*heal);
    if(n.sustainMs>0){
      this.holds[key]=i;this.state[i]=4;
    }
  }
  private resolveHolds(at:number,release=-1){
    for(let lane=0;lane<4;lane++){
      const index=this.holds[lane];
      if(index<0)continue;
      const n=this.chart[index],remaining=n.timeMs+n.sustainMs-at;
      if(remaining<=0 || (lane===release && remaining<=85)){
        this.state[index]=1;this.holds[lane]=-1;this.clearedHolds++;
        this.score+=Math.round(n.sustainMs/100)*10;
        this.health=Math.min(HEALTH_MAX,this.health+this.config.hitHeal*.32);
      }else if(lane===release){
        this.state[index]=2;this.holds[lane]=-1;this.damage(n,at);
      }
    }
  }
  /** Called from keydown as well as requestAnimationFrame. A key is sampled
   * against the audio position at the event, never the previous video frame. */
  advance(audioMs:number){
    if(this.result)return;
    const raw=Math.max(this.t,audioMs);
    this.t=raw;
    const t=this.keyTime=raw-(this.viewOnly?0:this.settings.offsetMs);
    this.resolveHolds(t);
    // Input calibration belongs to the player. Keep the opponent poses and
    // the drain on the recording's own clock even with a negative offset.
    while(this.cursor<this.chart.length && this.chart[this.cursor].timeMs<=raw){
      const i=this.cursor++,n=this.chart[i];
      if(this.state[i]!==0)continue;
      if(!n.mustHit){
        this.state[i]=1;this.rival=hit(n,n.timeMs);
        this.rivalFlashes[n.lane]=n.timeMs;
        if(!this.viewOnly)this.health=applyPhase2HealthDrain(this.health,this.difficulty,n.timeMs);
      }else if(this.viewOnly){
        if(n.kind==='crown'){this.state[i]=3;continue;}
        this.strike(i,n.timeMs,'SICK');
        this.resolveHolds(t);
      }
    }
    // Preserve pending player notes through the late window even when the
    // conductor cursor is already into the following beat.
    while(this.earliest<this.chart.length && this.chart[this.earliest].timeMs<t-SAFE_ZONE_OFFSET_MS){
      const i=this.earliest++,n=this.chart[i];
      if(this.state[i]!==0||!n.mustHit)continue;
      if(n.kind==='crown'){this.state[i]=3;continue;}
      this.state[i]=2;this.damage(n,n.timeMs+SAFE_ZONE_OFFSET_MS);
      if(this.result)return;
    }
    if(raw>=this.ending-5)this.result='victory';
  }
  down(lane:Direction,audioMs:number){
    if(this.result||this.viewOnly||this.held[lane])return;
    this.advance(audioMs);
    if(this.result)return;
    const t=this.keyTime;
    this.held[lane]=true;this.presses[lane]=t;
    let target=-1, distance=Infinity;
    for(let i=this.earliest;i<this.chart.length;i++){
      const n=this.chart[i],dt=n.timeMs-t;
      if(dt>SAFE_ZONE_OFFSET_MS)break;
      if(!n.mustHit||n.lane!==lane||this.state[i])continue;
      if(Math.abs(dt)<distance){target=i;distance=Math.abs(dt);}
    }
    if(target>=0){
      const grade=judgeTimingMs(distance);
      if(grade)this.strike(target,t,grade);
    }
  }
  up(lane:Direction,audioMs:number){
    if(this.viewOnly||this.result)return;
    this.advance(audioMs);this.held[lane]=false;
    if(!this.result)this.resolveHolds(this.keyTime,lane);
  }
  forgetKeys(){this.held.fill(false);}
  firstVisible(ms:number){return later(this.chart,ms);}
  snapshot(){
    const skipped=this.chart.reduce((n,note,i)=>n+Number(note.kind==='crown'&&note.timeMs>=this.from&&this.state[i]===3),0);
    return {rank:this.rank,score:this.score,combo:this.bestCombo,accuracy:this.accuracy,
      misses:this.marks.miss,counts:{...this.marks},crowns:this.hazards,holds:this.clearedHolds,
      skipped,crownsSeen:skipped+this.hazards,
      practice:this.practice,t:this.t,result:this.result||'victory' as Result};
  }
}
export type Summary=ReturnType<PerformanceRun['snapshot']>;
