import {CEL_FILES,type CastImages} from './cels';
import { loadImage } from './characters';
import type {Backdrops} from './art/effects';

export interface Art extends Backdrops {
  cels:CastImages; breach:CanvasImageSource; crown:CanvasImageSource; heads:CanvasImageSource; logo:CanvasImageSource;
}
declare global {
  interface Window { __mayhemFiles?: Record<string,string> }
}
export const asset=(name:string)=>typeof window==='undefined'?name:window.__mayhemFiles?.[name]||name;
export const imagePaths={
  night:'/images/rooftop_phase1.jpg',blaze:'/images/rooftop_phase2.jpg',
  breach:'/cels/breach.png',crown:'/images/crown_emblem.png',heads:'/cels/icons.png',logo:'/cels/logo.png'
};
export async function readArt<T extends CanvasImageSource>(read:(url:string)=>Promise<T>) {
  const parts=[...CEL_FILES.map(name=>['cels.'+name,'/cels/'+name+'.png'] as const),...Object.entries(imagePaths)];
  const images=await Promise.all(parts.map(async ([key,url])=>[key,await read(asset(url))] as const));
  const art={cels:{}} as Art;
  for(const [key,image] of images) {
    if(key.startsWith('cels.'))Object.assign(art.cels,{[key.slice(5)]:image});
    else Object.assign(art,{[key]:image});
  }
  return art;
}
let decoded: Promise<Art>|undefined;
export function loadArt() {
  if (!decoded) decoded=readArt(loadImage).catch(e=>{decoded=undefined;throw e;});
  return decoded;
}
