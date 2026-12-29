package funkin.play.notes.notekind;
class NoteKind{
  public static var _isHScriptedClass=true;
  public var noteKind:String;
  public var noteStyleId:String;
  public var noanim=false;
  public var scoreable=true;
  public function new(kind:String,?desc:String,?style:String){
    noteKind=kind;noteStyleId=style;
  }
  public function onNoteMiss(e:Dynamic){}
  public function onNoteHit(e:Dynamic){}
}
