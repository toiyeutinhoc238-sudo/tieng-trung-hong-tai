extends "res://base.gd"
# MÊ CUNG TỪ VỰNG (迷宫) - game Godot 4, màn hình ngang 960x540, góc nhìn từ trên xuống.
# Các module: config.gd (mọi thông số cân bằng + bảng độ khó), maze_gen.gd (sinh mê cung, BFS, đặt cổng),
# game.gd (người chơi, quái vật, vật phẩm, câu hỏi, chuyển màn, lưu tiến trình, giao diện).

const Cfg = preload("res://config.gd")
const MazeGen = preload("res://maze_gen.gd")

enum S { MENU, PLAY, PAUSE, TRANS, OVER }

const SAVE_PATH := "user://maze_save.txt"
const SAVE_VERSION := 3
const LETTERS := ["A", "B", "C", "D"]
const QMODES := {
	"zh-vi": "Chữ Hán → Tiếng Việt",
	"vi-zh": "Tiếng Việt → Chữ Hán",
	"zh-py": "Chữ Hán → Pinyin",
	"py-vi": "Pinyin → Tiếng Việt",
	"mix": "Hỗn hợp",
}
const QMODE_ORDER := ["zh-vi", "vi-zh", "zh-py", "py-vi", "mix"]
const CONTENT_PX := {"fire": 68.0, "water": 70.0, "earth": 80.0, "wind": 76.0, "spider": 93.0}
const MONSTER_SIZE := {"fire": 1.0, "water": 1.0, "earth": 1.05, "wind": 1.05, "spider": 1.2}
const DECOR := ["d_leaf", "d_flower_w", "d_flower_p", "d_plant", "d_rock", "d_bush_w", "d_tree_p", "d_tree_g", "d_rock_s", "d_rock_m", "d_tuft", "d_bush_p", "d_bush_w2"]
const PANEL := Rect2(124, 6, 712, 98)
const MAZE_TOP := 112.0
const MAZE_H := 424.0
const MAZE_MAX_W := 640.0

var state: int = S.MENU
# --- thiết lập trước khi vào game
var avatar: String = "girl"
var mode: String = "review"
var qmode: String = "zh-vi"
var sel_levels: Array = [1]
var levels: Array = []
var all_words: Array = []
var total_levels: int = 0 # 0 = chơi liên tục
var max_hearts: int = Cfg.DEFAULT_HEARTS
var save_on: bool = true
# --- lượt chơi
var rng := RandomNumberGenerator.new()
var level: int = 0
var hearts: int = 3
var score: int = 0
var solved: int = 0
var play_time: float = 0.0
var shield: bool = false
var since_item: int = 0
var mz: Dictionary = {}
var dist_start: PackedInt32Array = PackedInt32Array()
var gates: Array = []
var q: Dictionary = {}
var player: Dictionary = {}
var monsters: Array = []
var item: Dictionary = {}
var webs: Array = []
var decor: Array = []
var popups: Array = []
var last_sig: String = ""
var last_gates_sig: String = ""
var trans: Dictionary = {}
var over_msg: String = ""
var deck: Array = []
var ox: float = 0.0
var oy: float = 0.0
var T: float = 40.0
var pad_dir: Vector2 = Vector2.ZERO
var anim_t: float = 0.0
var autosave_t: float = 0.0
var has_save: bool = false
var sound_on: bool = true
var flash: float = 0.0
var fit_cache: Dictionary = {}
var fade: float = 0.0


func game_name() -> String:
	return "maze"


func on_ready_game() -> void:
	rng.randomize()
	var names: Array = []
	for who in ["girl", "boy"]:
		for r in 3:
			for c in 8:
				names.append("%s_%d_%d" % [who, r, c])
	for m in ["fire", "water", "earth", "wind", "spider"]:
		for r in 4:
			for c in 4:
				names.append("%s_%d_%d" % [m, r, c])
	for c in 6:
		names.append("spider_spit_%d" % c)
		names.append("web_%d" % c)
		for r in 4:
			names.append("portal_%d_%d" % [r, c])
	for n in ["t_floor", "t_wall", "t_grass"] + DECOR:
		names.append(n)
	for n in names:
		tex[n] = load("res://assets/sprites/%s.png" % n)
	var data = JSON.parse_string(FileAccess.get_file_as_string("res://data/vocabulary.json"))
	for e in data:
		var d: Dictionary = {"word": str(e["word"]), "pinyin": str(e["pinyin"]), "meaning": str(e["meaning"]), "level": int(e.get("level", 1))}
		all_words.append(d)
		if not levels.has(d["level"]):
			levels.append(d["level"])
	levels.sort()
	_check_save()


func on_words_changed() -> void:
	if competitive:
		mode = "compete"
		save_on = false
		total_levels = 0


func _pool() -> Array:
	if ext_words:
		return words
	var out: Array = []
	for w in all_words:
		if sel_levels.has(int(w["level"])):
			out.append(w)
	return out if out.size() >= 4 else all_words


# ---------------------------------------------------------------- bắt đầu / tiếp tục / lưu
func start_game() -> void:
	run_id += 1
	score_reported = false
	level = 0
	hearts = max_hearts
	score = 0
	solved = 0
	play_time = 0.0
	shield = false
	since_item = 0
	last_sig = ""
	last_gates_sig = ""
	deck = []
	popups = []
	webs = []
	trans = {}
	fade = 0.0
	if mode == "compete":
		save_on = false
	_next_level()
	state = S.PLAY
	post({"type": "game-progress", "run": run_id, "score": 0})


func _check_save() -> void:
	has_save = false
	if not FileAccess.file_exists(SAVE_PATH):
		return
	var d = str_to_var(FileAccess.get_file_as_string(SAVE_PATH))
	if typeof(d) == TYPE_DICTIONARY and int(d.get("version", 0)) == SAVE_VERSION and d.has("mz") and d.has("player") and d.has("q"):
		has_save = true


func _snapshot() -> Dictionary:
	return {
		"version": SAVE_VERSION, "avatar": avatar, "mode": mode, "qmode": qmode, "sel_levels": sel_levels, "total_levels": total_levels,
		"max_hearts": max_hearts, "level": level, "hearts": hearts, "score": score, "solved": solved, "play_time": play_time,
		"shield": shield, "since_item": since_item, "mz": mz, "gates": gates, "q": q, "player": player, "monsters": monsters,
		"item": item, "last_sig": last_sig, "last_gates_sig": last_gates_sig, "ext": ext_words,
	}


func _save_progress() -> void:
	if not save_on or mode == "compete" or state == S.OVER or mz.is_empty():
		return
	var f := FileAccess.open(SAVE_PATH + ".tmp", FileAccess.WRITE)
	if f == null:
		return
	f.store_string(var_to_str(_snapshot()))
	f.close()
	# ghi vào file tạm rồi đổi tên để tránh hỏng dữ liệu cũ
	var da := DirAccess.open("user://")
	if da != null:
		if da.file_exists("maze_save.txt"):
			da.remove("maze_save.txt")
		da.rename("maze_save.txt.tmp", "maze_save.txt")
	has_save = true


func _clear_save() -> void:
	var da := DirAccess.open("user://")
	if da != null and da.file_exists("maze_save.txt"):
		da.remove("maze_save.txt")
	has_save = false


