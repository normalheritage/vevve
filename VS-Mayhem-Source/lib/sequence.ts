/** Times are in the unmodified recording's clock, including the leading audio.
 * Shared shot numbers are also exported to the V-Slice Sparrow atlas. */
export const shots = [
  { name:'mic',       file:'impact', panel:0 },
  { name:'frontman',  file:'contact',panel:0 },
  { name:'crown',     file:'contact',panel:1 },
  { name:'eyes',      file:'contact',panel:2 },
  { name:'claw',      file:'contact',panel:3 },
  { name:'fists',     file:'impact', panel:1 },
  { name:'impact',    file:'impact', panel:2 },
  { name:'aftermath', file:'impact', panel:3 },
] as const;
export type Shot = (typeof shots)[number]['name'];
export function shotRect(n:number) {
  return [(n%2)*836+4,Math.floor(n/2)*471+4,828,462] as const;
}
export const reels={
  opening:   {label:'Soundcheck',    start:0,      end:5800},
  turn:      {label:'The crown',     start:148300, end:158600},
  collapse:  {label:'Last word',     start:230100, end:235440},
  crown:     {label:'Crown hit',     start:176530, end:179700},
  health:    {label:'Mic down',      start:36800,  end:39950},
  full:      {label:'Full set',      start:0,      end:235440}
} as const;
export type Reel=keyof typeof reels;
export const timing={
  mic:660, firstPose:1790, face:2360, stage:3490,
  turn:150000, close:150710, dark:151795, stare:152360, grip:154065, rise:155595, drop:156300,
  last:231800, lift:232435, slam:233515, silence:234125, fall:234256, crown:234794,
} as const;
