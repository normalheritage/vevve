package polymod;
enum ErrorCode {SCRIPT_PARSE_FAILED;SCRIPT_RUNTIME_EXCEPTION;SCRIPTED_CLASS_ALREADY_REGISTERED;SCRIPTED_CLASS_BLACKLISTED_FIELD;SCRIPTED_CLASS_BLACKLISTED_MODULE;SCRIPTED_CLASS_NOT_REGISTERED;SCRIPTED_CLASS_UNRESOLVED_IMPORT;SCRIPT_CLASS_MODULE_NOT_FOUND;SCRIPTED_CLASS_REDUNDANT_IMPORT;SCRIPT_NOT_FOUND;}
enum Step {SCRIPT_RUNTIME; MOD_LOAD; SCRIPT_INIT; }
class Polymod {
 public static var assetLibrary:Dynamic;
 public static function error(ec:ErrorCode,msg:String,?step:Step) { throw msg; }
 public static function debug(msg:String,?step:Step){ }
 public static function warning(ec:ErrorCode,msg:String,?step:Step) { trace(msg); }
}