func _load_progress() -> void:
	var d = str_to_var(FileAccess.get_file_as_string(SAVE_PATH))
	if typeof(d) != TYPE_DICTIONARY or int(d.get("version", 0)) != SAVE_VERSION:
		_clear_save()
		return
	if bool(d.get("ext", false)) != ext_words:
		_clear_save() # đã lưu với bộ từ khác
		return
	run_id += 1
	score_reported = false
	avatar = str(d["avatar"])
	mode = str(d["mode"])
	qmode = str(d["qmode"])
	sel_levels = d["sel_levels"]
	total_levels = int(d["total_levels"])
	max_hearts = int(d["max_hearts"])
	level = int(d["level"])
	hearts = int(d["hearts"])
	score = int(d["score"])
	solved = int(d["solved"])
	play_time = float(d["play_time"])
	shield = bool(d["shield"])
	since_item = int(d["since_item"])
	mz = d["mz"]
	gates = d["gates"]
	q = d["q"]
	player = d["player"]
	monsters = d["monsters"]
	item = d["item"]
	last_sig = str(d["last_sig"])
	last_gates_sig = str(d["last_gates_sig"])
	save_on = true
	webs = []
	popups = []
	trans = {}
	fade = 0.0
	dist_start = MazeGen.bfs(mz, mz["start"])
	_layout()
	_make_decor()
	deck = []
	state = S.PLAY
	autosave_t = 0.0


# ---------------------------------------------------------------- tạo màn
func _layout() -> void:
	var tw: int = mz["tw"]
	var th: int = mz["th"]
	T = clampf(floorf(minf(MAZE_H / th, MAZE_MAX_W / tw)), 30.0, 54.0)
	ox = floorf((W - tw * T) / 2.0)
	oy = floorf(MAZE_TOP + (MAZE_H - th * T) / 2.0)


func _next_level() -> void:
	level += 1
	var cfg := Cfg.level_cfg(level)
	var ok := false
	for attempt in 60:
		mz = MazeGen.generate(int(cfg["cw"]), int(cfg["ch"]), float(cfg["braid"]), rng)
		var sig := MazeGen.signature(mz)
		if sig == last_sig:
			continue
		var g := MazeGen.place_gates(mz, rng, last_gates_sig)
		if g.is_empty():
			continue
		# kiểm tra BFS: cả bốn cổng phải tới được từ lối vào
		dist_start = MazeGen.bfs(mz, mz["start"])
		var reach := true
		for c in g:
			if dist_start[c.y * int(mz["tw"]) + c.x] < 0:
				reach = false
		if not reach:
			continue
		last_sig = sig
		gates = []
		var gs := ""
		for i in 4:
			gates.append({"letter": LETTERS[i], "cell": g[i]})
			gs += "%d,%d;" % [g[i].x, g[i].y]
		last_gates_sig = gs
		ok = true
		break
	if not ok:
		push_error("Không sinh được mê cung hợp lệ")
	_layout()
	_make_decor()
	q = _make_question()
	var st: Vector2i = mz["start"]
	player = {"pos": Vector2(st.x + 0.5, st.y + 0.5), "face": 0, "moving": false, "slow_t": 0.0, "lock": 0.0}
	webs = []
	_spawn_monsters(cfg)
	_spawn_item()
	if level > 1 or true:
		popups.append({"text": "Màn %d" % level, "pos": Vector2(W / 2.0, 150), "t": 0.0, "col": Color("fde047"), "size": 34})
	autosave_t = 0.0
	_save_progress()


func _cell_center(c: Vector2i) -> Vector2:
	return Vector2(c.x + 0.5, c.y + 0.5)


func _gate_cells() -> Dictionary:
	var d := {}
	for g in gates:
		d[g["cell"]] = true
	return d


func _open_cells(min_dist: int) -> Array:
	var tw: int = mz["tw"]
	var th: int = mz["th"]
	var out: Array = []
	for y in range(1, th - 1):
		for x in range(1, tw - 1):
			if MazeGen.is_open(mz, x, y) and dist_start[y * tw + x] >= min_dist:
				out.append(Vector2i(x, y))
	return out


func _spawn_monsters(cfg: Dictionary) -> void:
	monsters = []
	var types: Array = []
	for t in ["fire", "water", "earth", "wind", "spider"]:
		for i in int(cfg[t]):
			types.append(t)
	types = types.slice(0, Cfg.MAX_MONSTERS)
	var taken := _gate_cells()
	for t in types:
		var m: Dictionary = {}
		for attempt in 40:
			if t == "fire" or t == "water":
				m = _make_patrol(t, taken, float(cfg["mult"]))
			else:
				m = _make_wanderer(t, taken, float(cfg["mult"]))
			if not m.is_empty():
				break
		if not m.is_empty() and monsters.size() < Cfg.MAX_MONSTERS:
			monsters.append(m)


func _make_patrol(type: String, taken: Dictionary, mult: float) -> Dictionary:
	var cells := _open_cells(Cfg.MONSTER_MIN_START_DIST)
	if cells.is_empty():
		return {}
	cells.shuffle()
	for c in cells:
		if taken.has(c):
			continue
		var d := Vector2i(1, 0) if rng.randf() < 0.5 else Vector2i(0, 1)
		var a: Vector2i = c
		var b: Vector2i = c
		var n := 0
		while n < Cfg.PATROL_HALF_LEN and _patrol_ok(a - d, taken):
			a -= d
			n += 1
		n = 0
		while n < Cfg.PATROL_HALF_LEN and _patrol_ok(b + d, taken):
			b += d
			n += 1
		if (a - b).length() < 2.0:
			continue
		var cc := a
		while true:
			taken[cc] = true
			if cc == b:
				break
			cc += d
		return {"type": type, "kind": "patrol", "pos": _cell_center(a), "a": _cell_center(a), "b": _cell_center(b), "tgt": _cell_center(b),
			"speed": float(Cfg.SPEED[type]) * mult, "face": 3 if d.x != 0 else 1, "t": rng.randf() * 4.0, "moving": true}
	return {}


func _patrol_ok(c: Vector2i, taken: Dictionary) -> bool:
	return MazeGen.is_open(mz, c.x, c.y) and not taken.has(c) and c.y < int(mz["th"]) - 1 and dist_start[c.y * int(mz["tw"]) + c.x] >= Cfg.MONSTER_MIN_START_DIST


func _make_wanderer(type: String, taken: Dictionary, mult: float) -> Dictionary:
	var mind := Cfg.SPIDER_MIN_START_DIST if type == "spider" else Cfg.MONSTER_MIN_START_DIST
	var cells := _open_cells(mind)
	if cells.is_empty():
		cells = _open_cells(Cfg.MONSTER_MIN_START_DIST)
	if cells.is_empty():
		return {}
	cells.shuffle()
	for c in cells:
		if taken.has(c):
			continue
		taken[c] = true
		var sp: float = float(Cfg.SPEED[type]) * mult
		return {"type": type, "kind": "spider" if type == "spider" else "wander", "pos": _cell_center(c), "home": c, "path": [], "wait": rng.randf_range(0.2, 1.0),
			"speed": sp, "face": 1, "t": rng.randf() * 4.0, "moving": false, "state": "patrol", "cd": 1.5, "lose": 0.0, "repath": 0.0, "spit": 0.0}
	return {}


