/** Sprite registration and exposure sheets. A cel is [left, top, right, bottom,
 * pivot X, pivot Y] in source pixels, followed by the mic jack or left pupil. */
import type { Dir } from './art/ink';
import { cycle } from './art/ink';

export const CEL_FILES = ['frontman','pickup','giant','contact','impact','recoil','tumble'] as const;
export type CelFile = typeof CEL_FILES[number];
type Cel = [CelFile, number, number, number, number, number, number, number, number];
const poses = {
  idle:   ['frontman', 51, 6,330,505,192,499, 58,337],
  left:   ['frontman',404,10,742,504,577,498,507,228],
  down:   ['frontman',782,90,1149,504,943,498,986,338],
  up:     ['frontman',1198, 1,1506,506,1356,500,1311,178],
  right:  ['frontman',19,558,397,1020,178,1014,237,798],
  laugh:  ['frontman',434,519,726,1021,585,1015,441,849],
  tip:    ['frontman',804,531,1118,1022,965,1016,812,839],
  spin:   ['frontman',1197,524,1499,1021,1348,1015,1296,662],
  nod:    ['pickup',48,27,328,500,193,494,58,329],
  step:   ['pickup',405,11,707,500,568,494,413,335],
  chest:  ['pickup',784,11,1070,501,929,495,904,280],
  ready:  ['pickup',1178,11,1475,501,1322,495,1314,229],
  reach:  ['pickup',792,524,1083,1018,939,1012,809,856],
  turn:   ['pickup',1172,541,1480,1016,1325,1010,1186,863],
  tense:  ['recoil',12,61,499,497,256,492,311,265],
  exhale: ['recoil',526,8,1004,491,769,488,849,125],
  strike: ['recoil',1014,8,1527,495,1311,490,1359,115],
  glare:  ['recoil',22,525,469,1009,242,1004,305,731],
  lift:   ['recoil',544,486,975,1012,761,1007,773,796],
  crush:  ['recoil',1034,554,1518,1008,1278,1003,1290,791],
  rest:   ['giant',3,15,456,494,237,489,319,190],
  rake:   ['giant',456,8,1011,477,791,472,923,153],
  smash:  ['giant',1028,52,1533,499,1280,494,1281,265],
  howl:   ['giant',17,505,451,1015,235,1010,230,563],
  snatch: ['giant',464,518,1053,998,697,993,731,685],
  signal: ['giant',1028,497,1528,1017,1293,1012,1288,688],
} satisfies Record<string,Cel>;
export const cuts = poses;
export type Pose = keyof typeof poses;
export type CastImages = Partial<Record<CelFile,CanvasImageSource>>;
type Context = CanvasRenderingContext2D;
export const laneM:Pose[]=['left','down','up','right'];
export const laneG:Pose[]=['rake','smash','howl','snatch'];

// Two of the giant's fingers overhang the column gutter at different heights.
// Sample from the corresponding side of the gutter, without resculpting the art.
export function cel(c:Context, images:CastImages, pose:Pose, x=0,y=0) {
  const [name,l,t,r,b,ax,ay]=poses[pose], sheet=images[name];
  if(!sheet)return;
  const draw=(left:number,top:number,right:number,bottom:number)=>{
    c.drawImage(sheet,left,top,right-left,bottom-top,x+left-ax,y+top-ay,right-left,bottom-top);
  };
  if (pose==='snatch' || pose==='signal') {
    const line=849;
    if(pose==='snatch') {draw(l,t,r,line);draw(l,line,1024,b);}
    else {draw(1059,t,r,line);draw(l,line,r,b);}
  } else draw(l,t,r,b);
}

export function phaseOneCel(beat:number,dir:Dir,age:number,length=0):Pose {
  if(dir!==-1 && age>=0 && age<Math.max(280,length+35)){
    if(age<38 && dir!==1)return 'ready';
    return laneM[dir];
  }
  if(dir!==-1 && age>=0 && age<Math.max(280,length+35)+112)return 'chest';
  const beatIndex=cycle(beat);
  if(beatIndex<.16)return 'nod';
  if(beatIndex<.29||beatIndex>.84)return 'step';
  return 'idle';
}
export function phaseTwoCel(beat:number,dir:Dir,age:number,length=0):Pose {
  if (dir!==-1 && age>=0 && age<Math.max(340,length+70)) {
    if(age<52)return dir===2?'exhale':dir===3?'strike':'tense';
    if(age>252 && !length)return dir===1?'tense':dir===2?'exhale':'rest';
    return laneG[dir];
  }
  return cycle(beat*.5)<.17?'tense':'rest';
}

export type Exposures = Record<string,Pose[]>;
/** Indexed exposures also drive the two Sparrow atlases in the native mod. */
export const humanClips:Exposures = {
  idle:['nod','nod','step','step','idle','idle','idle','idle','idle','idle','idle','step','step','nod'],
  ...Object.fromEntries(laneM.map((pose,i)=>['sing'+['LEFT','DOWN','UP','RIGHT'][i],['ready',pose,pose,pose,pose,pose,pose,pose]])) as Exposures,
  laugh:['idle','step','laugh','laugh','laugh','laugh','nod','nod','laugh','laugh','laugh','laugh','step','idle'],
  adjust:['step','reach','reach','reach','tip','tip','tip','tip','tip','tip','reach','reach','step','idle'],
  flourish:['nod','chest','chest','spin','spin','spin','spin','ready','ready','chest','chest','idle'],
  transform:['idle','reach','reach','reach','tip','tip','tip','turn','turn','turn','turn','turn'],
};
export const giantClips:Exposures = {
  idle:['tense','tense','tense','rest','rest','rest','rest','rest','rest','rest','rest','rest','rest','rest'],
  singLEFT:['tense','rake','rake','rake','rake','rake','rest'],
  singDOWN:['tense','smash','smash','smash','smash','smash','tense'],
  singUP:['exhale','howl','howl','howl','howl','howl','exhale'],
  singRIGHT:['strike','snatch','snatch','snatch','snatch','snatch','rest'],
  warning:['tense','signal','signal','signal','signal','signal','signal','signal','signal','signal','signal','signal'],
  raise:['glare','glare','glare','glare','glare','glare','lift','lift','lift','lift','lift','lift'],
  slam:['crush'],stare:['glare'],strike:['strike'],rear:['lift'],emerge:['tense','rest','rest','exhale','exhale','howl','howl','howl']
};
