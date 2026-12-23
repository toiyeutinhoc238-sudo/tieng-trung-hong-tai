extends SceneTree
# Cắt các bảng ảnh trong assets/src thành sprite riêng (assets/sprites).
# Chạy: Godot --headless --path godot_uhon --script res://tools/extract.gd
const SRC := "res://assets/src/"
const OUT := "res://assets/sprites/"
const GHOST_COLORS := ["blue", "red", "green", "yellow"]

var boards: Dictionary = {}


func _init() -> void:
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(OUT))
	_background()
	for c in GHOST_COLORS:
		_ghost(c)
	_panda()
	_dumpling()
	_bullet()
	_single("coin", 96, "coin")
	_single("shovel", 110, "shovel")
	var f := FileAccess.open("res://data/boards.json", FileAccess.WRITE)
	f.store_string(JSON.stringify(boards))
	f.close()
	print("done")
	quit()


func _load(n: String) -> Image:
	var img := Image.load_from_file(ProjectSettings.globalize_path(SRC + n + ".png"))
	img.convert(Image.FORMAT_RGBA8)
	return img


func _clean(img: Image, lo: float = 0.4, hi: float = 0.8) -> void:
	for y in img.get_height():
		for x in img.get_width():
			var p := img.get_pixel(x, y)
			if p.a <= 0.0:
				continue
			p.a = smoothstep(lo, hi, p.a)
			if p.a <= 0.01:
				p = Color(0, 0, 0, 0)
			img.set_pixel(x, y, p)


func _save(img: Image, name: String) -> void:
	img.save_png(ProjectSettings.globalize_path(OUT + name + ".png"))


func _background() -> void:
	var img := _load("bg")
	img.resize(960, 540, Image.INTERPOLATE_LANCZOS)
	img.convert(Image.FORMAT_RGB8)
	img.save_jpg(ProjectSettings.globalize_path(OUT + "bg.jpg"), 0.92)


func _single(src: String, size: int, name: String) -> void:
	var img := _load(src)
	_clean(img)
	var r := img.get_used_rect()
	var c := Image.create(r.size.x, r.size.y, false, Image.FORMAT_RGBA8)
	c.blit_rect(img, r, Vector2i.ZERO)
	var sc := float(size) / float(maxi(r.size.x, r.size.y))
	c.resize(int(r.size.x * sc), int(r.size.y * sc), Image.INTERPOLATE_LANCZOS)
	_save(c, name)


# các đoạn cột có ảnh (alpha>0.3) trong dải y0..y1, gộp khe < gap, bỏ đoạn hẹp
func _segments(img: Image, y0: int, y1: int, gap: int = 12, min_w: int = 70) -> Array:
	var cols: Array = []
	for x in img.get_width():
		var n := 0
		for y in range(y0, y1):
			if img.get_pixel(x, y).a > 0.3:
				n += 1
				break
		cols.append(n > 0)
	var segs: Array = []
	var start := -1
	var last := -1
	for x in cols.size():
		if cols[x]:
			if start < 0:
				start = x
			elif x - last > gap:
				segs.append([start, last])
				start = x
			last = x
	if start >= 0:
		segs.append([start, last])
	# gộp đoạn hẹp (vệt chuyển động...) vào đoạn kề gần nhất
	var out: Array = []
	for s in segs:
		if s[1] - s[0] < min_w and out.size() > 0:
			out[out.size() - 1][1] = s[1]
		else:
			out.append(s)
	return out


func _is_cream(p: Color) -> bool:
	return p.a > 0.9 and p.r > 0.9 and p.g > 0.8 and p.b > 0.62 and p.b < 0.86 and p.r - p.b > 0.1


# vị trí ước lượng các đường cắt giữa các khung (tìm cột ít ảnh nhất quanh mỗi vị trí)
const GCUTS := [[362, 724, 1086, 1448, 1810], [430, 830, 1250, 1690]]


