extends Node
# Chọn game theo tham số ?g=snake|mahjong|cannon trên web, hoặc `-- snake` khi chạy bằng dòng lệnh.

const GAMES := {
	"snake": preload("res://snake.gd"),
	"mahjong": preload("res://mahjong.gd"),
	"cannon": preload("res://cannon.gd"),
	"quizzy": preload("res://quizzy.gd"),
}


func _ready() -> void:
	var id := "snake"
	if OS.has_feature("web"):
		id = str(JavaScriptBridge.eval("new URLSearchParams(location.search).get('g') || 'snake'"))
	else:
		var args := OS.get_cmdline_user_args()
		if args.size() > 0:
			id = args[0]
	if not GAMES.has(id):
		id = "snake"
	var n := Node2D.new()
	n.set_script(GAMES[id])
	add_child(n)
