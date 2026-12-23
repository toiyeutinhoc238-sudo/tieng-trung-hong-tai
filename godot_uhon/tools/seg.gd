extends SceneTree
func _init() -> void:
	var img := Image.load_from_file(ProjectSettings.globalize_path("res://assets/src/panda.png"))
	img.convert(Image.FORMAT_RGBA8)
	var out := Image.create(1774, 887, false, Image.FORMAT_RGBA8)
	out.fill(Color(0.5, 0.6, 0.5))
	out.blend_rect(img, Rect2i(0, 0, 1774, 887), Vector2i.ZERO)
	for x in range(0, 1774, 100):
		for y in 887:
			out.set_pixel(x, y, Color(1, 0, 0) if x % 500 == 0 else Color(0, 0, 1))
	for y in [215, 470, 672, 880, 292, 495, 700, 5]:
		for x in 1774:
			out.set_pixel(x, y, Color(1, 1, 0))
	out.save_png("C:/Users/BRAVO 15/AppData/Local/Temp/claude/s/161617076493/scratchpad/uh_grid.png")
	quit()