func _spawn_item() -> void:
	item = {}
	since_item += 1
	if since_item < Cfg.ITEM_MIN_GAP:
		return
	var chance := 1.0 if since_item >= Cfg.ITEM_FORCE_GAP else Cfg.ITEM_CHANCE_AT_MIN
	if rng.randf() > chance:
		return
	var kind := "shield"
	if hearts < max_hearts and (shield or rng.randf() < 0.5):
		kind = "heart"
	elif shield:
		return # đã có khiên và đầy tim: không có gì để nhặt
	var cells := _open_cells(Cfg.ITEM_MIN_START_DIST)
	var gc := _gate_cells()
	cells.shuffle()
	for c in cells:
		if gc.has(c):
			continue
		var far := true
		for m in monsters:
			var ref: Vector2 = m["pos"]
			if (ref - _cell_center(c)).length() < Cfg.ITEM_MIN_MONSTER_DIST:
				far = false
			if m["kind"] == "patrol":
				for e in [m["a"], m["b"]]:
					if (e - _cell_center(c)).length() < 2.0:
						far = false
		if far:
			item = {"kind": kind, "cell": c, "t": 0.0}
			since_item = 0
			return


# ---------------------------------------------------------------- câu hỏi
func _short(m: String) -> String:
	return short_meaning(m, 26)


func _make_question() -> Dictionary:
	if deck.is_empty():
		deck = _pool().duplicate()
		deck.shuffle()
	var w: Dictionary = deck.pop_back()
	var qt := qmode
	if qt == "mix":
		qt = ["zh-vi", "vi-zh", "zh-py", "py-vi"][rng.randi() % 4]
	var field_q := "word" if (qt == "zh-vi" or qt == "zh-py") else ("meaning" if qt == "vi-zh" else "pinyin")
	var field_a := "meaning" if (qt == "zh-vi" or qt == "py-vi") else ("word" if qt == "vi-zh" else "pinyin")
	var ans_text := _short(String(w[field_a])) if field_a == "meaning" else String(w[field_a])
	var texts: Array = [ans_text]
	var pool := _pool()
	var guard := 0
	while texts.size() < 4 and guard < 300:
		guard += 1
		var o: Dictionary = pool[rng.randi() % pool.size()]
		var t := _short(String(o[field_a])) if field_a == "meaning" else String(o[field_a])
		if not texts.has(t) and o["word"] != w["word"]:
			texts.append(t)
	while texts.size() < 4:
		texts.append("?" + str(texts.size()))
	texts.shuffle()
	var qtext := _short(String(w[field_q])) if field_q == "meaning" else String(w[field_q])
	return {"qtext": qtext, "qtype": qt, "opts": texts, "ans": texts.find(ans_text), "word": String(w["word"]), "meaning": _short(String(w["meaning"]))}


# ---------------------------------------------------------------- cập nhật
func update_game(delta: float) -> void:
	anim_t += delta
	for p in popups:
		p["t"] = float(p["t"]) + delta
	popups = popups.filter(func(p): return float(p["t"]) < 1.3)
	flash = maxf(0.0, flash - delta * 2.0)
	if state == S.TRANS:
		_update_trans(delta)
		return
	if state != S.PLAY:
		return
	play_time += delta
	player["slow_t"] = maxf(0.0, float(player["slow_t"]) - delta)
	player["lock"] = maxf(0.0, float(player["lock"]) - delta)
	_update_player(delta)
	for m in monsters:
		_update_monster(m, delta)
	_update_webs(delta)
	_check_hits()
	_check_gates()
	_check_item()
	if item.size() > 0:
		item["t"] = float(item["t"]) + delta
	autosave_t += delta
	if autosave_t > 4.0:
		autosave_t = 0.0
		_save_progress()


func _wall_at(x: float, y: float) -> bool:
	return not MazeGen.is_open(mz, int(floorf(x)), int(floorf(y)))


func _blocked(p: Vector2, h: float) -> bool:
	return _wall_at(p.x - h, p.y - h) or _wall_at(p.x + h, p.y - h) or _wall_at(p.x - h, p.y + h) or _wall_at(p.x + h, p.y + h)


func _input_dir() -> Vector2:
	var d := Vector2.ZERO
	if Input.is_key_pressed(KEY_LEFT) or Input.is_key_pressed(KEY_A):
		d.x -= 1.0
	if Input.is_key_pressed(KEY_RIGHT) or Input.is_key_pressed(KEY_D):
		d.x += 1.0
	if Input.is_key_pressed(KEY_UP) or Input.is_key_pressed(KEY_W):
		d.y -= 1.0
	if Input.is_key_pressed(KEY_DOWN) or Input.is_key_pressed(KEY_S):
		d.y += 1.0
	if d == Vector2.ZERO:
		d = pad_dir
	# chỉ đi một trục mỗi lúc (ưu tiên trục ngang nếu bấm cả hai)
	if d.x != 0.0 and d.y != 0.0:
		d.y = 0.0
	return d


func _update_player(delta: float) -> void:
	var d := _input_dir()
	var pos: Vector2 = player["pos"]
	player["moving"] = d != Vector2.ZERO
	if d == Vector2.ZERO:
		return
	var spd: float = Cfg.PLAYER_SPEED * (Cfg.WEB_SLOW_MUL if float(player["slow_t"]) > 0.0 else 1.0)
	var step := spd * delta
	var h: float = Cfg.PLAYER_RADIUS
	# căn vào tâm hành lang theo trục vuông góc để rẽ góc dễ dàng
	var perp := Vector2(0, 1) if d.x != 0.0 else Vector2(1, 0)
	var cpos: float = floorf(pos.dot(perp)) + 0.5
	var err: float = cpos - pos.dot(perp)
	if absf(err) > 0.001 and absf(err) <= 0.5:
		var adj := clampf(err, -step, step)
		var np: Vector2 = pos + perp * adj
		if not _blocked(np, h):
			pos = np
	var np2: Vector2 = pos + d * step
	if not _blocked(np2, h):
		pos = np2
	else:
		# dừng sát tường
		var np3: Vector2 = pos + d * step * 0.5
		if not _blocked(np3, h):
			pos = np3
	player["pos"] = pos
	if d.x < 0.0:
		player["face"] = 2
	elif d.x > 0.0:
		player["face"] = 3
	elif d.y < 0.0:
		player["face"] = 0
	else:
		player["face"] = 1


func _cell_of(p: Vector2) -> Vector2i:
	return Vector2i(int(floorf(p.x)), int(floorf(p.y)))


func _face_from(v: Vector2, old: int) -> int:
	if v.length() < 0.001:
		return old
	if absf(v.x) > absf(v.y):
		return 3 if v.x > 0.0 else 2
	return 1 if v.y > 0.0 else 0


func _update_monster(m: Dictionary, delta: float) -> void:
	m["t"] = float(m["t"]) + delta
	match String(m["kind"]):
		"patrol":
			var pos: Vector2 = m["pos"]
			var tgt: Vector2 = m["tgt"]
			var to: Vector2 = tgt - pos
			var step: float = float(m["speed"]) * delta
			if to.length() <= step:
				m["pos"] = tgt
				m["tgt"] = m["a"] if tgt == m["b"] else m["b"]
			else:
				m["pos"] = pos + to.normalized() * step
				m["face"] = _face_from(to, int(m["face"]))
			m["moving"] = true
		"wander":
			_wander(m, delta, float(m["speed"]), Cfg.WANDER_RADIUS)
		"spider":
			_update_spider(m, delta)


