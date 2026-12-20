extends "res://base.gd"
# MẠT CHƯỢC TỪ VỰNG (kiểu Onet): nối 2 quân cùng cặp bằng đường đi tối đa 2 góc rẽ.
# Luật giống bản web cũ: bàn 4x6 = 12 cặp mỗi màn, 3 kiểu ghép, luyện tập (không giới hạn giờ)
# hoặc thử thách (100 giây, qua màn +50 giây), 3 trợ giúp: kính lúp x3, gió lốc x3, bom x2.

enum S { MENU, PLAY, PAUSE, OVER }

const ROWS := 6 # gồm 1 hàng/cột rỗng ở rìa để đi vòng
const COLS := 8
const CW := 76.0
const CH := 112.0
const X0 := 12.0
const Y0 := 118.0
const TILE_W := 72.0
const PAIRS := 12
const MODES := [["hanzi-meaning", "Hán - Việt"], ["hanzi-pinyin", "Hán - Pinyin"], ["pinyin-meaning", "Pinyin - Việt"]]

var state: int = S.MENU
var mode: String = "hanzi-meaning"
var practice: bool = true
var auto_speech: bool = true

var grid: Array = [] # grid[r][c] = null | {pid, type, text, word, pinyin, meaning}
var pool: Array = []
var level: int = 1
var total_levels: int = 1
var score: int = 0
var combo: int = 0
var max_combo: int = 0
var time_left: float = 100.0
var hints: int = 3
var shuffles: int = 3
var bombs: int = 2
var pairs_left: int = 0
var cleared: int = 0
var sel := Vector2i(-1, -1)
var hint_cells: Array = []
var hint_t: float = 0.0
var flash: Array = [] # [{cell, t}] ô báo sai
var fades: Array = [] # quân vừa ăn: {item, pos, t}
var lasers: Array = [] # {pts, t}
var particles: Array = []
var toast_text: String = ""
var toast_t: float = 0.0
var last_info: String = ""
var wrong_words: Array = []
var wrong_set: Dictionary = {}
var victory: bool = false
var over_reason: String = ""
var t_anim: float = 0.0


func game_name() -> String:
	return "mahjong"


func on_ready_game() -> void:
	var cf := ConfigFile.new()
	if cf.load("user://mahjong.cfg") == OK:
		practice = bool(cf.get_value("g", "practice", true))
		auto_speech = bool(cf.get_value("g", "speech", true))
		mode = str(cf.get_value("g", "mode", "hanzi-meaning"))
	on_words_changed()


func _save_prefs() -> void:
	var cf := ConfigFile.new()
	cf.load("user://mahjong.cfg")
	cf.set_value("g", "practice", practice)
	cf.set_value("g", "speech", auto_speech)
	cf.set_value("g", "mode", mode)
	cf.save("user://mahjong.cfg")


func on_words_changed() -> void:
	if competitive:
		practice = false


# ---------------------------------------------------------------- ván chơi
func start_game() -> void:
	if words.size() < 2:
		return
	run_id += 1
	score_reported = false
	score = 0
	combo = 0
	max_combo = 0
	time_left = 100.0
	hints = 3
	shuffles = 3
	bombs = 2
	cleared = 0
	level = 1
	victory = false
	wrong_words.clear()
	wrong_set.clear()
	fades.clear()
	lasers.clear()
	particles.clear()
	last_info = ""
	pool = words.duplicate()
	pool.shuffle()
	total_levels = maxi(1, int(ceil(float(words.size()) / PAIRS)))
	state = S.PLAY
	_new_board()


