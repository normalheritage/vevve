import {DEFAULT_AUDIO_URL} from './engine';
import {asset} from './assets';

/** One clock for drawing, notes and input. Using the media clock avoids drifting
 * after a decoded frame stalls, a seek, or a window being suspended. */
export class Soundtrack {
  media:HTMLAudioElement;
  constructor() {
    this.media=new Audio();
    this.media.preload='auto';
    this.media.src=asset(DEFAULT_AUDIO_URL);
    this.media.load();
  }
  get ms(){return this.media.currentTime*1000;}
  get ended(){return this.media.ended;}
  setVolume(value:number){this.media.volume=Math.min(1,Math.max(0,value));}
  play(startMs?:number){
    if(startMs!==undefined) this.media.currentTime=startMs/1000;
    return this.media.play();
  }
  pause(){this.media.pause();}
  dispose(){
    this.media.pause();
    this.media.removeAttribute('src');
    this.media.load();
  }
}
