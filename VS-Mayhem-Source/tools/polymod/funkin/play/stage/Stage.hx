package funkin.play.stage;
class Prop {
  public var alpha:Float=1.0;
  public var anim:String="";
  public var y:Float=0;
  public var characterId:String="";
  public function new(){}
  public function playAnimation(name:String,?replay:Bool=false,?force:Bool=false) anim=name;
  public function configure(o:Dynamic) characterId=o.id;
}
class Stage {
  public static var _isHScriptedClass=true;
  public var id:String;
  public var props:Map<String,Prop>=[];
  public function new(id:String){
    this.id=id;
    for(n in ["fallingGold","beast","blackout","insert","inferno","breach","dad","bf","gf"])props.set(n,new Prop());
  }
  public function getNamedProp(n:String) return props.get(n);
  public function getBoyfriend() return props.get("bf");
  public function getDad() return props.get("dad");
  public function getGirlfriend() return props.get("gf");
  public function onUpdate(e:Dynamic){}
  public function __super_onUpdate(e:Dynamic){}
  public function __super_onNoteHit(e:Dynamic){}
  public function __super_onSongRetry(e:Dynamic){}
  public function __super_onSongEnd(e:Dynamic){}
  public function onSongEnd(e:Dynamic){}
  public function onSongRetry(e:Dynamic){}
  public function onNoteHit(e:Dynamic){}
}