func _new_board() -> void:
	var take: Array = []
	for i in PAIRS:
		if pool.size() > 0:
			take.append(pool.pop_back())
		else:
			take.append(words[randi() % words.size()])
	var types: PackedStringArray = mode.split("-")
	var tiles: Array = []
	var pid := 0
	for w in take:
		for t in types:
			var txt_s := String(w["word"])
			if t == "pinyin":
				txt_s = _clean(String(w["pinyin"]))
			elif t == "meaning":
				txt_s = short_meaning(_clean(String(w["meaning"])), 20)
			tiles.append({"pid": pid, "type": t, "text": txt_s, "word": w["word"], "pinyin": w["pinyin"], "meaning": w["meaning"]})
		pid += 1
	tiles.shuffle()
	grid = []
	for r in ROWS:
		var row: Array = []
		for c in COLS:
			if r == 0 or r == ROWS - 1 or c == 0 or c == COLS - 1:
				row.append(null)
			else:
				row.append(tiles.pop_back())
		grid.append(row)
	pairs_left = PAIRS
	sel = Vector2i(-1, -1)
	hint_cells.clear()
	_ensure_solvable()


func _clean(s: String) -> String:
	var out := s
	for pair in [["(", ")"], ["（", "）"]]:
		while true:
			var i := out.find(pair[0])
			var j := out.find(pair[1], i + 1)
			if i < 0 or j < 0:
				break
			out = out.substr(0, i) + out.substr(j + 1)
	var k := out.find("/")
	if k > 0:
		out = out.substr(0, k)
	out = out.strip_edges()
	return out if out != "" else s


func _remaining() -> Array:
	var out: Array = []
	for r in range(1, ROWS - 1):
		for c in range(1, COLS - 1):
			if grid[r][c] != null:
				out.append(Vector2i(r, c))
	return out


func _reshuffle() -> void:
	var cells := _remaining()
	var items: Array = []
	for p in cells:
		items.append(grid[p.x][p.y])
	for tries in 40:
		items.shuffle()
		for i in cells.size():
			grid[cells[i].x][cells[i].y] = items[i]
		if _any_pair().size() > 0:
			return


func _ensure_solvable() -> void:
	if _any_pair().size() == 0:
		_reshuffle()


# ---------------------------------------------------------------- đường nối
func _cell_ok(p: Vector2i, target: Vector2i) -> bool:
	if p.x < 0 or p.y < 0 or p.x >= ROWS or p.y >= COLS:
		return false
	return grid[p.x][p.y] == null or p == target


func find_path(a: Vector2i, b: Vector2i) -> Array:
	var dirs := [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]
	var best: Dictionary = {}
	var queue: Array = [{"p": a, "d": -1, "t": 0, "path": [a]}]
	while queue.size() > 0:
		var cur: Dictionary = queue.pop_front()
		for di in 4:
			var turns: int = cur["t"]
			if cur["d"] != -1 and cur["d"] != di:
				turns += 1
			if turns > 2:
				continue
			var np: Vector2i = cur["p"] + dirs[di]
			if not _cell_ok(np, b):
				continue
			var key := "%d,%d,%d" % [np.x, np.y, di]
			if best.has(key) and best[key] <= turns:
				continue
			best[key] = turns
			var path: Array = cur["path"].duplicate()
			path.append(np)
			if np == b:
				return path
			queue.append({"p": np, "d": di, "t": turns, "path": path})
	return []


func _any_pair() -> Array:
	var cells := _remaining()
	for i in cells.size():
		for j in range(i + 1, cells.size()):
			var a: Vector2i = cells[i]
			var b: Vector2i = cells[j]
			if grid[a.x][a.y]["pid"] == grid[b.x][b.y]["pid"]:
				if find_path(a, b).size() > 0:
					return [a, b]
	return []


func _cell_pos(p: Vector2i) -> Vector2:
	var x := X0 + CW * (p.y - 1) + CW / 2.0
	var y := Y0 + CH * (p.x - 1) + CH / 2.0
	if p.y == 0:
		x = 5.0
	elif p.y == COLS - 1:
		x = W - 5.0
	if p.x == 0:
		y = Y0 - 6.0
	elif p.x == ROWS - 1:
		y = Y0 + CH * (ROWS - 2) + 6.0
	return Vector2(x, y)


# ---------------------------------------------------------------- xử lý
func _toast(s: String) -> void:
	toast_text = s
	toast_t = 1.8