# đi theo danh sách ô; khi hết đường thì chờ rồi chọn điểm mới trong bán kính quanh ô nhà
func _wander(m: Dictionary, delta: float, speed: float, radius: int) -> void:
	var path: Array = m["path"]
	if path.is_empty():
		m["moving"] = false
		m["wait"] = float(m["wait"]) - delta
		if float(m["wait"]) <= 0.0:
			var cur := _cell_of(m["pos"])
			var home: Vector2i = m["home"]
			var dist := MazeGen.bfs(mz, cur, _gate_cells())
			var tw: int = mz["tw"]
			var cand: Array = []
			var dh := MazeGen.bfs(mz, home, _gate_cells())
			for y in range(1, int(mz["th"]) - 1):
				for x in range(1, tw - 1):
					var dd: int = dist[y * tw + x]
					if dd >= 1 and dd <= radius and dh[y * tw + x] >= 0 and dh[y * tw + x] <= radius + 1 and dist_start[y * tw + x] >= 4:
						cand.append(Vector2i(x, y))
			if cand.size() > 0:
				var tgt: Vector2i = cand[rng.randi() % cand.size()]
				m["path"] = MazeGen.path(mz, cur, tgt, _gate_cells())
			m["wait"] = rng.randf_range(Cfg.WANDER_WAIT.x, Cfg.WANDER_WAIT.y)
		return
	m["moving"] = true
	var pos: Vector2 = m["pos"]
	var tgt2 := _cell_center(path[0])
	var to := tgt2 - pos
	var step := speed * delta
	if to.length() <= step:
		m["pos"] = tgt2
		path.pop_front()
		m["path"] = path
	else:
		m["pos"] = pos + to.normalized() * step
		m["face"] = _face_from(to, int(m["face"]))


func _path_len_to_player(m: Dictionary) -> int:
	var p := MazeGen.path(mz, _cell_of(m["pos"]), _cell_of(player["pos"]), _gate_cells())
	return p.size() if p.size() > 0 else 999


func _update_spider(m: Dictionary, delta: float) -> void:
	m["cd"] = maxf(0.0, float(m["cd"]) - delta)
	var st: String = m["state"]
	var pcell := _cell_of(player["pos"])
	var mcell := _cell_of(m["pos"])
	if st == "spit":
		m["spit"] = float(m["spit"]) - delta
		m["moving"] = false
		if float(m["spit"]) <= 0.0:
			m["state"] = "chase"
		return
	if st == "patrol":
		_wander(m, delta, float(m["speed"]), Cfg.SPIDER_PATROL_RADIUS)
		if _cell_of(player["pos"]).y < int(mz["th"]) - 1 and _path_len_to_player(m) <= Cfg.SPIDER_DETECT:
			m["state"] = "chase"
			m["lose"] = 0.0
			m["repath"] = 0.0
			m["path"] = []
		return
	# chase
	var plen := _path_len_to_player(m)
	if plen > Cfg.SPIDER_LOSE:
		m["lose"] = float(m["lose"]) + delta
		if float(m["lose"]) >= Cfg.SPIDER_LOSE_TIME:
			m["state"] = "patrol"
			m["path"] = []
			m["wait"] = 0.3
			return
	else:
		m["lose"] = 0.0
	# phun tơ: thẳng hàng, trong 2 ô, không bị tường chắn
	if float(m["cd"]) <= 0.0 and _web_clear(mcell, pcell):
		var dv := Vector2(pcell - mcell)
		m["face"] = _face_from(dv, int(m["face"]))
		m["state"] = "spit"
		m["spit"] = Cfg.WEB_WINDUP
		m["cd"] = Cfg.WEB_COOLDOWN
		var dir := dv.normalized() if dv.length() > 0.0 else Vector2(0, 1)
		webs.append({"pos": m["pos"], "dir": dir, "dist": 0.0, "t": 0.0, "delay": Cfg.WEB_WINDUP * 0.7, "hit": false})
		return
	m["repath"] = float(m["repath"]) - delta
	if float(m["repath"]) <= 0.0 or (m["path"] as Array).is_empty():
		m["path"] = MazeGen.path(mz, mcell, pcell, _gate_cells())
		m["repath"] = 0.35
	var path: Array = m["path"]
	if path.size() > 0:
		var tgt := _cell_center(path[0])
		var pos: Vector2 = m["pos"]
		var to := tgt - pos
		var step: float = float(Cfg.SPEED["spider_chase"]) * delta * (float(m["speed"]) / float(Cfg.SPEED["spider"]))
		m["moving"] = true
		if to.length() <= step:
			m["pos"] = tgt
			path.pop_front()
			m["path"] = path
		else:
			m["pos"] = pos + to.normalized() * step
			m["face"] = _face_from(to, int(m["face"]))
	else:
		m["moving"] = false


func _web_clear(a: Vector2i, b: Vector2i) -> bool:
	if a.x != b.x and a.y != b.y:
		return false
	var dist: int = absi(a.x - b.x) + absi(a.y - b.y)
	if dist == 0 or dist > Cfg.WEB_RANGE:
		return false
	var d := Vector2i(signi(b.x - a.x), signi(b.y - a.y))
	var c := a
	for i in dist:
		c += d
		if not MazeGen.is_open(mz, c.x, c.y):
			return false
	return true


func _update_webs(delta: float) -> void:
	for w in webs:
		w["t"] = float(w["t"]) + delta
		if float(w["delay"]) > 0.0:
			w["delay"] = float(w["delay"]) - delta
			continue
		var step: float = Cfg.WEB_SPEED * delta
		w["pos"] = w["pos"] + w["dir"] * step
		w["dist"] = float(w["dist"]) + step
		var p: Vector2 = w["pos"]
		if _wall_at(p.x, p.y) or float(w["dist"]) > Cfg.WEB_RANGE + 0.7:
			w["hit"] = true
		elif (p - (player["pos"] as Vector2)).length() < 0.5:
			w["hit"] = true
			_web_hit()
	webs = webs.filter(func(w): return not w["hit"])


func _web_hit() -> void:
	if shield and float(player["lock"]) <= 0.0:
		shield = false
		player["lock"] = 1.0
		_popup("Khiên đã chặn tơ!", Color("93c5fd"))
		_beep_shield()
		return
	if float(player["lock"]) > 0.0:
		return
	player["slow_t"] = Cfg.WEB_SLOW_TIME
	_popup("Bị tơ trói chân!", Color("e9d5ff"))
	if sound_on:
		beep(300.0, 0.15, "sine", 0.06)


func _check_hits() -> void:
	if float(player["lock"]) > 0.0:
		return
	var pp: Vector2 = player["pos"]
	for m in monsters:
		if ((m["pos"] as Vector2) - pp).length() < Cfg.MONSTER_HIT_DIST:
			_hurt(true)
			return


func _hurt(from_monster: bool) -> void:
	if from_monster and shield:
		shield = false
		player["lock"] = 1.0
		_popup("Khiên đã chặn!", Color("93c5fd"))
		_beep_shield()
		return
	hearts -= 1
	flash = 1.0
	_popup("-1 tim", Color("fca5a5"))
	if sound_on:
		beep(140.0, 0.25, "sawtooth", 0.08)
	if hearts <= 0:
		_game_over("Hết tim!")
		return
	# về điểm xuất phát; mê cung, cổng, câu hỏi giữ nguyên
	var st: Vector2i = mz["start"]
	player["pos"] = _cell_center(st)
	player["slow_t"] = 0.0
	player["lock"] = Cfg.HURT_LOCK
	player["face"] = 0
	webs = []
	_save_progress()


func _check_gates() -> void:
	var pp: Vector2 = player["pos"]
	for i in gates.size():
		var c: Vector2 = _cell_center(gates[i]["cell"])
		if (c - pp).length() < Cfg.GATE_RADIUS:
			if i == int(q["ans"]):
				_correct()
			else:
				_popup("Sai rồi!", Color("fca5a5"))
				_hurt(false)
			return


