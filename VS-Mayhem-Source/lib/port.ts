import {layouts} from './atlas';
import {timing} from './sequence';
import {SONG_BPM,SONG_BEAT_OFFSET_MS,slugifyDifficulty,type Difficulty} from './engine';
import {toKadeEngineJson} from './charts';
const exposure=(names:string[])=>names.map(name=>'    animation.addByPrefix("'+name+'", "'+name+'_", 24, false);').join('\n');

/** Optional Sparrow/Kade port materials. Neither this kit nor the browser
 * application attempts to redistribute or emulate the engine executable. */
export function portFiles(){
  const out:Record<string,string>={};
  for(const difficulty of ['normal','hard','fuck you'] as Difficulty[]){
    const suffix=difficulty==='normal'?'':'-'+slugifyDifficulty(difficulty);
    out['data/hypocritical/hypocritical'+suffix+'.json']=toKadeEngineJson(difficulty);
  }
  out['data/hypocritical/cues.json']=JSON.stringify({bpm:SONG_BPM,offset:SONG_BEAT_OFFSET_MS,cues:timing},null,2);
  out['source/MayhemSprites.hx']=`package;

import flixel.FlxSprite;
import flixel.graphics.frames.FlxAtlasFrames;
import openfl.utils.Assets;

/** Place the kit's images under assets/images, or supply a different root.
    The same pivot is used by every pose of each character. */
class MayhemSprites extends FlxSprite
{
  public function new(giant:Bool = false, root:String = "assets/images/")
  {
    super();
    var prefix = root + "characters/" + (giant ? "mayhem-giant" : "mayhem");
    frames = FlxAtlasFrames.fromSparrow(Assets.getBitmapData(prefix + ".png"), Assets.getText(prefix + ".xml"));
    antialiasing = true;
    if (giant) {
${exposure(layouts['mayhem-giant'].clips)}
    } else {
${exposure(layouts.mayhem.clips)}
    }
    animation.play("idle");
  }

  public function placeAt(feetX:Float, feetY:Float, zoom:Float = 1):Void
  {
    scale.set(zoom, zoom);
    updateHitbox();
    x = feetX - width * 0.5;
    y = feetY - height + 9 * zoom;
  }
}
`;
  out['source/MayhemShots.hx']=`package;

import flixel.FlxSprite;
import flixel.graphics.frames.FlxAtlasFrames;
import openfl.utils.Assets;

/** Timed inserts. Place over the game camera. Pass Conductor.songPosition
    once per update. The return value tells the parent to hide its HUD. */
class MayhemShots extends FlxSprite
{
  public function new(root:String = "assets/images/")
  {
    super();
    var prefix = root + "mayhem/shots";
    frames = FlxAtlasFrames.fromSparrow(Assets.getBitmapData(prefix + ".png"), Assets.getText(prefix + ".xml"));
${exposure(layouts.shots.clips)}
    animation.play("mic");
    setGraphicSize(1296, 724);
    updateHitbox();
    screenCenter();
    scrollFactor.set(0, 0);
    visible = false;
  }

  public function cue(ms:Float):Bool
  {
    var name = "";
    if (ms >= ${timing.mic} && ms < ${timing.firstPose}) name = "mic";
    if (ms >= ${timing.face} && ms < ${timing.stage}) name = "frontman";
    if (ms >= ${timing.close} && ms < ${timing.dark}) name = "crown";
    if (ms >= ${timing.stare} && ms < ${timing.grip}) name = "eyes";
    if (ms >= ${timing.grip} && ms < ${timing.rise}) name = "claw";
    if (ms >= ${timing.lift} && ms < ${timing.slam}) name = "fists";
    if (ms >= ${timing.slam} && ms < ${timing.silence}) name = "impact";
    if (ms >= ${timing.crown}) name = "aftermath";
    visible = name != "";
    if (visible) animation.play(name);
    return ms < ${timing.stage} || (ms >= ${timing.turn} && ms < ${timing.drop}) || ms >= ${timing.last};
  }
}
`;
  out['README.txt']=[
    'VS. Mayhem / Hypocritical     ·     Sparrow animation and port kit',
    '',
    'This is a resource kit for developers. Use VS-Mayhem.zip to play the native V-Slice mod.',
    'The two character atlases and eight shot inserts use Sparrow PNG + XML.',
    'Every actor frame has the same foot pivot, 9 pixels above the bottom centre.',
    'The example Flixel sprite classes expect images copied to assets/images.',
    '',
    'Kade 1.5.4-format charts use 106 BPM and the original 120 ms beat offset.',
    'The custom fourth value "crown" means an optional hazard. Implement that note type',
    'and apply the provided song-clock cues when integrating with an existing engine.',
    'The timestamps refer to the supplied Hypocritical recording. Use the Inst.ogg',
    'from the separate native download for a local port. The browser export includes',
    'a copy of the original MP3. No base-game character files are included.',
    '',
    'Recording by Methods of Mayhem. Personal use only.'
  ].join('\n');
  return out;
}