func _burst(c: Vector2, col: Color, n: int = 12) -> void:
	for i in n:
		var ang := randf() * TAU
		particles.append({"pos": c, "vel": Vector2(cos(ang), sin(ang)) * (60.0 + randf() * 130.0) + Vector2(0, -60), "t": 0.5 + randf() * 0.3, "col": col})


func _do_match(a: Vector2i, b: Vector2i, path: Array) -> void:
	var ia: Dictionary = grid[a.x][a.y]
	var ib: Dictionary = grid[b.x][b.y]
	beep(660.0, 0.1)
	beep(880.0, 0.12, "triangle")
	score += 25 + combo * 10
	combo += 1
	max_combo = maxi(max_combo, combo)
	pairs_left -= 1
	cleared += 1
	var pts: Array = []
	for p in path:
		pts.append(_cell_pos(p))
	lasers.append({"pts": pts, "t": 0.4})
	fades.append({"item": ia, "pos": _cell_pos(a), "t": 0.35})
	fades.append({"item": ib, "pos": _cell_pos(b), "t": 0.35})
	_burst(_cell_pos(a), Color("fde047"))
	_burst(_cell_pos(b), Color("fde047"))
	grid[a.x][a.y] = null
	grid[b.x][b.y] = null
	sel = Vector2i(-1, -1)
	hint_cells.clear()
	last_info = "%s  %s  -  %s" % [ia["word"], ia["pinyin"], short_meaning(String(ia["meaning"]), 26)]
	post({"type": "game-word", "word": ia["word"], "ok": true})
	post({"type": "game-progress", "run": run_id, "score": score})
	if auto_speech:
		speak(String(ia["word"]))
	if pairs_left <= 0:
		_level_done()
	elif _any_pair().size() == 0:
		_toast("Hết đường đi - tự xáo bài!")
		_reshuffle()


func _level_done() -> void:
	if pool.size() > 0:
		level += 1
		if not practice:
			time_left = minf(150.0, time_left + 50.0)
		beep(880.0, 0.2, "triangle")
		_toast("Qua màn %d! Sang màn %d/%d" % [level - 1, level, total_levels])
		_new_board()
	else:
		victory = true
		_game_over("Bạn đã ôn hết %d từ!" % words.size())


func _game_over(reason: String) -> void:
	over_reason = reason
	state = S.OVER
	if score > best_score:
		best_score = score
		save_best()
	report_score(score, {"correct": cleared, "level": level})


func _wrong(a: Vector2i, b: Vector2i) -> void:
	beep(160.0, 0.18, "sawtooth", 0.05)
	combo = 0
	sel = Vector2i(-1, -1)
	flash.append({"cell": a, "t": 0.35})
	flash.append({"cell": b, "t": 0.35})
	for p in [a, b]:
		var it: Dictionary = grid[p.x][p.y]
		var w: String = it["word"]
		if not wrong_set.has(w):
			wrong_set[w] = true
			wrong_words.append({"word": w, "pinyin": it["pinyin"], "meaning": it["meaning"]})
			post({"type": "game-word", "word": w, "ok": false})


func _click_tile(p: Vector2i) -> void:
	if grid[p.x][p.y] == null:
		return
	if sel == Vector2i(-1, -1):
		sel = p
		beep(520.0, 0.05)
		return
	if sel == p:
		sel = Vector2i(-1, -1)
		return
	var a := sel
	var ia: Dictionary = grid[a.x][a.y]
	var ib: Dictionary = grid[p.x][p.y]
	if ia["pid"] == ib["pid"]:
		var path := find_path(a, p)
		if path.size() > 0:
			_do_match(a, p, path)
		else:
			sel = p # cùng cặp nhưng chưa nối được: chọn quân mới
			beep(300.0, 0.08)
			_toast("Chưa nối được: tối đa 2 góc rẽ")
	else:
		_wrong(a, p)


func _use_hint() -> void:
	if hints <= 0:
		return
	var pr := _any_pair()
	if pr.size() == 0:
		_toast("Không còn cặp nối được, hãy dùng gió lốc")
		return
	hints -= 1
	hint_cells = pr
	hint_t = 2.5
	beep(740.0, 0.1)