func _correct() -> void:
	solved += 1
	score += Cfg.SCORE_BASE + Cfg.SCORE_PER_LEVEL * level
	post({"type": "game-word", "word": String(q["word"]), "ok": true})
	post({"type": "game-progress", "run": run_id, "score": score})
	trans = {"phase": "celebrate", "t": 0.0}
	state = S.TRANS
	webs = []
	_beep_ok()


func _beep_ok() -> void:
	if not sound_on:
		return
	beep(523.0, 0.12, "sine", 0.08)
	await get_tree().create_timer(0.1).timeout
	beep(784.0, 0.2, "sine", 0.08)


func _update_trans(delta: float) -> void:
	trans["t"] = float(trans["t"]) + delta
	var t: float = trans["t"]
	match String(trans["phase"]):
		"celebrate", "out":
			# tối dần trong ~2 giây (nhân vật ăn mừng ở đầu giai đoạn này)
			fade = clampf(t / Cfg.FADE_OUT, 0.0, 1.0)
			trans["phase"] = "out"
			if t >= Cfg.FADE_OUT:
				if total_levels > 0 and level >= total_levels:
					_game_over("Hoàn thành %d màn!" % total_levels)
					fade = 0.0
					return
				_next_level()
				trans = {"phase": "in", "t": 0.0}
		"in":
			fade = 1.0 - clampf(t / Cfg.FADE_IN, 0.0, 1.0)
			if t >= Cfg.FADE_IN:
				fade = 0.0
				trans = {}
				state = S.PLAY


func _check_item() -> void:
	if item.is_empty():
		return
	var c := _cell_center(item["cell"])
	if (c - (player["pos"] as Vector2)).length() < 0.5:
		if item["kind"] == "shield":
			shield = true
			_popup("Nhặt được khiên!", Color("93c5fd"))
		else:
			if hearts >= max_hearts:
				return # đầy tim: không nhặt để tránh lãng phí
			hearts += 1
			_popup("+1 tim", Color("86efac"))
		_beep_shield()
		item = {}


func _game_over(msg: String) -> void:
	over_msg = msg
	state = S.OVER
	webs = []
	pad_dir = Vector2.ZERO
	_clear_save()
	if score > best_score:
		best_score = score
		save_best()
	if mode == "compete" or competitive:
		report_score(score, {"levels": solved})
	post({"type": "game-progress", "run": run_id, "score": score})


func _beep_shield() -> void:
	if sound_on:
		beep(660.0, 0.12, "triangle", 0.08)


func _popup(text: String, col: Color, size: int = 22) -> void:
	var p: Vector2 = player.get("pos", Vector2(1, 1))
	popups.append({"text": text, "pos": Vector2(ox + p.x * T, oy + p.y * T - T), "t": 0.0, "col": col, "size": size})


# ---------------------------------------------------------------- nhập liệu
func on_key(k: int) -> void:
	if state == S.PLAY:
		if k == KEY_P or k == KEY_ESCAPE:
			_pause()
	elif state == S.PAUSE:
		if k == KEY_P or k == KEY_ESCAPE or k == KEY_ENTER or k == KEY_SPACE:
			state = S.PLAY
	elif state == S.MENU:
		if k == KEY_ENTER or k == KEY_SPACE:
			start_game()
	elif state == S.OVER:
		if k == KEY_ENTER or k == KEY_SPACE:
			start_game()


func _pause() -> void:
	state = S.PAUSE
	pad_dir = Vector2.ZERO
	_save_progress()


func _pad_rects() -> Dictionary:
	var c := Vector2(88, 446)
	return {"up": Rect2(c.x - 24, c.y - 78, 48, 48), "down": Rect2(c.x - 24, c.y + 30, 48, 48), "left": Rect2(c.x - 76, c.y - 24, 48, 48), "right": Rect2(c.x + 28, c.y - 24, 48, 48)}


func _pad_from(pos: Vector2) -> Vector2:
	var r := _pad_rects()
	if (r["up"] as Rect2).grow(10).has_point(pos):
		return Vector2(0, -1)
	if (r["down"] as Rect2).grow(10).has_point(pos):
		return Vector2(0, 1)
	if (r["left"] as Rect2).grow(10).has_point(pos):
		return Vector2(-1, 0)
	if (r["right"] as Rect2).grow(10).has_point(pos):
		return Vector2(1, 0)
	return Vector2.ZERO


func on_press(pos: Vector2) -> void:
	if state == S.PLAY:
		pad_dir = _pad_from(pos)


func on_drag(pos: Vector2) -> void:
	if state == S.PLAY:
		pad_dir = _pad_from(pos)


func on_release(_pos: Vector2) -> void:
	pad_dir = Vector2.ZERO


func on_button(id: String) -> void:
	if id.begins_with("lvl"):
		var lv := int(id.substr(3))
		if sel_levels.has(lv):
			if sel_levels.size() > 1:
				sel_levels.erase(lv)
		else:
			sel_levels.append(lv)
	elif id.begins_with("av_"):
		avatar = id.substr(3)
	elif id.begins_with("qm_"):
		qmode = id.substr(3)
	elif id == "m_review":
		mode = "review"
		save_on = true
	elif id == "m_compete":
		mode = "compete"
		save_on = false
	elif id == "save_toggle":
		save_on = not save_on
	elif id.begins_with("h_"):
		max_hearts = int(id.substr(2))
	elif id.begins_with("n_"):
		total_levels = int(id.substr(2))
	elif id == "start" or id == "again":
		if mode == "review" and save_on and not competitive:
			pass
		start_game()
	elif id == "continue":
		_load_progress()
	elif id == "pause":
		_pause()
	elif id == "resume":
		state = S.PLAY
	elif id == "menu":
		_save_progress()
		state = S.MENU
		_check_save()
	elif id == "exit":
		_save_progress()
		if state == S.OVER or (mode == "compete" or competitive):
			report_score(score, {"levels": solved})
		if embedded:
			post({"type": "game-exit"})
		else:
			state = S.MENU
			_check_save()
	elif id == "sound":
		sound_on = not sound_on
	elif id == "del_save":
		_clear_save()


# ---------------------------------------------------------------- vẽ
func draw_game() -> void:
	draw_rect(Rect2(0, 0, W, H), Color("6aa84f"))
	if state == S.MENU:
		_draw_menu()
		return
	_draw_world()
	_draw_hud()
	if fade > 0.0:
		draw_rect(Rect2(0, 0, W, H), Color(0, 0, 0, fade))
	if flash > 0.0:
		draw_rect(Rect2(0, 0, W, H), Color(1, 0.15, 0.15, flash * 0.25))
	if state == S.PAUSE:
		_draw_pause()
	elif state == S.OVER:
		_draw_over()


func _make_decor() -> void:
	decor = []
	var maze_rect := Rect2(ox - 6, oy - 6, int(mz["tw"]) * T + 12, int(mz["th"]) * T + 12)
	var ui := [Rect2(0, 0, W, 108), Rect2(0, 360, 180, 180), Rect2(850, 0, 110, 200)]
	var tries := 0
	while decor.size() < 22 and tries < 400:
		tries += 1
		var name: String = DECOR[rng.randi() % DECOR.size()]
		var big: bool = name.begins_with("d_tree")
		var sz := Vector2(T * (1.9 if big else rng.randf_range(0.9, 1.5)), 0)
		var t: Texture2D = tex[name]
		sz.y = sz.x * t.get_height() / float(t.get_width())
		var p := Vector2(rng.randf_range(10, W - 10), rng.randf_range(MAZE_TOP, H - 6))
		var r := Rect2(p - Vector2(sz.x / 2.0, sz.y), sz)
		if r.intersects(maze_rect) or r.position.x < 0 or r.end.x > W or r.end.y > H + 4:
			continue
		var bad := false
		for u in ui:
			if r.intersects(u):
				bad = true
		for d in decor:
			if r.intersects(d["rect"]):
				bad = true
		if bad:
			continue
		decor.append({"name": name, "rect": r})
	decor.sort_custom(func(a, b): return (a["rect"] as Rect2).end.y < (b["rect"] as Rect2).end.y)


