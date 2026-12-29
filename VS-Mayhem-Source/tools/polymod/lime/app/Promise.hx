package lime.app; class Promise<T> { public var future:Future<T>; public function new(){} public function complete(v:T):Void {} public function error(e:Dynamic):Void{} }