func _use_shuffle() -> void:
	if shuffles <= 0:
		return
	shuffles -= 1
	sel = Vector2i(-1, -1)
	_reshuffle()
	beep(300.0, 0.2, "triangle")
	_toast("Đã xáo trộn bàn chơi")


func _use_bomb() -> void:
	if bombs <= 0:
		return
	var cells := _remaining()
	for i in cells.size():
		for j in range(i + 1, cells.size()):
			var a: Vector2i = cells[i]
			var b: Vector2i = cells[j]
			if grid[a.x][a.y]["pid"] == grid[b.x][b.y]["pid"]:
				bombs -= 1
				beep(120.0, 0.25, "square", 0.06)
				_do_match(a, b, [a, b])
				return


# ---------------------------------------------------------------- vòng lặp
func update_game(delta: float) -> void:
	t_anim += delta
	if state != S.PLAY:
		return
	if not practice:
		time_left -= delta
		if time_left <= 0.0:
			time_left = 0.0
			_game_over("Hết giờ!")
			return
	hint_t = maxf(0.0, hint_t - delta)
	if hint_t <= 0.0:
		hint_cells.clear()
	toast_t = maxf(0.0, toast_t - delta)
	for f in flash:
		f["t"] -= delta
	flash = flash.filter(func(f): return f["t"] > 0.0)
	for f in fades:
		f["t"] -= delta
	fades = fades.filter(func(f): return f["t"] > 0.0)
	for l in lasers:
		l["t"] -= delta
	lasers = lasers.filter(func(l): return l["t"] > 0.0)
	for p in particles:
		p["t"] -= delta
		p["pos"] += p["vel"] * delta
		p["vel"] += Vector2(0, 300) * delta
	particles = particles.filter(func(p): return p["t"] > 0.0)


func on_press(pos: Vector2) -> void:
	if state != S.PLAY:
		return
	var c := int((pos.x - X0) / CW) + 1
	var r := int((pos.y - Y0) / CH) + 1
	if pos.x < X0 or pos.y < Y0 or c < 1 or c > COLS - 2 or r < 1 or r > ROWS - 2:
		return
	_click_tile(Vector2i(r, c))


func on_key(k: int) -> void:
	if state == S.PLAY and (k == KEY_ESCAPE or k == KEY_P or k == KEY_SPACE):
		state = S.PAUSE
	elif state == S.PAUSE and (k == KEY_ESCAPE or k == KEY_P or k == KEY_SPACE):
		state = S.PLAY
	elif state == S.PLAY and k == KEY_H:
		_use_hint()


func on_button(id: String) -> void:
	if id.begins_with("mode"):
		mode = MODES[int(id.substr(4))][0]
		_save_prefs()
	elif id == "practice":
		practice = true
		_save_prefs()
	elif id == "challenge":
		practice = false
		_save_prefs()
	elif id == "speech":
		auto_speech = not auto_speech
		_save_prefs()
	elif id == "start" or id == "again":
		start_game()
	elif id == "menu":
		report_score(score, {"correct": cleared, "level": level})
		state = S.MENU
	elif id == "exit":
		report_score(score, {"correct": cleared, "level": level})
		post({"type": "game-exit"})
	elif id == "pause":
		if state == S.PLAY:
			state = S.PAUSE
	elif id == "resume":
		state = S.PLAY
	elif id == "hint" and state == S.PLAY:
		_use_hint()
	elif id == "shuffle" and state == S.PLAY:
		_use_shuffle()
	elif id == "bomb" and state == S.PLAY:
		_use_bomb()


# ---------------------------------------------------------------- vẽ
func draw_game() -> void:
	if state == S.MENU:
		_draw_menu()
		return
	_draw_table()
	_draw_tiles()
	_draw_fx()
	_draw_hud()
	_draw_bottom()
	if state == S.PAUSE:
		draw_rect(Rect2(0, 0, W, H), Color(0.02, 0.1, 0.07, 0.85))
		ctxt("TẠM DỪNG", W / 2.0, 330, 40, Color.WHITE)
		button("resume", Rect2(120, 370, 240, 56), "Chơi tiếp", Color("16a34a"), 24)
		button("menu", Rect2(120, 440, 240, 56), "Về màn hình chính", Color("475569"), 20)
	elif state == S.OVER:
		_draw_over()


