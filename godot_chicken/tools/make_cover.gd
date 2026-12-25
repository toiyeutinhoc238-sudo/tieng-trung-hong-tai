extends SceneTree
# Ảnh bìa (800x451) ghép từ nền + gà + ná, lưu vào frontend/public/assets/cover_chicken.jpg
func _initialize() -> void:
	var vp := SubViewport.new()
	vp.size = Vector2i(800, 451)
	vp.transparent_bg = false
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(vp)
	var bg := Sprite2D.new()
	bg.texture = load("res://assets/bg/bg_village.jpg")
	bg.centered = false
	bg.scale = Vector2(800.0 / 960.0, 451.0 / 540.0)
	vp.add_child(bg)
	var specs := [["run_w_2", 150, 285, 1.0, false], ["run_y_4", 400, 255, 1.15, false], ["run_b_1", 640, 300, 1.0, true]]
	for sp in specs:
		var s := Sprite2D.new()
		s.texture = load("res://assets/sprites/ck_%s.png" % sp[0])
		s.position = Vector2(sp[1], sp[2] + 12)
		s.scale = Vector2(sp[3] * (-1.0 if sp[4] else 1.0), sp[3]) * 1.2
		s.offset = Vector2(0, -80)
		vp.add_child(s)
	var sl := Sprite2D.new()
	sl.texture = load("res://assets/sprites/sling_2.png")
	sl.position = Vector2(400, 395)
	sl.scale = Vector2(1.1, 1.1)
	vp.add_child(sl)
	var st := Sprite2D.new()
	st.texture = load("res://assets/sprites/stone_fly.png")
	st.position = Vector2(400, 360)
	st.rotation = -PI / 2.0
	st.scale = Vector2(0.55, 0.55)
	vp.add_child(st)
	var lab := Label.new()
	lab.text = "打鸡  BẮN GÀ"
	var f: FontFile = load("res://assets/fonts/NotoSansSC-subset.otf")
	f.fallbacks = [load("res://assets/fonts/HTKai-subset.ttf")]
	lab.add_theme_font_override("font", f)
	lab.add_theme_font_size_override("font_size", 54)
	lab.add_theme_color_override("font_color", Color("fff3c4"))
	lab.add_theme_color_override("font_outline_color", Color("5b2a0a"))
	lab.add_theme_constant_override("outline_size", 14)
	lab.position = Vector2(0, 14)
	lab.size = Vector2(800, 80)
	lab.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vp.add_child(lab)
	await process_frame
	await process_frame
	await process_frame
	vp.get_texture().get_image().save_jpg(ProjectSettings.globalize_path("res://../frontend/public/assets/cover_chicken.jpg"), 0.9)
	print("cover ok")
	quit()
