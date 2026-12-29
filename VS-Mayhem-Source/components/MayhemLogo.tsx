'use client';

import {useEffect,useRef} from 'react';
import type {Art} from '@/lib/assets';

export function MayhemLogo({art}:{art:Art}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c=ref.current?.getContext('2d');
    if(!c)return;
    c.clearRect(0,0,1200,582);
    c.drawImage(art.logo,0,162,1536,745,0,0,1200,582);
  },[art]);
  return <canvas className="wordmark" ref={ref} width={1200} height={582} role="img" aria-label="VS. Mayhem"/>;
}