func _draw_table() -> void:
	draw_rect(Rect2(0, 0, W, H), Color("14573d"))
	for i in 9:
		draw_rect(Rect2(0, i * 100.0, W, 50), Color(1, 1, 1, 0.025))
	# hoa văn thoi chìm
	for gy in range(0, 9):
		for gx in range(0, 6):
			var c := Vector2(gx * 96.0 + (48.0 if gy % 2 == 1 else 0.0), gy * 96.0)
			draw_colored_polygon(PackedVector2Array([c + Vector2(0, -10), c + Vector2(10, 0), c + Vector2(0, 10), c + Vector2(-10, 0)]), Color(1, 1, 1, 0.035))
	# viền vải tối ở rìa
	draw_rect(Rect2(0, 0, W, 6), Color(0, 0, 0, 0.18))
	draw_rect(Rect2(0, H - 6, W, 6), Color(0, 0, 0, 0.18))


func _fit_size(s: String, max_w: float, size: int, min_size: int) -> int:
	var sz := size
	while sz > min_size and font.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, sz).x > max_w:
		sz -= 1
	return sz


func _draw_tile(item: Dictionary, c: Vector2, selected: bool, alpha: float = 1.0, scale: float = 1.0, tint: Color = Color.WHITE) -> void:
	var w := TILE_W * scale
	var tn := "mj_tile_sel" if selected else "mj_tile"
	var mod := Color(tint.r, tint.g, tint.b, alpha)
	blit(tn, c, Vector2(w, w * 136.0 / 96.0), 0.0, mod)
	var fc := c + Vector2(0, -5.0 * scale)
	var s: String = item["text"]
	var col := Color(0.12, 0.13, 0.2, alpha)
	match item["type"]:
		"hanzi":
			var sz := 38 if s.length() <= 2 else (30 if s.length() == 3 else (24 if s.length() == 4 else 18))
			sz = int(sz * scale)
			col = Color(0.75, 0.1, 0.1, alpha) if selected else Color(0.12, 0.13, 0.2, alpha)
			txt(s, Vector2(fc.x - 33.0 * scale, fc.y + sz * 0.36), sz, col, HORIZONTAL_ALIGNMENT_CENTER, 66.0 * scale)
		"pinyin":
			var sz2 := _fit_size(s, 58.0, 19, 10)
			col = Color(0.05, 0.4, 0.3, alpha)
			txt(s, Vector2(fc.x - 33.0 * scale, fc.y + sz2 * 0.36), int(sz2 * scale), col, HORIZONTAL_ALIGNMENT_CENTER, 66.0 * scale)
		_:
			col = Color(0.35, 0.2, 0.05, alpha)
			wrap_center(s, Rect2(fc.x - 30.0, fc.y - 36.0, 60.0, 72.0), 13, col, 4)


func _draw_tiles() -> void:
	for r in range(1, ROWS - 1):
		for c in range(1, COLS - 1):
			var it = grid[r][c]
			if it == null:
				continue
			var p := Vector2i(r, c)
			var pos := _cell_pos(p)
			var selected := p == sel
			if selected:
				pos.y -= 4.0
			var tint := Color.WHITE
			if hint_cells.has(p):
				var k := 0.5 + 0.5 * sin(t_anim * 9.0)
				tint = Color(1.0, 1.0, 0.55 + 0.45 * (1.0 - k))
				pos.y -= 3.0 * k
			for f in flash:
				if f["cell"] == p:
					tint = Color(1.0, 0.5, 0.5)
					pos.x += sin(t_anim * 70.0) * 3.0
			_draw_tile(it, pos, selected, 1.0, 1.0, tint)