func _valley_segments(img: Image, y0: int, y1: int, cuts: Array) -> Array:
	var xs: Array = [0]
	for c: int in cuts:
		var best: int = int(c)
		var best_n: int = 1 << 30
		for x in range(c - 70, c + 71):
			var n := 0
			for y in range(y0, y1):
				if img.get_pixel(x, y).a > 0.3:
					n += 1
			if n < best_n:
				best_n = n
				best = x
		xs.append(best)
	xs.append(img.get_width() - 1)
	var out: Array = []
	for i in xs.size() - 1:
		out.append([xs[i], xs[i + 1] - 1])
	print("cuts ", xs)
	return out


# 11 khung: hàng 1 có 6, hàng 2 có 5
func _ghost(color: String) -> void:
	var img := _load("g_" + color)
	var raw := img.duplicate()
	_clean(img)
	var bands := [[0, 343], [343, img.get_height()]]
	var idx := 0
	var prev_rect := Rect2()
	for b in bands:
		var segs := _valley_segments(img, b[0], b[1], GCUTS[bands.find(b)])
		for s in segs:
			var region := Rect2i(s[0], b[0], s[1] - s[0] + 1, b[1] - b[0])
			# tìm bảng chữ (màu kem) trong nửa dưới của vùng
			var minx := 99999
			var maxx := -1
			var miny := 99999
			var maxy := -1
			for y in range(region.position.y + int(region.size.y * 0.35), region.end.y):
				for x in range(region.position.x, region.end.x):
					if _is_cream(raw.get_pixel(x, y)):
						minx = mini(minx, x)
						maxx = maxi(maxx, x)
						miny = mini(miny, y)
						maxy = maxi(maxy, y)
			var board := Rect2(minx, miny, maxx - minx, maxy - miny)
			if maxx < 0 or board.size.x < 60:
				if idx == 10:
					var ur := Rect2i(region.position, region.size)
					var sub := Image.create(ur.size.x, ur.size.y, false, Image.FORMAT_RGBA8)
					sub.blit_rect(img, ur, Vector2i.ZERO)
					var uu := sub.get_used_rect()
					board = Rect2(ur.position.x + uu.position.x + uu.size.x / 2.0 - 80, ur.position.y + uu.position.y + uu.size.y / 2.0 - 60, 160, 120)
				else:
					board = prev_rect
			else:
				prev_rect = board
			var ax := board.position.x + board.size.x / 2.0
			var ay := board.position.y + board.size.y / 2.0
			var cw := 480
			var ch := 440
			var ox := 250.0
			var oy := 270.0
			var c := Image.create(cw, ch, false, Image.FORMAT_RGBA8)
			var src := Rect2i(int(ax - ox), int(ay - oy), cw, ch)
			# chỉ lấy phần thuộc đúng dải/đoạn để không dính khung bên cạnh
			var clip := Rect2i(s[0], b[0], s[1] - s[0] + 1, b[1] - b[0]).intersection(src)
			c.blit_rect(img, clip, clip.position - src.position)
			c.resize(int(cw * 0.5), int(ch * 0.5), Image.INTERPOLATE_LANCZOS)
			_save(c, "g_%s_%d" % [color, idx])
			if color == "blue":
				boards[str(idx)] = [(board.position.x - src.position.x) * 0.5, (board.position.y - src.position.y) * 0.5, board.size.x * 0.5, board.size.y * 0.5]
			idx += 1
	print("ghost ", color, " frames ", idx)


