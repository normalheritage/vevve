import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SETTINGS,SONG_DURATION_MS,type Difficulty,type Direction,TRANSFORMATION_END_MS,TRANSFORMATION_START_MS,ENDING_START_MS} from './engine';
import {PerformanceRun,files} from './performance';
import {layouts} from './atlas';
import {hudOpacity} from './art/stage';

const levels=Object.keys(files) as Difficulty[];
function exactPlay(level:Difficulty,offset=0,hitDanger=false,practice=false){
  const run=new PerformanceRun({difficulty:level},{...DEFAULT_SETTINGS,offsetMs:offset,practice});
  const events=run.chart.filter(n=>n.mustHit&&(n.kind==='normal'||hitDanger)).flatMap(n=>[
    {time:n.timeMs+offset,lane:n.lane,down:true},
    {time:n.timeMs+offset+(n.sustainMs||40),lane:n.lane,down:false}]).sort((a,b)=>a.time-b.time);
  let pointer=0;
  for(let t=0;t<=SONG_DURATION_MS+35;t+=35){
    while(events[pointer]?.time<=t){
      const current=events[pointer++];
      if(current.down)run.down(current.lane,current.time);else run.up(current.lane,current.time);
    }
    run.advance(t);
    if(run.result)break;
  }
  return run;
}
for(const level of levels){
  test('Full performance, no missed holds or forced deaths · '+level,()=>{
    for(const offset of [-150,0,150]){
      const run=exactPlay(level,offset);
      const player=run.chart.filter(n=>n.mustHit&&n.kind!=='crown');
      assert.equal(run.result,'victory');
      assert.equal(run.marks.sick,player.length);
      assert.equal(run.marks.miss,0);
      assert.equal(run.clearedHolds,player.filter(n=>n.sustainMs>0).length);
      assert.equal(run.hazards,0);
      assert.equal(run.snapshot().skipped,run.warningTimes.length);
      assert.equal(run.snapshot().crownsSeen,run.warningTimes.length);
      assert.equal(run.rank,'S+');
      assert.equal(run.accuracy,100);
      assert.equal(run.state.filter(n=>n===3).length,run.chart.filter(n=>n.kind==='crown').length);
    }
  });
  test('No hidden key prompts in cutscenes · '+level,()=>{
    const notes=files[level].filter(n=>n.mustHit);
    for(const n of notes){
      assert.equal(hudOpacity(n.timeMs),1);
      assert.equal(hudOpacity(n.timeMs+n.sustainMs+100),1);
      assert.ok(n.timeMs+n.sustainMs<TRANSFORMATION_START_MS-250||n.timeMs>=TRANSFORMATION_END_MS+1400);
    }
    assert.ok(notes[0].timeMs>4400);
    assert.ok(notes.at(-1)!.timeMs<ENDING_START_MS-310);
  });
}
test('No input causes the health ending, one crown on top difficulty causes crown ending',()=>{
  const run=new PerformanceRun({difficulty:'normal'},DEFAULT_SETTINGS);
  for(let t=0;t<60000;t+=40)run.advance(t);
  assert.equal(run.result,'health');
  const bad=exactPlay('fuck you',0,true);
  assert.equal(bad.result,'crown');
  assert.equal(bad.hazards,1);
  assert.equal(bad.snapshot().skipped,0);
  assert.equal(bad.snapshot().crownsSeen,1);
  assert.equal(bad.health,0);
  const practice=exactPlay('fuck you',0,true,true);
  assert.equal(practice.result,'victory');assert.ok(practice.practice);
});
test('Calibration keeps Mayhem on the audio clock',()=>{
  const run=new PerformanceRun({difficulty:'hard'},{...DEFAULT_SETTINGS,offsetMs:-150});
  const first=run.chart.find(n=>!n.mustHit)!;
  run.advance(first.timeMs-82);
  assert.equal(run.rival,null);
  run.advance(first.timeMs);
  assert.equal(run.cues.enemy.age,0);
  assert.equal(run.cues.enemy.dir,first.lane);
});
test('A dropped hold costs one miss, an early release in the grace period clears the note',()=>{
  const target=files.normal.find(n=>n.mustHit&&n.sustainMs>220)!;
  for(const early of [64,175]){
    const run=new PerformanceRun({difficulty:'normal',from:target.timeMs-1},DEFAULT_SETTINGS);
    run.down(target.lane,target.timeMs);
    run.up(target.lane,target.timeMs+target.sustainMs-early);
    assert.equal(run.marks.miss,early===175?1:0);
    assert.equal(run.clearedHolds,early===64?1:0);
    assert.equal(run.holds[target.lane],-1);
  }
});
test('Repeated keydowns cannot double-score, empty-lane presses are safe',()=>{
  const run=new PerformanceRun({difficulty:'normal'},DEFAULT_SETTINGS);
  const head=run.chart.find(n=>n.mustHit)!;
  const ghost=((head.lane+1)%4) as Direction;
  run.down(ghost,2345);run.up(ghost,2512);
  run.down(head.lane,head.timeMs);run.down(head.lane,head.timeMs+7);
  assert.equal(run.score,350);assert.equal(run.combo,1);assert.equal(run.marks.miss,0);
});
test('Exported sing loops have distinct attacks and genuine directional cels',()=>{
  for(const layout of [layouts.mayhem,layouts['mayhem-giant']]){
    const positions=new Set<string>();
    for(const direction of ['LEFT','DOWN','UP','RIGHT']){
      const attack=layout.frames.find(f=>f.includes('sing'+direction+'_0000'))!;
      const held=layout.frames.find(f=>f.includes('sing'+direction+'_0002'))!;
      assert.notEqual(attack.split(' x=')[1],held.split(' x=')[1]);
      positions.add(held.split(' x=')[1]);
    }
    assert.equal(positions.size,4);
  }
});
test('Reel previews start and finish on their own clock without a health loss',()=>{
  for(const reel of ['opening','turn','health','crown','collapse','full'] as const){
    const run=new PerformanceRun({difficulty:'hard',reel},DEFAULT_SETTINGS);
    run.advance(run.ending-32);
    assert.equal(run.result,null);
    run.advance(run.ending);assert.equal(run.result,'victory');assert.equal(run.hazards,0);
  }
});