func _draw_fx() -> void:
	for f in fades:
		var k: float = f["t"] / 0.35
		_draw_tile(f["item"], f["pos"], true, k, 0.8 + 0.4 * (1.0 - k))
	for l in lasers:
		var pts: PackedVector2Array = PackedVector2Array(l["pts"])
		var a: float = clampf(l["t"] / 0.4, 0.0, 1.0)
		if pts.size() >= 2:
			draw_polyline(pts, Color(0.2, 0.9, 1.0, 0.35 * a), 10.0, true)
			draw_polyline(pts, Color(0.75, 1.0, 1.0, a), 4.0, true)
	for p in particles:
		draw_circle(p["pos"], 3.0, Color(p["col"].r, p["col"].g, p["col"].b, clampf(p["t"] * 2.0, 0.0, 1.0)))
	if toast_t > 0.0:
		var a := clampf(toast_t * 2.0, 0.0, 1.0)
		box(Rect2(30, 588, W - 60, 40), Color(0.02, 0.1, 0.07, 0.9 * a), 14, Color(0.98, 0.8, 0.08, a), 2)
		ctxt(toast_text, W / 2.0, 613, 16, Color(1, 1, 1, a))


func _draw_hud() -> void:
	box(Rect2(6, 6, W - 12, 44), COL_PANEL, 12)
	txt("Điểm", Vector2(18, 22), 10, Color("94a3b8"))
	txt(str(score), Vector2(18, 42), 20, Color("fde047"))
	txt("MÀN %d/%d" % [level, total_levels], Vector2(100, 22), 11, Color("86efac"))
	txt("Còn %d cặp" % pairs_left, Vector2(100, 42), 15, Color.WHITE)
	if combo >= 2:
		txt("Combo x%d" % combo, Vector2(214, 42), 15, Color("fb923c"))
	if practice:
		txt("Luyện tập", Vector2(340, 36), 13, Color("cbd5e1"))
	else:
		var frac := clampf(time_left / 150.0, 0.0, 1.0)
		var tc := Color("22c55e") if time_left > 30.0 else (Color("f59e0b") if time_left > 10.0 else Color("ef4444"))
		draw_rect(Rect2(318, 28, 100, 12), Color(1, 1, 1, 0.15))
		draw_rect(Rect2(318, 28, 100.0 * frac, 12), tc)
		txt("%d s" % int(ceil(time_left)), Vector2(322, 24), 12, tc)
	round_button("pause", Vector2(W - 30, 28), 15.0, "II", 13)
	# gợi ý ở rìa trên bàn
	ctxt("Nối 2 quân cùng cặp (tối đa 2 góc rẽ)", W / 2.0, 82, 13, Color(1, 1, 1, 0.65))


func _draw_bottom() -> void:
	# thông tin từ vừa ghép
	var by := 640.0
	box(Rect2(10, by - 18, W - 20, 40), COL_PANEL, 12)
	if last_info != "":
		ctxt(last_info, W / 2.0, by + 8, 16, Color("fde047"))
	else:
		ctxt("Chọn 2 quân cùng một cặp từ", W / 2.0, by + 8, 15, Color("94a3b8"))
	# nút trợ giúp
	var items := [["hint", "item_magnifier", hints, "Gợi ý"], ["shuffle", "item_wind", shuffles, "Xáo bài"], ["bomb", "item_bomb", bombs, "Bom"]]
	for i in 3:
		var it: Array = items[i]
		var r := Rect2(24 + i * 150, 676, 132, 100)
		var enabled: bool = int(it[2]) > 0
		buttons.append({"id": it[0], "rect": r})
		box(r, Color(0.06, 0.09, 0.16, 0.7 if enabled else 0.4), 16, Color(1, 1, 1, 0.3 if enabled else 0.1), 2)
		blit(it[1], Vector2(r.position.x + 34, r.position.y + 42), fit(it[1], 52.0), 0.0, Color.WHITE if enabled else Color(1, 1, 1, 0.35))
		txt("x%d" % int(it[2]), Vector2(r.position.x + 70, r.position.y + 50), 26, Color("fde047") if enabled else Color("64748b"))
		ctxt(String(it[3]), r.position.x + r.size.x / 2.0, r.position.y + 90, 13, Color("cbd5e1"))


