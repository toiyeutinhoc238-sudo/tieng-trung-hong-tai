extends SceneTree
# Công cụ một lần: cắt các bảng sprite mới (assets/src2/*.png) thành từng hình PNG trong suốt ở assets/sprites.
# Chạy: Godot --headless --path godot_racing --script res://tools/extract_v2.gd
#  - cars.png      -> car2_0..9       (10 xe nhìn từ phía sau)
#  - obstacles.png -> obs2_N          (chướng ngại vật mới) + shield2
#  - bld_front.png -> bld_0..14       (15 công trình)
#  - people.png    -> ped_G_F         (16 nhóm người đi bộ x 4 khung hình)
#  - props.png     -> prop_N          (cột đèn, cây, bồn hoa...; nền không trong suốt nên tách nền riêng)
#  - road.png      -> sky.png         (dải trời + núi để làm nền chân trời)

const OUT := "res://assets/sprites/"
const SHEET_PATH := "res://assets/src2/"


func _initialize() -> void:
	DirAccess.make_dir_recursive_absolute(OUT)
	var n := 0
	n += _alpha_sheet("cars.png", "car2_", 4000, 3, true, [])
	n += _alpha_sheet("bld_front.png", "bld_", 20000, 0, true, [])
	n += _alpha_sheet("obstacles.png", "obs2_", 8000, 4, true, [])
	n += _people()
	n += _props()
	_sky()
	print("đã xuất ", n, " sprite")
	quit()


func _load(name: String) -> Image:
	var img := Image.load_from_file(SHEET_PATH + name)
	img.convert(Image.FORMAT_RGBA8)
	return img


# thành phần liên thông theo kênh alpha (>= thr). trả về [{rect, area, ids}]
func _components(img: Image, region: Rect2i, thr: float, min_area: int, merge_gap: int) -> Array:
	var w := region.size.x
	var h := region.size.y
	var label := PackedInt32Array()
	label.resize(w * h)
	var comps: Array = []
	var next_id := 0
	for y0 in h:
		for x0 in w:
			var i0 := y0 * w + x0
			if label[i0] != 0 or img.get_pixel(region.position.x + x0, region.position.y + y0).a < thr:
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
				var p: Vector2i = q.pop_back()
				area += 1
				minx = mini(minx, p.x); maxx = maxi(maxx, p.x)
				miny = mini(miny, p.y); maxy = maxi(maxy, p.y)
				for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, 1), Vector2i(-1, -1), Vector2i(1, -1), Vector2i(-1, 1)]:
					var nb: Vector2i = p + d
					if nb.x < 0 or nb.y < 0 or nb.x >= w or nb.y >= h:
						continue
					var ni := nb.y * w + nb.x
					if label[ni] != 0 or img.get_pixel(region.position.x + nb.x, region.position.y + nb.y).a < thr:
						continue
					label[ni] = next_id
					q.append(nb)
			comps.append({"id": next_id, "rect": Rect2i(minx, miny, maxx - minx + 1, maxy - miny + 1), "area": area})
	var groups: Array = []
	for c in comps:
		if int(c["area"]) >= 60:
			groups.append({"rect": c["rect"], "ids": [c["id"]], "area": c["area"]})
	var merged := true
	while merged and merge_gap > 0:
		merged = false
		for i in groups.size():
			for j in range(i + 1, groups.size()):
				var a: Rect2i = groups[i]["rect"]
				var b: Rect2i = groups[j]["rect"]
				if a.grow(merge_gap).intersects(b):
					groups[i]["rect"] = a.merge(b)
					groups[i]["ids"].append_array(groups[j]["ids"])
					groups[i]["area"] = int(groups[i]["area"]) + int(groups[j]["area"])
					groups.remove_at(j)
					merged = true
					break
			if merged:
				break
	groups = groups.filter(func(g): return int(g["area"]) >= min_area)
	for g in groups:
		g["label"] = label
		g["w"] = w
	return groups


