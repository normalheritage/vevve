import {useSyncExternalStore} from 'react';

const media=()=>window.matchMedia('(max-width: 767px)');
function watch(onChange:()=>void){
  const query=media();
  query.addEventListener('change',onChange);
  return ()=>query.removeEventListener('change',onChange);
}
export function useIsMobile() {
  return useSyncExternalStore(watch,()=>media().matches,()=>false);
}
