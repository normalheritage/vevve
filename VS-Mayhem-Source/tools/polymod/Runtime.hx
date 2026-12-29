// Test harness only. Executes the packaged HScript with game objects replaced by fixtures.
import polymod.hscript._internal.Interp;
import polymod.hscript._internal.PolymodScriptClass;
import funkin.play.PlayState;
import funkin.Conductor;
import funkin.play.stage.Stage;
import funkin.play.notes.notekind.NoteKind;
@:access(polymod.hscript._internal.Interp)
@:access(polymod.hscript._internal.PolymodScriptClass)
class Runtime {
 static function main(){
  trace(Stage);trace(NoteKind);trace(Conductor);trace(PlayState);
  PolymodScriptClass.defaultImports.set("Math",Math);
  PolymodScriptClass.defaultImports.set("FlxG",flixel.FlxG);
  for(file in Sys.args()){
    PolymodScriptClass.registerScriptClassByString(sys.io.File.getContent(file),file);
  }
  trace(PolymodScriptClass.listScriptClasses());
  var stage = new PolymodScriptClass(Interp.findScriptClassDescriptor("MayhemRooftop"),["unknown"]);
  var crown = new PolymodScriptClass(Interp.findScriptClassDescriptor("MayhemCrown"),["unknown"]);
  var root:Stage=stage.superClass;
  var game:Dynamic={currentDifficulty:"hard",stageZoom:1.0,currentStage:root,camHUD:{alpha:1.0},iconP2:new Prop(),cameraFollowPoint:{x:0.,y:0.},currentCameraZoom:1.,health:1.,isBotPlayMode:false,isPracticeMode:false,isInCutscene:false,disableKeys:false};
  PlayState.instance=game;

  function test(cond:Bool,label:String){ if(!cond) throw "Test failed: "+label; }
  function run(at:Int){
    Conductor.instance.songPosition=at;
    stage.callFunction("onUpdate",[{}]);
  }
  var beam=root.getNamedProp('beast');
  var film=root.getNamedProp('insert');
  function shot(t:Int,anim:String){
    run(t);test(anim==""?film.alpha==0:film.alpha==1&&film.anim==anim,"shot "+anim+" at "+t);
  }
  test(root.id=="mayhem-rooftop","stage id");
  var kind:NoteKind=crown.superClass;
  test(!kind.scoreable && kind.noanim && kind.noteKind=="mayhem-crown" && kind.noteStyleId=="mayhem-crown","kind");
  for(d in ["easy","normal","hard"]){
    game.currentDifficulty=d;
    stage.callFunction("onSongRetry",[{}]);
    run(-1242);
    test(game.camHUD.alpha==1 && game.iconP2.characterId=="mayhem" && beam.alpha==0 && root.getDad().alpha==1,"restart reset");
    run(0);test(game.camHUD.alpha==0,"opening");
    shot(700,'mic');shot(1800,'');shot(2475,'frontman');shot(3690,'');
    run(5100);test(game.camHUD.alpha==1,"heads up display");
    game.health=1.;
    stage.callFunction("onNoteHit",[{note:{noteData:{kind:null,data:4,time:6700}}}]);test(game.health==1.,"no early drain");
    run(149400);run(150100);test(root.getDad().anim=="transform" && root.getGirlfriend().anim=="scared","transform");
    shot(151025,"crown");run(151900);test(root.getNamedProp("blackout").alpha==1,"blackout");
    shot(152700,"eyes");shot(154260,"claw");shot(155660,"");
    test(game.iconP2.characterId=="mayhem-giant" && beam.anim=="emerge" && beam.alpha==1 && root.getDad().alpha==0,"emergence");
    run(156320);test(beam.anim=="singUP","howl");
    run(157000);test(game.camHUD.alpha==1,"hud return");
    var dir=["singLEFT","singDOWN","singUP","singRIGHT"];
    for(i in 0...4) {
      stage.callFunction("onNoteHit",[{note:{noteData:{kind:null,data:4+i,time:158500+200*i}}}]);
      test(beam.anim==dir[i],"beast sings"+i);
    }
    test(game.health<1.0 && game.health>0.35,"drain");
    for(i in 0...80) stage.callFunction("onNoteHit",[{note:{noteData:{kind:null,data:4,time:216000}}}]);
    test(game.health==0.08,"drain floor");
    var when=d=="easy"?171346:d=="normal"?177573:166818;
    run(when-1180); run(when-1130); test(beam.anim=="warning","crown warning");
    game.health=1.;
    var canceled=false;
    var miss={note:{handledMiss:false,visible:true},cancel:function(){canceled=true;}};
    crown.callFunction("onNoteMiss",[miss]);
    test(canceled && miss.note.handledMiss && !miss.note.visible && game.health==1.0,"crown avoided");
    var hit={doesNotesplash:true};
    crown.callFunction("onNoteHit",[hit]);
    test(Math.abs(game.health-(d=="easy"?0.58:d=="normal"?0.15:0.))<0.0001 && !hit.doesNotesplash,"damage");
    if(d=="hard"){
       stage.callFunction("onNoteHit",[{note:{noteData:{kind:"mayhem-crown",data:3,time:when}}}]);
       test(game.isInCutscene && game.disableKeys,"fatal entrance");
       for(i in 0...150){
         stage.callFunction("onUpdate",[{elapsed:1.0/60.0}]);
         if(i==42)test(film.anim=="fists","raise on loss");
         if(i==77)test(film.anim=="impact","loss impact");
         if(i==123)test(root.getNamedProp("fallingGold").alpha>0.4,"loss crown");
       }
       test(!game.disableKeys && !game.isInCutscene && game.health==0.,"returns control for retry");
    }
    game.health=1.;
    run(231902);test(beam.anim=="raise","raise");shot(232525,"fists");shot(233600,"impact");
    test(beam.anim=="slam","slam");shot(234565,"");test(root.getNamedProp("fallingGold").anim=="tumble","fall");shot(234800,"aftermath");
    stage.callFunction("onSongEnd",[{}]);test(game.camHUD.alpha==1,"outro");
    Sys.println(d+" passed (positions, 8 shots, HUD, cast, notes, hazards, ending and retry)");
  }
 }
}
