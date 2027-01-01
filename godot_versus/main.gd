extends Node
# Chọn game theo tham số ?g=climb|siege trên web, hoặc `-- siege` khi chạy bằng dòng lệnh.

const GAMES := {
	"climb": preload("res://climb.gd"),
	"siege": preload("res://siege.gd"),
}


func _ready() -> void:
	var id := "climb"
	if OS.has_feature("web"):
		id = str(JavaScriptBridge.eval("new URLSearchParams(location.search).get('g') || 'climb'"))
	else:
		var args := OS.get_cmdline_user_args()
		if args.size() > 0:
			id = args[0]
	if not GAMES.has(id):
		id = "climb"
	var game := Node2D.new()
	game.set_script(GAMES[id])
	add_child(game)