func _panda_frame(img: Image, cx: int, y0: int, y1: int, name: String, f: float = 1.0, half: int = 120, cut_badge: bool = true) -> void:
	var r := Rect2i(cx - half, y0, half * 2, y1 - y0)
	var c := Image.create(r.size.x, r.size.y, false, Image.FORMAT_RGBA8)
	c.blit_rect(img, r, Vector2i.ZERO)
	# bỏ huy hiệu tím + số bên dưới khung
	var bx0 := 99999
	var by0 := 99999
	var cnt := 0
	for y in range(int(r.size.y * 0.55), r.size.y):
		for x in r.size.x:
			var p := c.get_pixel(x, y)
			if p.a > 0.5 and p.r > 0.4 and p.r < 0.62 and p.g > 0.28 and p.g < 0.46 and p.b > 0.55 and p.b < 0.76:
				cnt += 1
				by0 = mini(by0, y)
				bx0 = mini(bx0, x)
	if cut_badge and cnt > 40:
		for y in range(by0 - 2, r.size.y):
			for x in r.size.x:
				c.set_pixel(x, y, Color(0, 0, 0, 0))
	# xoá nhãn tím ở phần trên (tên nhóm)
	for y in range(0, int(r.size.y * 0.3)):
		for x in r.size.x:
			var p := c.get_pixel(x, y)
			if p.a > 0.5 and p.r > 0.4 and p.r < 0.62 and p.g > 0.28 and p.g < 0.46 and p.b > 0.55 and p.b < 0.76:
				c.set_pixel(x, y, Color(0, 0, 0, 0))
	_clean(c)
	var u := c.get_used_rect()
	var out := Image.create(320, 340, false, Image.FORMAT_RGBA8)
	if u.size.x > 0:
		var piece := Image.create(u.size.x, u.size.y, false, Image.FORMAT_RGBA8)
		piece.blit_rect(c, u, Vector2i.ZERO)
		piece.resize(maxi(1, int(u.size.x * f)), maxi(1, int(u.size.y * f)), Image.INTERPOLATE_LANCZOS)
		out.blit_rect(piece, Rect2i(0, 0, piece.get_width(), piece.get_height()), Vector2i(160 + int((u.position.x - half) * f), 330 - piece.get_height()))
	out.resize(160, 170, Image.INTERPOLATE_LANCZOS)
	_save(out, name)


func _panda() -> void:
	var img := _load("panda")
	for i in 6:
		_panda_frame(img, [455, 683, 912, 1139, 1369, 1600][i], 5, 215, "p_idle_%d" % i)
	for i in 8:
		_panda_frame(img, [175, 365, 545, 725, 905, 1090, 1280, 1465][i], 292 if i < 2 else 262, 470, "p_atk_%d" % i, 1.1, 100 if i == 7 else 120)
	for i in 5:
		_panda_frame(img, [600, 815, 1065, 1320, 1585][i], 489, 672, "p_hurt_%d" % i, 1.1)
	for i in 6:
		_panda_frame(img, [450, 670, 910, 1150, 1385, 1615][i], 698, 880, "p_die_%d" % i)
	print("panda done")


func _dumpling() -> void:
	var img := _load("dumpling")
	_clean(img)
	var segs := _segments(img, 0, img.get_height(), 20, 150)
	print("dumpling segs ", segs)
	var i := 0
	for s in segs:
		var r := Rect2i(s[0], 0, s[1] - s[0] + 1, img.get_height())
		var c := Image.create(r.size.x, r.size.y, false, Image.FORMAT_RGBA8)
		c.blit_rect(img, r, Vector2i.ZERO)
		var u := c.get_used_rect()
		var out := Image.create(520, 500, false, Image.FORMAT_RGBA8)
		out.blit_rect(c, u, Vector2i(260 - u.size.x / 2, 490 - u.size.y))
		out.resize(260, 250, Image.INTERPOLATE_LANCZOS)
		_save(out, "d_%d" % i)
		i += 1


func _bullet() -> void:
	var img := _load("bullet")
	_clean(img, 0.5, 0.9)
	var segs := _segments(img, 0, img.get_height(), 10, 60)
	print("bullet segs ", segs)
	var i := 0
	for s in segs:
		var r := Rect2i(s[0], 0, s[1] - s[0] + 1, img.get_height())
		var c := Image.create(r.size.x, r.size.y, false, Image.FORMAT_RGBA8)
		c.blit_rect(img, r, Vector2i.ZERO)
		var u := c.get_used_rect()
		var out := Image.create(340, 220, false, Image.FORMAT_RGBA8)
		out.blit_rect(c, u, Vector2i(170 - u.size.x / 2, 110 - u.size.y / 2))
		out.resize(int(340 * 0.32), int(220 * 0.32), Image.INTERPOLATE_LANCZOS)
		_save(out, "b_%d" % i)
		i += 1