func _save_group(img: Image, region: Rect2i, g: Dictionary, path: String) -> void:
	var r: Rect2i = g["rect"]
	var label: PackedInt32Array = g["label"]
	var w: int = g["w"]
	var ids: Array = g["ids"]
	var out := Image.create(r.size.x, r.size.y, false, Image.FORMAT_RGBA8)
	for y in r.size.y:
		for x in r.size.x:
			var lx := r.position.x + x
			var ly := r.position.y + y
			var id := label[ly * w + lx]
			if id != 0 and ids.has(id):
				var c := img.get_pixel(region.position.x + lx, region.position.y + ly)
				c.a = clampf((c.a - 0.2) / 0.8, 0.0, 1.0) # bỏ viền mờ lẫn màu lạ
				out.set_pixel(x, y, c)
	out.save_png(path)


# sắp theo hàng rồi theo cột
func _sort_rows(groups: Array, row_h: float) -> void:
	groups.sort_custom(func(a, b):
		var ra := int(float(a["rect"].position.y + a["rect"].size.y / 2.0) / row_h)
		var rb := int(float(b["rect"].position.y + b["rect"].size.y / 2.0) / row_h)
		if ra != rb:
			return ra < rb
		return a["rect"].position.x < b["rect"].position.x)


func _key_black(img: Image) -> void:
	var w := img.get_width()
	var h := img.get_height()
	var seen := PackedByteArray()
	seen.resize(w * h)
	var stack: Array = []
	for x in w:
		stack.append(Vector2i(x, 0))
		stack.append(Vector2i(x, h - 1))
	for y in h:
		stack.append(Vector2i(0, y))
		stack.append(Vector2i(w - 1, y))
	while stack.size() > 0:
		var p: Vector2i = stack.pop_back()
		if p.x < 0 or p.y < 0 or p.x >= w or p.y >= h or seen[p.y * w + p.x] == 1:
			continue
		var c := img.get_pixel(p.x, p.y)
		if maxf(c.r, maxf(c.g, c.b)) > 0.1:
			continue
		seen[p.y * w + p.x] = 1
		img.set_pixel(p.x, p.y, Color(0, 0, 0, 0))
		stack.append(Vector2i(p.x + 1, p.y))
		stack.append(Vector2i(p.x - 1, p.y))
		stack.append(Vector2i(p.x, p.y + 1))
		stack.append(Vector2i(p.x, p.y - 1))


func _alpha_sheet(file: String, prefix: String, min_area: int, merge_gap: int, rows: bool, _x: Array) -> int:
	var img := _load(file)
	if file == "obstacles.png":
		_key_black(img)
	var region := Rect2i(0, 0, img.get_width(), img.get_height())
	var groups := _components(img, region, 0.55, min_area, merge_gap)
	_sort_rows(groups, 230.0 if file == "cars.png" else (300.0 if file == "bld_front.png" else 150.0))
	var k := 0
	for g in groups:
		_save_group(img, region, g, OUT + "%s%d.png" % [prefix, k])
		k += 1
	print(file, " -> ", k)
	return k


func _people() -> int:
	var img := _load("people.png")
	var region := Rect2i(0, 0, img.get_width(), img.get_height())
	var groups := _components(img, region, 0.55, 2500, 0)
	var cols := [0, 440, 835, 1245, 1774]
	var cnt := 0
	for ry in 4:
		var row := groups.filter(func(g): return int(g["rect"].position.y + g["rect"].size.y / 2.0) / 222 == ry)
		row.sort_custom(func(a, b): return a["rect"].position.x < b["rect"].position.x)
		for gi in 4:
			var cell := row.filter(func(g): var cx: int = g["rect"].position.x + g["rect"].size.x / 2; return cx >= cols[gi] and cx < cols[gi + 1])
			var fi := 0
			for g in cell:
				_save_group(img, region, g, OUT + "ped_%d_%d.png" % [ry * 4 + gi, fi])
				fi += 1
				cnt += 1
	print("people -> ", cnt)
	return cnt


