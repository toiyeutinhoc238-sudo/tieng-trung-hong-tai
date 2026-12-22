extends SceneTree
# Cắt các bảng ảnh trong assets/src thành sprite riêng (assets/sprites), giữ đúng thứ tự khung.
# Chạy: Godot --headless --path godot_maze --script res://tools/extract.gd
const SRC := "res://assets/src/"
const OUT := "res://assets/sprites/"


func _init() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(OUT))
	_portals()
	_tiles()
	_chars()
	_monsters()
	_spider()
	_web()
	print("done")
	quit()


func _load(n: String) -> Image:
	var img := Image.load_from_file(ProjectSettings.globalize_path(SRC + n + ".png"))
	img.convert(Image.FORMAT_RGBA8)
	return img


# làm mịn viền trong suốt: bỏ quầng sáng mờ quanh sprite
func _clean(img: Image, lo: float = 0.28, hi: float = 0.7) -> void:
	for y in img.get_height():
		for x in img.get_width():
			var p := img.get_pixel(x, y)
			if p.a <= 0.0:
				continue
			p.a = smoothstep(lo, hi, p.a)
			if p.a <= 0.01:
				p = Color(0, 0, 0, 0)
			img.set_pixel(x, y, p)


func _crop(src: Image, r: Rect2i, sc: float, name: String, lo: float = 0.28, hi: float = 0.7) -> void:
	var c := Image.create(r.size.x, r.size.y, false, Image.FORMAT_RGBA8)
	c.blit_rect(src, r, Vector2i.ZERO)
	_clean(c, lo, hi)
	if sc != 1.0:
		c.resize(maxi(1, int(r.size.x * sc)), maxi(1, int(r.size.y * sc)), Image.INTERPOLATE_LANCZOS)
	c.save_png(ProjectSettings.globalize_path(OUT + name + ".png"))


func _portals() -> void:
	var s := _load("s0")
	var xs := [325, 593, 863, 1131, 1401, 1671]
	var ys := [15, 191, 370, 548]
	for r in 4:
		for c in 6:
			_crop(s, Rect2i(xs[c] - 8, ys[r] - 8, 196, 180), 0.55, "portal_%d_%d" % [r, c], 0.4, 0.8)


func _tiles() -> void:
	var s := _load("s1")
	var items := {
		"t_floor": [89, 105, 156, 158], "t_wall": [293, 126, 105, 113], "t_grass": [24, 746, 168, 179],
		"d_leaf": [210, 777, 125, 93], "d_flower_w": [351, 762, 137, 109], "d_flower_p": [504, 774, 117, 94], "d_plant": [633, 768, 113, 105],
		"d_rock": [759, 751, 147, 130], "d_bush_w": [920, 748, 187, 130], "d_tree_p": [1117, 740, 198, 248], "d_tree_g": [1323, 728, 194, 255],
		"d_rock_s": [178, 924, 128, 72], "d_rock_m": [327, 899, 148, 102], "d_tuft": [494, 901, 134, 93], "d_bush_p": [655, 899, 196, 100], "d_bush_w2": [883, 899, 203, 102],
	}
	for k in items:
		var v: Array = items[k]
		var pad := 3 if k.begins_with("t_") else 4
		_crop(s, Rect2i(v[0] - pad, v[1] - pad, v[2] + pad * 2, v[3] + pad * 2), 0.5 if k.begins_with("d_tree") else 0.45, k, 0.4, 0.8)


# nhân vật: 8 cột x 256px; hàng 0: lên(0-3) xuống(4-7); hàng 1: trái(0-3) phải(4-7); hàng 2: giật mình/ngã (0-3), ăn mừng (4-7)
func _chars() -> void:
	for pair in [["s3", "girl"], ["s9", "boy"]]:
		var s := _load(pair[0])
		for r in 3:
			for c in 8:
				_crop(s, Rect2i(c * 192, r * 256, 192, 256), 0.5, "%s_%d_%d" % [pair[1], r, c])


# quái vật nguyên tố: 4 cột x 4 hàng
func _monsters() -> void:
	for pair in [["s4", "fire", 0, 384], ["s5", "water", 192, 336], ["s6", "wind", 0, 384], ["s8", "earth", 0, 384]]:
		var s := _load(pair[0])
		for r in 4:
			for c in 4:
				_crop(s, Rect2i(int(pair[2]) + c * int(pair[3]), r * 256, int(pair[3]), 256), 0.4, "%s_%d_%d" % [pair[1], r, c], 0.35, 0.75)


func _spider() -> void:
	var s := _load("s2")
	var xs := [305, 515, 722, 930]
	var ys := [82, 230, 372, 504]
	for r in 4:
		for c in 4:
			_crop(s, Rect2i(xs[c] - 104, ys[r] - 76, 208, 152), 0.55, "spider_%d_%d" % [r, c])
	var sx := [322, 538, 745, 965, 1195, 1440]
	for c in 6:
		_crop(s, Rect2i(sx[c] - 110, 648 - 84, 220, 160), 0.55, "spider_spit_%d" % c)


func _web() -> void:
	var s := _load("s7")
	var boxes := [[114, 330, 174, 112], [352, 300, 309, 172], [700, 281, 335, 206], [1088, 224, 304, 324], [1461, 226, 298, 311], [1877, 261, 217, 210]]
	for i in 6:
		var b: Array = boxes[i]
		# cắt ô vuông 340x340 cùng tâm để khung đồng nhất
		var cx: int = int(b[0]) + int(b[2]) / 2
		var cy: int = int(b[1]) + int(b[3]) / 2
		_crop(s, Rect2i(cx - 170, cy - 170, 340, 340), 0.3, "web_%d" % i, 0.4, 0.8)
