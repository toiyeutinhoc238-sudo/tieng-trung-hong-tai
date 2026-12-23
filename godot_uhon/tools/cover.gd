extends SceneTree
# Tạo ảnh bìa 800x451 từ ảnh gốc: Godot --headless --path godot_uhon --script res://tools/cover.gd -- <ảnh gốc> <ảnh ra>
func _init() -> void:
	var a := OS.get_cmdline_user_args()
	var img := Image.load_from_file(a[0])
	img.convert(Image.FORMAT_RGB8)
	img.resize(800, 451, Image.INTERPOLATE_LANCZOS)
	img.save_jpg(a[1], 0.9)
	quit()