# vật trang trí: [tên, x0, x1, hàng]
const PROP_ROWS := [Vector2i(10, 280), Vector2i(270, 535), Vector2i(535, 700), Vector2i(695, 855), Vector2i(835, 1020)]
const PROPS := [
	["bench", 30, 260, 0], ["busstop", 510, 860, 0], ["lantern_pole", 1110, 1265, 0], ["lamp_classic", 1430, 1515, 0],
	["lamp_double", 10, 145, 1], ["lamp_curve", 150, 275, 1], ["lamp_lantern", 295, 380, 1], ["lamp_globe", 400, 485, 1],
	["traffic", 660, 735, 1], ["hydrant", 335, 420, 2], ["bins", 10, 160, 2], ["fence_white", 945, 1130, 2], ["hedge_a", 1330, 1525, 2],
	["planter_pink", 20, 195, 3], ["planter_yellow", 225, 365, 3], ["planter_stone", 385, 580, 3], ["pot_flower", 598, 745, 3], ["urn", 1055, 1175, 3],
	["hanging", 1195, 1365, 3], ["chalk", 1390, 1520, 3],
	["tree", 10, 205, 4], ["sakura", 215, 385, 4], ["bamboo", 395, 550, 4], ["bush_flower", 565, 750, 4], ["rock", 770, 900, 4], ["stone_lantern", 945, 1030, 4], ["rocks_flower", 1065, 1260, 4], ["hedge_b", 1315, 1525, 4],
]


func _dist(a: Color, b: Color) -> float:
	return sqrt((a.r - b.r) * (a.r - b.r) + (a.g - b.g) * (a.g - b.g) + (a.b - b.b) * (a.b - b.b))


func _props() -> int:
	var img := _load("props.png")
	var cnt := 0
	for p in PROPS:
		var band: Vector2i = PROP_ROWS[int(p[3])]
		var region := Rect2i(int(p[1]), band.x, int(p[2]) - int(p[1]), band.y - band.x)
		var w := region.size.x
		var h := region.size.y
		# vùng nền: lan từ viền sang các điểm ảnh gần giống nhau (nền mờ, trơn); nét vẽ có viền đậm nên dừng lại
		var bg := PackedByteArray()
		bg.resize(w * h)
		var stack: Array = []
		for x in w:
			stack.append(Vector2i(x, 0))
			stack.append(Vector2i(x, h - 1))
		for y in h:
			stack.append(Vector2i(0, y))
			stack.append(Vector2i(w - 1, y))
		var seeds := {}
		for s in stack:
			seeds[s] = true
		while stack.size() > 0:
			var cur: Vector2i = stack.pop_back()
			if cur.x < 0 or cur.y < 0 or cur.x >= w or cur.y >= h:
				continue
			var ci := cur.y * w + cur.x
			if bg[ci] == 1:
				continue
			var cc := img.get_pixel(region.position.x + cur.x, region.position.y + cur.y)
			if seeds.has(cur):
				pass
			bg[ci] = 1
			for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
				var nb: Vector2i = cur + d
				if nb.x < 0 or nb.y < 0 or nb.x >= w or nb.y >= h or bg[nb.y * w + nb.x] == 1:
					continue
				var nc := img.get_pixel(region.position.x + nb.x, region.position.y + nb.y)
				if _dist(cc, nc) < 0.045:
					stack.append(nb)
		# giữ thành phần lớn nhất của phần không phải nền
		var sub := Image.create(w, h, false, Image.FORMAT_RGBA8)
		for y in h:
			for x in w:
				var c := img.get_pixel(region.position.x + x, region.position.y + y)
				c.a = 0.0 if bg[y * w + x] == 1 else 1.0
				sub.set_pixel(x, y, c)
		var groups := _components(sub, Rect2i(0, 0, w, h), 0.5, 900, 10)
		if groups.size() == 0:
			print("prop trống: ", p[0])
			continue
		groups.sort_custom(func(a, b): return int(a["area"]) > int(b["area"]))
		_save_group(sub, Rect2i(0, 0, w, h), groups[0], OUT + "prop_%s.png" % p[0])
		cnt += 1
	print("props -> ", cnt)
	return cnt


func _sky() -> void:
	var img := _load("road.png")
	# đường chân trời của ảnh nằm ở y~258; lấy dải giữa (419x262) để phóng lên cao 300
	var crop := img.get_region(Rect2i(627 - 209, 0, 419, 262))
	crop.save_png(OUT + "sky.png")
