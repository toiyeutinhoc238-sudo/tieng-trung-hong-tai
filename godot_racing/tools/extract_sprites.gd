extends SceneTree
# Công cụ một lần: cắt bảng sprite assets/src/sheet.png thành từng hình PNG trong suốt.
# Chạy: Godot --headless --path godot_racing --script res://tools/extract_sprites.gd
# Mỗi hàng: [tên tiền tố, vùng (x, y, w, h)]; sprite được đặt tên theo thứ tự từ trái sang phải.

const ROWS := [
	["car", Rect2i(24, 66, 1490, 240)],
	["veh", Rect2i(24, 392, 1126, 240)],
	["obs", Rect2i(24, 636, 1126, 130)],
	["item", Rect2i(24, 832, 1126, 166)],
]
const MIN_AREA := 700
const MERGE_GAP := 14

var img: Image


func _is_bg(c: Color) -> bool:
	var mn := minf(c.r, minf(c.g, c.b))
	var mx := maxf(c.r, maxf(c.g, c.b))
	return mn >= 0.89 and (mx - mn) <= 0.09


func _initialize() -> void:
	img = Image.load_from_file("res://assets/src/sheet.png")
	img.convert(Image.FORMAT_RGBA8)
	DirAccess.make_dir_recursive_absolute("res://assets/sprites")
	for row in ROWS:
		_extract_row(String(row[0]), row[1])
	_extract_road()
	quit()


func _extract_row(prefix: String, r: Rect2i) -> void:
	var w := r.size.x
	var h := r.size.y
	# 1) nền = vùng gần trắng nối với viền của vùng
	var bg := PackedByteArray()
	bg.resize(w * h)
	var stack: Array = []
	for x in w:
		stack.append(Vector2i(x, 0))
		stack.append(Vector2i(x, h - 1))
	for y in h:
		stack.append(Vector2i(0, y))
		stack.append(Vector2i(w - 1, y))
	while stack.size() > 0:
		var p: Vector2i = stack.pop_back()
		if p.x < 0 or p.y < 0 or p.x >= w or p.y >= h:
			continue
		var idx := p.y * w + p.x
		if bg[idx] == 1:
			continue
		if not _is_bg(img.get_pixel(r.position.x + p.x, r.position.y + p.y)):
			continue
		bg[idx] = 1
		stack.append(Vector2i(p.x + 1, p.y))
		stack.append(Vector2i(p.x - 1, p.y))
		stack.append(Vector2i(p.x, p.y + 1))
		stack.append(Vector2i(p.x, p.y - 1))
	# 2) thành phần liên thông của phần còn lại
	var label := PackedInt32Array()
	label.resize(w * h)
	var comps: Array = [] # {rect, area}
	var next_id := 0
	for y0 in h:
		for x0 in w:
			var i0 := y0 * w + x0
			if bg[i0] == 1 or label[i0] != 0:
				continue
			next_id += 1
			var q: Array = [Vector2i(x0, y0)]
			label[i0] = next_id
			var minx := x0
			var maxx := x0
			var miny := y0
			var maxy := y0
			var area := 0
			while q.size() > 0:
				var p2: Vector2i = q.pop_back()
				area += 1
				minx = mini(minx, p2.x); maxx = maxi(maxx, p2.x)
				miny = mini(miny, p2.y); maxy = maxi(maxy, p2.y)
				for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 1), Vector2i(-1, -1), Vector2i(1, -1), Vector2i(-1, 1)]:
					var n: Vector2i = p2 + d
					if n.x < 0 or n.y < 0 or n.x >= w or n.y >= h:
						continue
					var ni := n.y * w + n.x
					if bg[ni] == 1 or label[ni] != 0:
						continue
					label[ni] = next_id
					q.append(n)
			comps.append({"id": next_id, "rect": Rect2i(minx, miny, maxx - minx + 1, maxy - miny + 1), "area": area})
	# 3) gộp các mảng nằm sát nhau (tia sét, đốm sáng...)
	var groups: Array = [] # {rect, ids}
	for c in comps:
		if int(c["area"]) < 40:
			continue
		groups.append({"rect": c["rect"], "ids": [c["id"]], "area": c["area"]})
	var merged := true
	while merged:
		merged = false
		for i in groups.size():
			for j in range(i + 1, groups.size()):
				var a: Rect2i = groups[i]["rect"]
				var b: Rect2i = groups[j]["rect"]
				if a.grow(MERGE_GAP).intersects(b):
					groups[i]["rect"] = a.merge(b)
					groups[i]["ids"].append_array(groups[j]["ids"])
					groups[i]["area"] = int(groups[i]["area"]) + int(groups[j]["area"])
					groups.remove_at(j)
					merged = true
					break
			if merged:
				break
	groups = groups.filter(func(g): return int(g["area"]) >= MIN_AREA)
	groups.sort_custom(func(a, b): return a["rect"].position.x < b["rect"].position.x)
	# 4) xuất file
	var k := 0
	for g in groups:
		var gr: Rect2i = g["rect"]
		var out := Image.create(gr.size.x, gr.size.y, false, Image.FORMAT_RGBA8)
		var ids: Array = g["ids"]
		for yy in gr.size.y:
			for xx in gr.size.x:
				var sx := gr.position.x + xx
				var sy := gr.position.y + yy
				var lb := label[sy * w + sx]
				if lb != 0 and ids.has(lb):
					out.set_pixel(xx, yy, img.get_pixel(r.position.x + sx, r.position.y + sy))
		_defringe(out)
		var path := "res://assets/sprites/%s_%d.png" % [prefix, k]
		out.save_png(path)
		print(path, "  ", gr.size, " @ ", gr.position + r.position)
		k += 1


# bỏ viền trắng còn sót quanh hình
func _defringe(o: Image) -> void:
	for pass_i in 2:
		var kill: Array = []
		for y in o.get_height():
			for x in o.get_width():
				var c := o.get_pixel(x, y)
				if c.a == 0.0:
					continue
				var mn := minf(c.r, minf(c.g, c.b))
				if mn < 0.8:
					continue
				var edge := false
				for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
					var nx: int = x + d.x
					var ny: int = y + d.y
					if nx < 0 or ny < 0 or nx >= o.get_width() or ny >= o.get_height() or o.get_pixel(nx, ny).a == 0.0:
						edge = true
						break
				if edge:
					kill.append(Vector2i(x, y))
		for p in kill:
			o.set_pixel(p.x, p.y, Color(0, 0, 0, 0))


func _extract_road() -> void:
	# Chỉ cắt thô để xem; việc ghép đường lặp được làm trong tools/make_road.gd
	var r := Rect2i(1182, 398, 338, 600)
	var out := Image.create(r.size.x, r.size.y, false, Image.FORMAT_RGBA8)
	out.blit_rect(img, r, Vector2i.ZERO)
	out.save_png("res://assets/src/road_raw.png")
	print("road_raw ", r)