func _draw_menu() -> void:
	draw_cover("res://assets/covers/cover_mahjong.jpg", Color("0b2e22"))
	if embedded:
		button("exit", Rect2(10, 10, 104, 34), "← Quay lại", Color(0.06, 0.09, 0.16, 0.75), 15)
	ctxt("MẠT CHƯỢC TỪ VỰNG", W / 2.0, 318, 34, Color("fde047"))
	ctxt("Nối cặp quân bài giống nhau, càng nhanh càng nhiều điểm", W / 2.0, 342, 13, Color("cbd5e1"))
	for i in MODES.size():
		button("mode%d" % i, Rect2(10 + i * 157, 364, 150, 42), MODES[i][1], Color("16a34a") if mode == MODES[i][0] else Color("334155"), 16)
	if competitive:
		ctxt("Chế độ thi đấu: có giới hạn thời gian, tính điểm xếp hạng", W / 2.0, 446, 14, Color("fde047"))
	else:
		button("practice", Rect2(10, 424, 228, 44), "Luyện tập (không giới hạn giờ)", Color("2563eb") if practice else Color("334155"), 14)
		button("challenge", Rect2(242, 424, 228, 44), "Thử thách (100 giây)", Color("2563eb") if not practice else Color("334155"), 15)
	button("speech", Rect2(110, 484, 260, 38), "Đọc từ tự động: %s" % ("Bật" if auto_speech else "Tắt"), Color("334155"), 14)
	if words.size() < 2:
		ctxt("Cần ít nhất 2 từ vựng để chơi", W / 2.0, 620, 16, Color("fca5a5"))
	else:
		button("start", Rect2(110, 560, 260, 64), "BẮT ĐẦU", Color("16a34a"), 28)
	ctxt("Kỷ lục: %d điểm  •  %d từ" % [best_score, words.size()], W / 2.0, 670, 14, Color("fde047"))
	ctxt("Mỗi màn 12 cặp. Qua màn thưởng thêm 50 giây", W / 2.0, 716, 12, Color("94a3b8"))
	ctxt("Trợ giúp: kính lúp, gió lốc, bom (dùng có hạn)", W / 2.0, 738, 12, Color("94a3b8"))


func _draw_over() -> void:
	draw_rect(Rect2(0, 0, W, H), Color(0.02, 0.1, 0.07, 0.97))
	blit("mj_tile", Vector2(W / 2.0, 120), Vector2(70, 99))
	ctxt("Hoàn thành tất cả!" if victory else "Kết thúc lượt chơi", W / 2.0, 214, 28, Color("fde047"))
	ctxt(over_reason, W / 2.0, 242, 15, Color("94a3b8"))
	var rows := [["Màn đạt được", "%d / %d" % [level, total_levels]], ["Điểm", str(score)], ["Cặp đã nối", str(cleared)], ["Combo cao nhất", "x%d" % max_combo], ["Kỷ lục", str(best_score)]]
	var y := 284.0
	for r in rows:
		txt(String(r[0]), Vector2(70, y), 18, Color("cbd5e1"))
		txt(String(r[1]), Vector2(250, y), 18, Color.WHITE, HORIZONTAL_ALIGNMENT_RIGHT, 160.0)
		y += 32.0
	if wrong_words.size() > 0:
		ctxt("Từ cần ôn lại", W / 2.0, 470, 15, Color("fca5a5"))
		var n := mini(wrong_words.size(), 4)
		for i in n:
			var w: Dictionary = wrong_words[i]
			ctxt("%s (%s) - %s" % [w["word"], w["pinyin"], short_meaning(String(w["meaning"]), 18)], W / 2.0, 496.0 + i * 24.0, 15, Color("e2e8f0"))
	button("again", Rect2(90, 632, 300, 58), "CHƠI LẠI", Color("16a34a"), 26)
	button("menu", Rect2(90, 704, 300, 50), "Về màn hình chính", Color("475569"), 18)