func _draw_world() -> void:
	var gt: Texture2D = tex["t_grass"]
	var gs := Vector2(gt.get_size())
	for y in range(0, int(H / gs.y) + 1):
		for x in range(0, int(W / gs.x) + 1):
			draw_texture(gt, Vector2(x * gs.x, y * gs.y))
	for d in decor:
		draw_texture_rect(tex[d["name"]], d["rect"], false)
	if mz.is_empty():
		return
	var tw: int = mz["tw"]
	var th: int = mz["th"]
	# nền đường đi
	for y in th:
		for x in tw:
			if MazeGen.is_open(mz, x, y):
				draw_texture_rect(tex["t_floor"], Rect2(ox + x * T, oy + y * T, T + 0.5, T + 0.5), false)
	# cổng đáp án
	for i in gates.size():
		_draw_gate(i)
	# vật phẩm
	if item.size() > 0:
		_draw_item()
	# tường (vẽ từ trên xuống để ô dưới phủ lên ô trên)
	var wt: Texture2D = tex["t_wall"]
	for y in th:
		for x in tw:
			if not MazeGen.is_open(mz, x, y):
				draw_texture_rect(wt, Rect2(ox + x * T - T * 0.04, oy + y * T - T * 0.12, T * 1.08, T * 1.16), false)
	# thực thể sắp theo độ sâu
	var ents: Array = []
	for m in monsters:
		ents.append([float((m["pos"] as Vector2).y), "m", m])
	ents.append([float((player["pos"] as Vector2).y), "p", player])
	ents.sort_custom(func(a, b): return a[0] < b[0])
	for e in ents:
		if e[1] == "m":
			_draw_monster(e[2])
		else:
			_draw_player()
	for w in webs:
		_draw_web(w)
	for p in popups:
		var k: float = float(p["t"]) / 1.3
		var col: Color = p["col"]
		col.a = 1.0 - k * k
		var pp: Vector2 = p["pos"] + Vector2(0, -46.0 * k)
		for o in [Vector2(-2, 0), Vector2(2, 0), Vector2(0, -2), Vector2(0, 2)]:
			draw_string(font, pp - Vector2(300, 0) + o, String(p["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, int(p["size"]), Color(0.1, 0.05, 0.02, col.a))
		draw_string(font, pp - Vector2(300, 0), String(p["text"]), HORIZONTAL_ALIGNMENT_CENTER, 600.0, int(p["size"]), col)


func _draw_gate(i: int) -> void:
	var c := _cell_center(gates[i]["cell"])
	var f := int(anim_t * 8.0) % 6
	var t: Texture2D = tex["portal_%d_%d" % [i, f]]
	var w := T * 1.3
	var h := w * t.get_height() / float(t.get_width())
	var cp := Vector2(ox + c.x * T, oy + c.y * T)
	draw_texture_rect(t, Rect2(cp - Vector2(w, h) / 2.0, Vector2(w, h)), false)
	var s: String = LETTERS[i]
	var fs := int(T * 0.52)
	for o in [Vector2(-2, 0), Vector2(2, 0), Vector2(0, -2), Vector2(0, 2)]:
		draw_string(font, cp + Vector2(-30, fs * 0.36) + o, s, HORIZONTAL_ALIGNMENT_CENTER, 60.0, fs, Color(0.05, 0.02, 0.1, 0.9))
	draw_string(font, cp + Vector2(-30, fs * 0.36), s, HORIZONTAL_ALIGNMENT_CENTER, 60.0, fs, Color.WHITE)


func _draw_item() -> void:
	var c := _cell_center(item["cell"])
	var bob := sin(float(item["t"]) * 4.0) * T * 0.06
	var cp := Vector2(ox + c.x * T, oy + c.y * T + bob)
	draw_circle(cp, T * 0.42, Color(1, 1, 1, 0.35))
	if item["kind"] == "shield":
		_shield_icon(cp, T * 0.62)
	else:
		heart(cp, T * 0.78, Color("ef4444"))


func _shield_icon(c: Vector2, s: float) -> void:
	var pts := PackedVector2Array([c + Vector2(-0.5, -0.5) * s, c + Vector2(0.5, -0.5) * s, c + Vector2(0.5, 0.05) * s, c + Vector2(0.0, 0.6) * s, c + Vector2(-0.5, 0.05) * s])
	draw_colored_polygon(pts, Color("3b82f6"))
	var inner := PackedVector2Array([c + Vector2(-0.34, -0.36) * s, c + Vector2(0.34, -0.36) * s, c + Vector2(0.34, 0.0) * s, c + Vector2(0.0, 0.4) * s, c + Vector2(-0.34, 0.0) * s])
	draw_colored_polygon(inner, Color("93c5fd"))
	draw_line(c + Vector2(0, -0.3) * s, c + Vector2(0, 0.3) * s, Color.WHITE, maxf(2.0, s * 0.1))
	draw_polyline(PackedVector2Array([pts[0], pts[1], pts[2], pts[3], pts[4], pts[0]]), Color("1e3a8a"), 2.0)


func _draw_player() -> void:
	var pos: Vector2 = player["pos"]
	var cp := Vector2(ox + pos.x * T, oy + pos.y * T)
	var face: int = player["face"]
	var row := 0
	var col0 := 0
	match face:
		0:
			row = 0
			col0 = 0
		1:
			row = 0
			col0 = 4
		2:
			row = 1
			col0 = 0
		3:
			row = 1
			col0 = 4
	var fr: int = col0 + (int(anim_t * 8.0) % 4 if bool(player["moving"]) else 0)
	if state == S.TRANS:
		row = 2
		fr = 4 + int(anim_t * 6.0) % 4
	elif state == S.OVER:
		row = 2
		fr = 3
	var t: Texture2D = tex["%s_%d_%d" % [avatar, row, fr]]
	var h := T * 1.4
	var w := h * t.get_width() / float(t.get_height())
	var tint := Color(1, 1, 1, 1)
	if float(player["slow_t"]) > 0.0:
		tint = Color(0.8, 0.85, 1.0, 1.0)
	if state == S.PLAY and float(player["lock"]) > 0.0 and int(anim_t * 14.0) % 2 == 0:
		tint.a = 0.5
	draw_texture_rect(t, Rect2(cp.x - w / 2.0, cp.y + T * 0.46 - h, w, h), false, tint)
	if shield:
		draw_circle(cp + Vector2(0, -T * 0.05), T * 0.62, Color(0.4, 0.65, 1.0, 0.22))
		draw_arc(cp + Vector2(0, -T * 0.05), T * 0.62, 0, TAU, 28, Color(0.55, 0.78, 1.0, 0.85), 2.5)
	if float(player["slow_t"]) > 0.0:
		var wt: Texture2D = tex["web_4"]
		var ws := T * 1.0
		draw_texture_rect(wt, Rect2(cp - Vector2(ws, ws) / 2.0 + Vector2(0, T * 0.1), Vector2(ws, ws)), false, Color(1, 1, 1, 0.8))


func _draw_monster(m: Dictionary) -> void:
	var type: String = m["type"]
	var pos: Vector2 = m["pos"]
	var cp := Vector2(ox + pos.x * T, oy + pos.y * T)
	var face: int = m["face"]
	var fr := int((float(m["t"]) * 6.0)) % 4 if bool(m["moving"]) else int(float(m["t"]) * 2.5) % 2 * 3
	var name: String
	if type == "spider" and String(m["state"]) == "spit":
		name = "spider_spit_%d" % mini(5, int((Cfg.WEB_WINDUP - float(m["spit"])) / Cfg.WEB_WINDUP * 6.0))
	else:
		name = "%s_%d_%d" % [type, face, fr]
	var t: Texture2D = tex[name]
	var content: float = float(CONTENT_PX[type])
	var k: float = T * float(MONSTER_SIZE[type]) / content
	var sz := Vector2(t.get_size()) * k
	if type == "fire" or type == "water":
		pass
	draw_texture_rect(t, Rect2(cp - sz / 2.0 + Vector2(0, T * 0.05), sz), false)
	if type == "spider" and String(m["state"]) == "chase":
		draw_string(font, cp + Vector2(-30, -T * 0.62), "!", HORIZONTAL_ALIGNMENT_CENTER, 60.0, int(T * 0.5), Color("fde047"))


func _draw_web(w: Dictionary) -> void:
	if float(w["delay"]) > 0.0:
		return
	var f := mini(2, int(float(w["t"]) * 10.0) % 3)
	var t: Texture2D = tex["web_%d" % f]
	var p: Vector2 = w["pos"]
	var cp := Vector2(ox + p.x * T, oy + p.y * T)
	var s := T * 1.1
	draw_set_transform(cp, (w["dir"] as Vector2).angle(), Vector2.ONE)
	draw_texture_rect(t, Rect2(-s / 2.0, -s / 2.0, s, s), false)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


# ---------------------------------------------------------------- giao diện
func _fit_size(text: String, w: float, max_lines: int, start: int, minimum: int) -> int:
	var key := "%s|%d|%d|%d" % [text, int(w), max_lines, start]
	if fit_cache.has(key):
		return int(fit_cache[key])
	var best := minimum
	for sz in range(start, minimum - 1, -1):
		var lh: float = font.get_height(sz)
		var dims: Vector2 = font.get_multiline_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, w, sz, 6)
		var widest := 0.0
		for word in text.split(" "):
			widest = maxf(widest, font.get_string_size(word, HORIZONTAL_ALIGNMENT_LEFT, -1, sz).x)
		if dims.y <= lh * (max_lines + 0.1) and widest <= w:
			best = sz
			break
	fit_cache[key] = best
	return best


func _text_box(text: String, rect: Rect2, start: int, minimum: int, col: Color, max_lines: int = 2) -> void:
	var sz := _fit_size(text, rect.size.x - 8.0, max_lines, start, minimum)
	var dims: Vector2 = font.get_multiline_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, rect.size.x - 8.0, sz, max_lines)
	var y := rect.position.y + (rect.size.y - dims.y) / 2.0 + font.get_ascent(sz)
	draw_multiline_string(font, Vector2(rect.position.x + 4.0, y), text, HORIZONTAL_ALIGNMENT_CENTER, rect.size.x - 8.0, sz, max_lines, col)


func _draw_hud() -> void:
	# bảng câu hỏi (trên cùng): câu hỏi + bốn phương án A-D
	box(PANEL, Color(0.06, 0.09, 0.16, 0.86), 18, Color(1, 1, 1, 0.18), 2)
	var qt: String = q.get("qtext", "")
	var is_zh_q: bool = String(q.get("qtype", "")) in ["zh-vi", "zh-py"]
	_text_box(qt, Rect2(PANEL.position.x + 8, PANEL.position.y + 4, PANEL.size.x - 16, 46), 40 if is_zh_q else 24, 16, Color("fde047"), 1)
	var opts: Array = q.get("opts", [])
	var is_zh_a: bool = String(q.get("qtype", "")) == "vi-zh"
	for i in opts.size():
		var r := Rect2(PANEL.position.x + 10 + i * 175.0, PANEL.position.y + 52, 168, 40)
		box(r, Color(1, 1, 1, 0.1), 10)
		var col: Color = [Color("60a5fa"), Color("c084fc"), Color("fb923c"), Color("4ade80")][i]
		draw_circle(Vector2(r.position.x + 17, r.position.y + 20), 12, col)
		draw_string(font, Vector2(r.position.x + 5, r.position.y + 26), LETTERS[i], HORIZONTAL_ALIGNMENT_CENTER, 24.0, 16, Color(0.05, 0.05, 0.1))
		_text_box(String(opts[i]), Rect2(r.position.x + 32, r.position.y, r.size.x - 34, r.size.y), 26 if is_zh_a else 16, 10, Color.WHITE, 2)
	# thông tin bên trái: màn, tim, điểm, khiên
	box(Rect2(8, 8, 108, 168), Color(0.06, 0.09, 0.16, 0.7), 14)
	draw_string(font, Vector2(8, 32), "Màn %d" % level, HORIZONTAL_ALIGNMENT_CENTER, 108.0, 20, Color("fde047"))
	for i in max_hearts:
		var hp := Vector2(34 + (i % 3) * 28, 56 + (i / 3) * 28)
		heart(hp, 24, Color("ef4444") if i < hearts else Color(1, 1, 1, 0.2))
	draw_string(font, Vector2(8, 120), "Điểm %d" % score, HORIZONTAL_ALIGNMENT_CENTER, 108.0, 16, Color.WHITE)
	var sc := Vector2(34, 150)
	if shield:
		_shield_icon(sc, 24)
		draw_string(font, Vector2(54, 156), "Khiên", HORIZONTAL_ALIGNMENT_LEFT, 56.0, 14, Color("93c5fd"))
	else:
		draw_string(font, Vector2(8, 156), "Chưa có khiên", HORIZONTAL_ALIGNMENT_CENTER, 108.0, 12, Color(1, 1, 1, 0.45))
	# nút bên phải
	round_button("exit", Vector2(900, 36), 22, "", 16, 0, 0.55)
	draw_line(Vector2(891, 27), Vector2(909, 45), Color.WHITE, 4.0)
	draw_line(Vector2(891, 45), Vector2(909, 27), Color.WHITE, 4.0)
	round_button("pause", Vector2(900, 92), 22, "", 16, 0, 0.55)
	draw_rect(Rect2(892, 82, 5, 20), Color.WHITE)
	draw_rect(Rect2(903, 82, 5, 20), Color.WHITE)
	round_button("sound", Vector2(900, 148), 22, "", 16, 0, 0.55)
	speaker_icon(Vector2(900, 148), 1.15)
	if not sound_on:
		draw_line(Vector2(888, 160), Vector2(912, 136), Color("ef4444"), 4.0)
	# phím điều hướng cảm ứng
	if state == S.PLAY or state == S.TRANS:
		var r := _pad_rects()
		for k in r:
			var rr: Rect2 = r[k]
			var on: bool = pad_dir == {"up": Vector2(0, -1), "down": Vector2(0, 1), "left": Vector2(-1, 0), "right": Vector2(1, 0)}[k]
			box(rr, Color(0.06, 0.09, 0.16, 0.7 if on else 0.45), 14, Color(1, 1, 1, 0.5), 2)
			var c := rr.get_center()
			var dv: Vector2 = {"up": Vector2(0, -1), "down": Vector2(0, 1), "left": Vector2(-1, 0), "right": Vector2(1, 0)}[k]
			var pr := Vector2(-dv.y, dv.x)
			draw_colored_polygon(PackedVector2Array([c + dv * 14, c - dv * 9 + pr * 11, c - dv * 9 - pr * 11]), Color(1, 1, 1, 0.9))


func _chip(id: String, rect: Rect2, label: String, on: bool, size: int = 17) -> void:
	buttons.append({"id": id, "rect": rect})
	box(rect, Color("2563eb") if on else Color("334155"), 12, Color(1, 1, 1, 0.35 if on else 0.12), 2)
	_text_box(label, rect, size, 11, Color.WHITE, 2)


func _draw_menu() -> void:
	draw_rect(Rect2(0, 0, W, H), Color("335c3a"))
	for i in 12:
		draw_texture_rect(tex["t_wall"], Rect2(i * 80.0 - 10, -20, 90, 100), false)
		draw_texture_rect(tex["t_floor"], Rect2(i * 80.0, H - 60, 80, 80), false)
	box(Rect2(40, 20, 880, 500), Color(0.06, 0.09, 0.16, 0.88), 22, Color(1, 1, 1, 0.15), 2)
	ctxt("迷宫  MÊ CUNG TỪ VỰNG", W / 2.0, 62, 30, Color("fde047"))
	# cột trái
	var lx := 70.0
	draw_string(font, Vector2(lx, 100), "Nhân vật", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("cbd5e1"))
	for i in 2:
		var who: String = ["girl", "boy"][i]
		var r := Rect2(lx + i * 100, 108, 92, 104)
		buttons.append({"id": "av_" + who, "rect": r})
		box(r, Color("2563eb") if avatar == who else Color("334155"), 14, Color(1, 1, 1, 0.3), 2)
		var t: Texture2D = tex["%s_0_4" % who]
		draw_texture_rect(t, Rect2(r.position.x + 12, r.position.y + 4, 68, 90), false)
		draw_string(font, Vector2(r.position.x, r.end.y - 4), "Nữ" if who == "girl" else "Nam", HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 14, Color.WHITE)
	var ext := ext_words
	if not competitive:
		draw_string(font, Vector2(lx, 240), "Chế độ", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("cbd5e1"))
		_chip("m_review", Rect2(lx, 248, 190, 40), "Ôn tập (lưu tiến trình)", mode == "review", 15)
		_chip("m_compete", Rect2(lx + 200, 248, 190, 40), "Thi đấu (không lưu)", mode == "compete", 15)
		if mode == "review":
			_chip("save_toggle", Rect2(lx, 296, 390, 34), "Lưu tiến trình: %s" % ("BẬT" if save_on else "TẮT"), save_on, 15)
	else:
		ctxt("Chế độ thi đấu • không lưu tiến trình", lx + 200, 262, 17, Color("fde047"))
	draw_string(font, Vector2(lx, 358), "Số tim", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("cbd5e1"))
	for i in 2:
		_chip("h_%d" % Cfg.MAX_HEARTS_OPTIONS[i], Rect2(lx + 70 + i * 66, 340, 60, 36), str(Cfg.MAX_HEARTS_OPTIONS[i]), max_hearts == int(Cfg.MAX_HEARTS_OPTIONS[i]))
	draw_string(font, Vector2(lx, 410), "Số màn", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("cbd5e1"))
	for i in 3:
		var n: int = [0, 10, 20][i]
		_chip("n_%d" % n, Rect2(lx + 70 + i * 106, 392, 100, 36), "Liên tục" if n == 0 else "%d màn" % n, total_levels == n, 15)
	# cột phải
	var rx := 500.0
	draw_string(font, Vector2(rx, 100), "Kiểu câu hỏi", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("cbd5e1"))
	for i in QMODE_ORDER.size():
		var id: String = QMODE_ORDER[i]
		var r2 := Rect2(rx + (i % 2) * 206, 108 + (i / 2) * 46, 198, 40)
		_chip("qm_" + id, r2, String(QMODES[id]), qmode == id, 15)
	if not ext and levels.size() > 0:
		draw_string(font, Vector2(rx, 270), "Cấp độ từ vựng", HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("cbd5e1"))
		for i in levels.size():
			var lv: int = levels[i]
			_chip("lvl%d" % lv, Rect2(rx + i * 100, 278, 92, 40), "HSK %d" % lv, sel_levels.has(lv))
	else:
		draw_string(font, Vector2(rx, 290), "%d từ vựng" % words.size(), HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("cbd5e1"))
	if has_save and not competitive:
		button("continue", Rect2(rx, 346, 300, 52), "TIẾP TỤC LƯỢT ĐÃ LƯU", Color("2563eb"), 19)
		button("del_save", Rect2(rx + 310, 346, 90, 52), "Xoá", Color("7f1d1d"), 16)
	button("start", Rect2(rx, 410, 400, 62), "BẮT ĐẦU", Color("16a34a"), 28)
	ctxt("Kỷ lục: %d điểm  •  Phím: ← ↑ ↓ → hoặc W A S D  •  P: tạm dừng" % best_score, W / 2.0, 504, 13, Color("94a3b8"))
	if embedded:
		button("exit", Rect2(52, 30, 74, 32), "Thoát", Color("475569"), 15)


func _draw_pause() -> void:
	draw_rect(Rect2(0, 0, W, H), Color(0.04, 0.06, 0.12, 0.6))
	box(Rect2(250, 130, 460, 280), Color(0.06, 0.09, 0.16, 0.92), 20, Color(1, 1, 1, 0.16), 2)
	ctxt("TẠM DỪNG", W / 2.0, 182, 32, Color("fde047"))
	var lines := ["Đi vào cổng có đáp án đúng để qua màn.", "Chọn sai hoặc chạm quái vật: mất 1 tim, về lối vào.", "Mê cung và câu hỏi giữ nguyên.", "Vật phẩm: khiên chặn 1 đòn, tim hồi 1 tim."]
	for i in lines.size():
		ctxt(lines[i], W / 2.0, 222 + i * 26, 16, Color("e2e8f0"))
	button("resume", Rect2(290, 340, 180, 52), "Tiếp tục", Color("16a34a"), 22)
	button("menu", Rect2(490, 340, 180, 52), "Về menu", Color("475569"), 22)


func _draw_over() -> void:
	draw_rect(Rect2(0, 0, W, H), Color(0.04, 0.06, 0.12, 0.72))
	box(Rect2(250, 90, 460, 360), Color(0.06, 0.09, 0.16, 0.94), 22, Color(1, 1, 1, 0.16), 2)
	ctxt("GAME OVER", W / 2.0, 146, 38, Color("f87171") if hearts <= 0 else Color("4ade80"))
	ctxt(over_msg, W / 2.0, 176, 17, Color("cbd5e1"))
	var rows := [["Số màn đã vượt qua", str(solved)], ["Câu trả lời đúng", str(solved)], ["Điểm", str(score)], ["Thời gian chơi", "%d:%02d" % [int(play_time) / 60, int(play_time) % 60]], ["Kỷ lục", str(best_score)]]
	for i in rows.size():
		var y := 214 + i * 36
		draw_string(font, Vector2(290, y), String(rows[i][0]), HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color("cbd5e1"))
		draw_string(font, Vector2(290, y), String(rows[i][1]), HORIZONTAL_ALIGNMENT_RIGHT, 380.0, 20, Color("fde047"))
	button("again", Rect2(280, 392, 190, 48), "Chơi lại", Color("16a34a"), 22)
	button("exit" if embedded else "menu", Rect2(490, 392, 190, 48), "Thoát" if embedded else "Về menu", Color("475569"), 22)
