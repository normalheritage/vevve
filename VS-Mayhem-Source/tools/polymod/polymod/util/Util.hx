package polymod.util;
import polymod.hscript._internal.Expr.ClassDecl;
class Util {
  public static function getFullClassName(clsDecl:ClassDecl):String return (clsDecl.pkg != null ? (clsDecl.pkg.join(".") + ".") : "") + clsDecl.name;
  public static function getTypeNameOf(obj:Dynamic):String return Std.string(Type.getClass(obj));
}
