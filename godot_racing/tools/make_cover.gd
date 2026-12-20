extends SceneTree
# Công cụ một lần: thu nhỏ ảnh bìa assets/src/cover_raw.png thành assets/sprites/cover.png (960 px rộng).
func _initialize() -> void:
	var im := Image.load_from_file("res://assets/src/cover_raw.png")
	print("cover gốc ", im.get_size())
	im.resize(960, int(round(960.0 * im.get_height() / im.get_width())), Image.INTERPOLATE_LANCZOS)
	im.save_png("res://assets/sprites/cover.png")
	print("cover ", im.get_size())
	quit()
