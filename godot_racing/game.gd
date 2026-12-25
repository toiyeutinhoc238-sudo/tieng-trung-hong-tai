extends Node2D
# VOCABULARY RACING (词汇狂飙) - game đua xe ôn từ vựng tiếng Trung, 1 người chơi, 4 làn.
# Đồ hoạ: sprite trong assets/sprites (cắt từ assets/src/sheet.png), giao diện vẽ bằng code (_draw). Từ vựng tách riêng: res://data/vocabulary.json
#
# CÁCH CHỈNH NHANH (xem khối CẤU HÌNH bên dưới):
#   - Thời gian/câu và tốc độ theo giai đoạn: STAGES
#   - Số câu mỗi ván: TOTAL_QUESTIONS, số lượt chịu đựng: MAX_HEARTS
#   - Thêm/đổi từ vựng: sửa data/vocabulary.json (word, pinyin, meaning, level)

enum State { MENU, PLAY, PAUSE, RESULT }

# ---------------- CẤU HÌNH ----------------
const VOCAB_PATH := "res://data/vocabulary.json"
const TOTAL_QUESTIONS := 24
const MAX_HEARTS := 3
# speed: đơn vị/giây của mặt đường | time: giây giữa hai cổng câu hỏi liên tiếp | obst: mức chướng ngại vật 0..1
const STAGES := [
	{"name": "Giai đoạn 1", "speed": 220.0, "time": 7.0, "obst": 0.45},
	{"name": "Giai đoạn 2", "speed": 280.0, "time": 6.0, "obst": 0.7},
	{"name": "Giai đoạn 3", "speed": 340.0, "time": 5.0, "obst": 0.95},
]
const STAGE_LEN := 8 # số câu mỗi giai đoạn
# ------------------------------------------

const W := 480.0
const H := 800.0
const ROAD_X := 40.0
const LANES := 4
const LANE_W := 100.0
const ROAD_TOP := 0.0
const ROAD_BOTTOM := 800.0
const CAR_Y := 690.0
const CAR_W := 32.0
const CAR_H := 54.0
const BOARD_W := 80.0 # bề rộng "vùng chấm" của mỗi làn khi xe qua cổng
const ROW_GAP := 320.0
# ---- Phối cảnh một điểm tụ (camera sau xe) ----
const CENTER_X := 240.0
const HY := 296.0 # đường chân trời
const FOCAL := 520.0
const Z_FAR := 3500.0 # xa nhất còn vẽ
const Z_SPAWN := 3300.0 # cổng và hàng chướng ngại sinh ra ở đây (sát chân trời)
const Z_NEAR := -190.0
const HALF_ROAD := 200.0 # nửa bề rộng 4 làn
const SIDEWALK := 95.0
const GATE_MIN_GAP := 1200.0 # khoảng cách tối thiểu giữa 2 cổng (đơn vị)
const BLD_COUNT := 15
const WALK_SPEED := 60.0 # người đi bộ đi cùng chiều xe, chậm hơn xe
const LANE_COLORS := [Color("ef4444"), Color("3b82f6"), Color("f59e0b"), Color("10b981")]
const CJK_FONTS := ["Microsoft YaHei", "SimHei", "Noto Sans CJK SC", "Noto Sans SC", "PingFang SC", "WenQuanYi Micro Hei", "sans-serif"]

# ---- Đồ hoạ: sprite cắt từ assets/src/sheet.png (xem tools/extract_sprites.gd) ----
# tên chướng ngại: [sprite, chiều rộng vẽ]
# (đã bỏ các xe chạy trên đường: xe tải, xe buýt, cảnh sát... vì lẫn góc nhìn trước/sau, nhìn như bùng binh)
const OBST := {
	"cone": ["obs2_0", 46.0], "barrier": ["obs2_1", 84.0],
	"puddle": ["obs2_2", 104.0], "tires": ["obs2_3", 72.0], "spikes": ["obs2_4", 84.0], "spikes2": ["obs2_5", 84.0],
	"nogo": ["obs2_6", 92.0], "fence": ["obs2_7", 92.0], "crates": ["obs2_9", 72.0], "rocks": ["obs2_10", 84.0],
	"log": ["obs2_11", 92.0], "concrete": ["obs2_12", 88.0], "boxes": ["obs2_13", 72.0], "sign": ["obs2_14", 72.0],
	"sand": ["obs2_15", 92.0], "pothole": ["obs2_16", 92.0],
}
# đồ trang trí ven đường: tên sprite -> chiều cao thế giới (đơn vị; 1 làn rộng 100)
const PROP_H := {
	"prop_lamp_classic": 190.0, "prop_lamp_curve": 200.0, "prop_lamp_double": 190.0, "prop_lamp_globe": 180.0, "prop_lamp_lantern": 170.0,
	"prop_lantern_pole": 200.0, "prop_hanging": 170.0, "prop_traffic": 180.0, "prop_busstop": 170.0, "prop_planter_pink": 56.0,
	"prop_planter_yellow": 60.0, "prop_planter_stone": 60.0, "prop_pot_flower": 78.0, "prop_urn": 80.0, "prop_hydrant": 56.0,
	"prop_bins": 64.0, "prop_chalk": 74.0, "prop_stone_lantern": 84.0, "prop_fence_white": 50.0, "prop_bush_flower": 70.0,
	"prop_rocks_flower": 70.0, "prop_sakura": 230.0, "prop_bamboo": 210.0, "tree_a": 240.0, "tree_b": 250.0,
}
const LAMPS := ["prop_lamp_classic", "prop_lamp_curve", "prop_lamp_double", "prop_lamp_globe", "prop_lamp_lantern", "prop_lantern_pole", "prop_hanging"]
const SIDE_PROPS := ["prop_planter_pink", "prop_planter_yellow", "prop_planter_stone", "prop_pot_flower", "prop_urn", "prop_hydrant", "prop_bins", "prop_chalk", "prop_stone_lantern", "prop_fence_white", "prop_bush_flower"]
const TREES := ["tree_a", "tree_b", "prop_sakura", "prop_bamboo", "tree_a", "tree_b"]
# vật phẩm: [sprite, chiều rộng vẽ]
const ITEMS := {
	"boost": ["item_1", 58.0], "slow": ["item_2", 48.0], "shield": ["item_3", 46.0], "coin": ["item_4", 46.0],
	"x2": ["item_5", 56.0], "time": ["item_6", 48.0], "nitro": ["item_7", 48.0],
}
const ITEM_BAG := ["boost", "boost", "boost", "slow", "slow", "coin", "coin", "coin", "shield", "x2", "time", "nitro"]
const CAR_COUNT := 10
const CAR_DRAW_W := 52.0

var tex: Dictionary = {}
var sel_car: int = 0
var has_shield: bool = false
var x2_t: float = 0.0

var font: Font
# --- Tích hợp web (iframe): trang chủ gửi từ vựng vào, game gửi điểm ra ---
var embedded: bool = false
var ext_words: bool = false
var score_reported: bool = false
var run_id: int = 0
var js_cb = null
var state: int = State.MENU
var words: Array = []
var levels: Array = []
var sel_levels: Array = []
var time_override: float = 0.0 # 0 = tự động theo giai đoạn
var best_score: int = 0

var pool: Array = []
var deck: Array = []
var deck_i: int = 0

# trạng thái ván chơi
var lane: int = 1
var car_x: float = 0.0
var effects: Array = []
var score: int = 0
var combo: int = 0
var n_correct: int = 0
var n_wrong: int = 0
var n_missed: int = 0
var hits: int = 0
var bonus_pts: int = 0
var hearts: int = MAX_HEARTS
var play_time: float = 0.0
var distance: float = 0.0
var gates: Array = [] # chuỗi cổng câu hỏi đang chạy về phía xe
var gates_spawned: int = 0
var next_gap: float = 1600.0
var fin_wait: float = 0.0
var scen: Array = [] # cảnh vật ven đường
var edge: Dictionary = {}
var bld_bag: Dictionary = {}
var q_index: int = 0
var question = null
var q_resolved: bool = false
var q_wait: float = 0.0
var q_time_total: float = 10.0
var board_dist: float = 0.0 # khoảng cách đến cổng gần nhất chưa chấm (cho HUD)
var chosen_lane: int = -1
var spawn_acc: float = 0.0
var safe_lane: int = 1
var obstacles: Array = []
var items: Array = []
var popups: Array = []
var shake: float = 0.0
var invuln: float = 0.0
var flash: float = 0.0
var finish_reason: String = ""
var rank_letter: String = "D"

var buttons: Array = []
var press_pos: Vector2 = Vector2.ZERO
var pressing: bool = false
var swiped: bool = false


func _ready() -> void:
	# Font Trung nhúng sẵn (chạy được trên web); font hệ thống chỉ là dự phòng khi chạy trên máy
	var ff: FontFile = load("res://assets/fonts/NotoSansSC-subset.otf")
	var sysf := SystemFont.new()
	sysf.font_names = PackedStringArray(CJK_FONTS)
	ff.fallbacks = [load("res://assets/fonts/HTKai-subset.ttf"), sysf] # chữ Hán dùng Khải thể
	font = ff
	_load_textures()
	_load_vocab()
	_load_best()
	randomize()
	_setup_web()


func _load_textures() -> void:
	var names: Array = ["cover", "sky"]
	for i in CAR_COUNT:
		names.append("car2_%d" % i)
	for k in OBST:
		names.append(OBST[k][0])
	for k in ITEMS:
		names.append(ITEMS[k][0])
	for i in BLD_COUNT:
		names.append("bld_%d" % i)
	for k in PROP_H:
		names.append(k)
	for g in 16:
		for f in 4:
			if ResourceLoader.exists("res://assets/sprites/ped_%d_%d.png" % [g, f]):
				names.append("ped_%d_%d" % [g, f])
	for n in names:
		var p := "res://assets/sprites/%s.png" % n
		tex[n] = load(p) if ResourceLoader.exists(p) else load("res://assets/sprites/%s.svg" % n)


# kích thước vẽ của sprite khi cố định chiều rộng
func _fit(name: String, width: float) -> Vector2:
	var t: Texture2D = tex[name]
	return Vector2(width, width * float(t.get_height()) / float(t.get_width()))


func _blit(name: String, center: Vector2, size: Vector2, mod: Color = Color.WHITE) -> void:
	draw_texture_rect(tex[name], Rect2(center - size / 2.0, size), false, mod)


func _setup_web() -> void:
	if not OS.has_feature("web"):
		return
	embedded = true
	js_cb = JavaScriptBridge.create_callback(_on_js_message)
	JavaScriptBridge.get_interface("window").addEventListener("message", js_cb)
	_post({"type": "racing-ready"})


func _post(d: Dictionary) -> void:
	if not embedded:
		return
	var js := JSON.stringify(d).replace("\\", "\\\\").replace("'", "\\'")
	JavaScriptBridge.eval("window.parent.postMessage(JSON.parse('%s'), window.location.origin)" % js)


func _on_js_message(args: Array) -> void:
	var ev = args[0]
	var origin := str(ev.origin)
	if origin != str(JavaScriptBridge.eval("window.location.origin")):
		return
	var d = ev.data
	if typeof(d) != TYPE_OBJECT or str(d.type) != "racing-words":
		return
	var arr = JSON.parse_string(str(d.json))
	if typeof(arr) != TYPE_ARRAY:
		return
	var list: Array = []
	for e in arr:
		if typeof(e) == TYPE_DICTIONARY and e.get("word", "") != "" and e.get("pinyin", "") != "" and e.get("meaning", "") != "":
			list.append({"word": str(e["word"]), "pinyin": str(e["pinyin"]), "meaning": str(e["meaning"]), "level": 0})
	if list.size() > 0:
		words = list
		levels = []
		sel_levels = []
		ext_words = true


func _report_score() -> void:
	if score_reported or score <= 0:
		return
	score_reported = true
	_post({"type": "racing-score", "run": run_id, "score": score, "correct": n_correct, "wrong": n_wrong, "missed": n_missed})


func _load_vocab() -> void:
	var txt := FileAccess.get_file_as_string(VOCAB_PATH)
	var data = JSON.parse_string(txt)
	if typeof(data) != TYPE_ARRAY:
		push_error("Không đọc được " + VOCAB_PATH)
		return
	for w in data:
		var d: Dictionary = w
		d["level"] = int(d.get("level", 1))
		words.append(d)
		if not levels.has(d["level"]):
			levels.append(d["level"])
	levels.sort()
	sel_levels = [levels[0]] if levels.size() > 0 else []


func _load_best() -> void:
	var cf := ConfigFile.new()
	if cf.load("user://racing.cfg") == OK:
		best_score = int(cf.get_value("race", "best", 0))
		sel_car = clampi(int(cf.get_value("race", "car", 0)), 0, CAR_COUNT - 1)


func _save_best() -> void:
	var cf := ConfigFile.new()
	cf.set_value("race", "best", best_score)
	cf.set_value("race", "car", sel_car)
	cf.save("user://racing.cfg")


# ======================================================================
# Điều khiển / vòng lặp
# ======================================================================
# ---- phép chiếu phối cảnh: X = toạ độ ngang (0 = giữa đường), z = khoảng cách phía trước xe ----
func kk(z: float) -> float:
	return FOCAL / (FOCAL + z)


func sx(X: float, z: float) -> float:
	return CENTER_X + X * kk(z)


func sy(z: float, h: float = 0.0) -> float:
	var k := kk(z)
	return HY + (CAR_Y - HY) * k - h * k


func lane_wx(i: int) -> float:
	return (float(i) - 1.5) * LANE_W


func lane_x(i: int) -> float:
	return ROAD_X + LANE_W * i + LANE_W / 2.0


# ---------------- Cảnh vật hai bên đường ----------------
func _next_bld(side: int) -> int:
	var key := "b%d" % side
	if not bld_bag.has(key) or bld_bag[key].is_empty():
		var bag: Array = range(BLD_COUNT)
		bag.shuffle()
		bld_bag[key] = bag
	return int(bld_bag[key].pop_back())


func _add_scen(spr: String, X: float, z: float, h: float, extra: Dictionary = {}) -> void:
	var o := {"spr": spr, "X": X, "z": z, "h": h}
	o.merge(extra)
	scen.append(o)


func _add_building(X_side: int, z: float, w: float, layer_x: float) -> void:
	var idx := _next_bld(X_side)
	var t: Texture2D = tex["bld_%d" % idx]
	var h := w * float(t.get_height()) / float(t.get_width())
	_add_scen("bld_%d" % idx, X_side * (layer_x + w * 0.5), z, h)


func _reset_scenery() -> void:
	scen.clear()
	bld_bag.clear()
	for side in [-1, 1]:
		for k in ["b", "o", "l", "p", "w"]:
			edge["%s%d" % [k, side]] = Z_NEAR - 160.0 - randf() * 80.0
	_gen_scenery()


func _gen_scenery() -> void:
	for side in [-1, 1]:
		# lớp 1: dãy nhà/cửa hàng sát vỉa hè, nối liền nhau
		var kb := "b%d" % side
		while edge[kb] < Z_FAR:
			var w := 215.0 + randf() * 30.0
			edge[kb] += w * 0.6 + randf() * 24.0
			_add_building(side, edge[kb], w, HALF_ROAD + SIDEWALK + 12.0)
		# lớp 2: cây lớn, nhà nhỏ, bụi hoa ở phía sau, lấp khoảng trống
		var ko := "o%d" % side
		while edge[ko] < Z_FAR:
			edge[ko] += 110.0 + randf() * 110.0
			var r := randf()
			var X: float = side * (560.0 + randf() * 190.0)
			if r < 0.42:
				var nm: String = TREES[randi() % TREES.size()]
				_add_scen(nm, X, edge[ko], PROP_H[nm] * (0.9 + randf() * 0.3))
			elif r < 0.72:
				_add_building(side, edge[ko], 170.0 + randf() * 40.0, 520.0 + randf() * 150.0)
			else:
				var nm2: String = ["prop_bush_flower", "prop_rocks_flower", "prop_sakura"][randi() % 3]
				_add_scen(nm2, X, edge[ko], PROP_H[nm2])
		# cột đèn dọc mép vỉa hè
		var kl := "l%d" % side
		while edge[kl] < Z_FAR:
			edge[kl] += 400.0 + randf() * 70.0
			var lamp: String = LAMPS[randi() % LAMPS.size()]
			_add_scen(lamp, side * (HALF_ROAD + 18.0), edge[kl], PROP_H[lamp], {"flip": lamp == "prop_lamp_curve" and side > 0})
		# tiểu cảnh trên vỉa hè: bồn hoa, hàng rào, vòi nước...
		var kp := "p%d" % side
		while edge[kp] < Z_FAR:
			edge[kp] += 150.0 + randf() * 140.0
			var pn: String = SIDE_PROPS[randi() % SIDE_PROPS.size()]
			if randf() < 0.05:
				pn = "prop_busstop"
			_add_scen(pn, side * (HALF_ROAD + SIDEWALK - 24.0 + randf() * 12.0), edge[kp], PROP_H[pn])
		# người đi bộ trên vỉa hè
		var kw := "w%d" % side
		while edge[kw] < Z_FAR:
			edge[kw] += 700.0 + randf() * 800.0
			var g := randi() % 16
			var nf := 0
			for f in 4:
				if tex.has("ped_%d_%d" % [g, f]):
					nf = f + 1
			if nf > 0:
				_add_scen("ped_%d_0" % g, side * (HALF_ROAD + 38.0 + randf() * 34.0), edge[kw], 58.0, {"ped": g, "nf": nf, "ph": randf() * 4.0, "vs": WALK_SPEED})


func _update_scenery(delta: float, v: float) -> void:
	for sc in scen:
		sc["z"] = float(sc["z"]) - (v - float(sc.get("vs", 0.0))) * delta
	scen = scen.filter(func(sc): return float(sc["z"]) > Z_NEAR - 140.0)
	for k in edge.keys():
		edge[k] = float(edge[k]) - v * delta
	_gen_scenery()


func stage_idx() -> int:
	return clampi(q_index / STAGE_LEN, 0, STAGES.size() - 1)


func stage() -> Dictionary:
	return STAGES[stage_idx()]


func q_time() -> float:
	return time_override if time_override > 0.0 else float(stage()["time"])


func speed_mult() -> float:
	var m := 1.0
	for e in effects:
		m *= float(e[0])
	return clampf(m, 0.4, 1.9)


func start_game() -> void:
	if words.size() < 4:
		return
	score_reported = false
	run_id += 1
	pool = []
	for w in words:
		if sel_levels.has(w["level"]):
			pool.append(w)
	if pool.size() < 8:
		pool = words.duplicate()
	deck = pool.duplicate()
	deck.shuffle()
	deck_i = 0
	lane = 1
	car_x = lane_x(lane)
	effects.clear()
	score = 0
	combo = 0
	n_correct = 0
	n_wrong = 0
	n_missed = 0
	hits = 0
	bonus_pts = 0
	hearts = MAX_HEARTS
	play_time = 0.0
	distance = 0.0
	q_index = 0
	question = null
	q_resolved = false
	q_wait = 1.2
	board_dist = 0.0
	gates.clear()
	gates_spawned = 0
	fin_wait = 0.0
	spawn_acc = 0.0
	safe_lane = 1
	has_shield = false
	x2_t = 0.0
	obstacles.clear()
	items.clear()
	_reset_scenery()
	next_gap = _gap_for(0)
	_make_gate(Z_SPAWN - next_gap - 80.0)
	popups.clear()
	shake = 0.0
	invuln = 0.0
	flash = 0.0
	state = State.PLAY


func move_lane(d: int) -> void:
	if state != State.PLAY:
		return
	lane = clampi(lane + d, 0, LANES - 1)


func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		var k: int = event.keycode
		if state == State.PLAY:
			if k == KEY_LEFT or k == KEY_A:
				move_lane(-1)
			elif k == KEY_RIGHT or k == KEY_D:
				move_lane(1)
			elif k == KEY_P or k == KEY_ESCAPE:
				state = State.PAUSE
		elif state == State.PAUSE:
			if k == KEY_P or k == KEY_ESCAPE or k == KEY_ENTER or k == KEY_SPACE:
				state = State.PLAY
		elif state == State.MENU:
			if k == KEY_ENTER or k == KEY_SPACE:
				start_game()
		elif state == State.RESULT:
			if k == KEY_ENTER or k == KEY_SPACE:
				start_game()
			elif k == KEY_ESCAPE:
				state = State.MENU
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			pressing = true
			swiped = false
			press_pos = event.position
			_click_buttons(event.position)
		else:
			if pressing and not swiped and state == State.PLAY:
				var p: Vector2 = event.position
				if p.y > ROAD_TOP and p.y < ROAD_BOTTOM:
					move_lane(-1 if p.x < W / 2.0 else 1)
			pressing = false
	elif event is InputEventMouseMotion and pressing and state == State.PLAY:
		var dx: float = event.position.x - press_pos.x
		if absf(dx) > 36.0:
			move_lane(-1 if dx < 0.0 else 1)
			press_pos = event.position
			swiped = true


func _click_buttons(p: Vector2) -> void:
	for b in buttons:
		var r: Rect2 = b["rect"]
		if r.has_point(p):
			_do_button(String(b["id"]))
			pressing = false
			return


func _do_button(id: String) -> void:
	if id.begins_with("car"):
		sel_car = int(id.substr(3))
		_save_best()
	elif id.begins_with("lvl"):
		var lv := int(id.substr(3))
		if sel_levels.has(lv):
			if sel_levels.size() > 1:
				sel_levels.erase(lv)
		else:
			sel_levels.append(lv)
	elif id == "t_minus":
		time_override = 0.0 if time_override <= 5.0 else time_override - 1.0
	elif id == "t_plus":
		time_override = 5.0 if time_override <= 0.0 else minf(15.0, time_override + 1.0)
	elif id == "start" or id == "again":
		start_game()
	elif id == "menu":
		_report_score()
		state = State.MENU
	elif id == "exit":
		_report_score()
		_post({"type": "racing-exit"})
	elif id == "left":
		move_lane(-1)
	elif id == "right":
		move_lane(1)
	elif id == "pause":
		state = State.PAUSE
	elif id == "resume":
		state = State.PLAY


func _process(delta: float) -> void:
	delta = minf(delta, 0.05)
	if state == State.PLAY:
		_update(delta)
	queue_redraw()


# ======================================================================
# Logic ván chơi
# ======================================================================
func _update(delta: float) -> void:
	var m := speed_mult()
	var v: float = float(stage()["speed"]) * m
	play_time += delta
	distance += v * delta
	x2_t = maxf(0.0, x2_t - delta)
	car_x = move_toward(car_x, lane_x(lane), 1200.0 * delta)
	shake = maxf(0.0, shake - delta * 4.0)
	invuln = maxf(0.0, invuln - delta)
	flash = maxf(0.0, flash - delta * 2.5)
	for e in effects:
		e[1] = float(e[1]) - delta
	effects = effects.filter(func(e): return float(e[1]) > 0.0)

	_update_gates(delta, v)

	# sinh hàng chướng ngại vật / vật phẩm ở chân trời
	spawn_acc += v * delta
	if spawn_acc >= ROW_GAP:
		spawn_acc = 0.0
		if not _gate_near(Z_SPAWN + 60.0, 380.0):
			_spawn_row()

	for o in obstacles:
		o["z"] = float(o["z"]) - v * delta
	for it in items:
		it["z"] = float(it["z"]) - v * delta
	obstacles = obstacles.filter(func(o): return float(o["z"]) > Z_NEAR - 40.0)
	items = items.filter(func(it): return float(it["z"]) > Z_NEAR - 40.0)
	_update_scenery(delta, v)

	_check_collisions()

	for p in popups:
		p["t"] = float(p["t"]) - delta
	popups = popups.filter(func(p): return float(p["t"]) > 0.0)

	if hearts <= 0:
		_finish("Hết lượt chịu đựng!")
		return
	if gates_spawned >= TOTAL_QUESTIONS and question == null and gates.all(func(g): return g["resolved"]):
		fin_wait += delta
		if fin_wait > 1.3:
			_finish("Hoàn thành %d câu!" % TOTAL_QUESTIONS)


func _spawn_row() -> void:
	var st := stage()
	var o: float = float(st["obst"])
	var blocked: Array = []
	var cnt := 0
	var r := randf()
	if r < o:
		cnt = 1
		if randf() < o - 0.3:
			cnt = 2
		if stage_idx() == 2 and randf() < 0.25:
			cnt = 3
	# Công bằng: làn luôn thông của hàng này lệch tối đa 1 làn so với hàng trước,
	# nên người chơi luôn kịp né dù có tới 3 làn bị chặn.
	safe_lane = clampi(safe_lane + (randi() % 3) - 1, 0, LANES - 1)
	var lanes_all := []
	for l in LANES:
		if l != safe_lane:
			lanes_all.append(l)
	lanes_all.shuffle()
	for i in cnt:
		blocked.append(lanes_all[i])
	var kinds: Array = OBST.keys()
	for l in blocked:
		var kind: String = kinds[randi() % kinds.size()]
		obstacles.append({"lane": l, "z": Z_SPAWN + 60.0, "kind": kind, "w": float(OBST[kind][1])})
	# vật phẩm ở một làn trống (độc lập với câu hỏi)
	if randf() < 0.35:
		var free: Array = []
		for l in 4:
			if not blocked.has(l):
				free.append(l)
		var l2: int = free[randi() % free.size()]
		items.append({"lane": l2, "z": Z_SPAWN + 60.0 + ROW_GAP * 0.5, "kind": ITEM_BAG[randi() % ITEM_BAG.size()]})


func _check_collisions() -> void:
	var cl := car_x - CENTER_X # toạ độ ngang của xe trên mặt đường
	var car_hw := 22.0
	for o in obstacles.duplicate():
		var oz: float = float(o["z"])
		if oz > 42.0 or oz < -42.0:
			continue
		var ox := lane_wx(int(o["lane"]))
		var hw := float(o["w"]) * (0.42 if o["kind"] != "puddle" else 0.46)
		if absf(ox - cl) < hw + car_hw:
			obstacles.erase(o)
			if o["kind"] == "puddle":
				_add_effect(0.55, 1.6)
				score = maxi(0, score - 10)
				_popup("Vũng nước! -10", Color("7dd3fc"))
			elif has_shield:
				has_shield = false
				invuln = 1.0
				_popup("Khiên đã chặn!", Color("93c5fd"))
			elif invuln <= 0.0:
				hits += 1
				hearts -= 1
				combo = 0
				score = maxi(0, score - 20)
				invuln = 1.0
				shake = 1.0
				flash = 1.0
				_add_effect(0.5, 1.6)
				_popup("Va chạm! -20", Color("fca5a5"))
	for it in items.duplicate():
		var iz: float = float(it["z"])
		if iz > 46.0 or iz < -46.0:
			continue
		if absf(lane_wx(int(it["lane"])) - cl) < 48.0:
			items.erase(it)
			match String(it["kind"]):
				"boost":
					_add_effect(1.6, 3.0)
					_bonus(10)
					_popup("BOOST! +10", Color("fde047"))
				"nitro":
					_add_effect(1.9, 3.0)
					_bonus(10)
					_popup("NITRO! +10", Color("fdba74"))
				"slow":
					_add_effect(0.55, 3.0)
					_popup("SLOW!", Color("fca5a5"))
				"coin":
					_bonus(20)
					_popup("+%d xu" % (40 if x2_t > 0.0 else 20), Color("fde047"))
				"shield":
					has_shield = true
					_popup("KHIÊN!", Color("93c5fd"))
				"x2":
					x2_t = 8.0
					_popup("ĐIỂM x2 (8s)", Color("86efac"))
				"time":
					var any := false
					for g in gates:
						if not g["resolved"]:
							g["z"] = float(g["z"]) + float(stage()["speed"]) * 2.5
							any = true
					if any:
						_popup("+2.5 giây", Color("f9a8d4"))
					else:
						_bonus(20)
						_popup("+20", Color("f9a8d4"))


func _bonus(n: int) -> void:
	var g := n * (2 if x2_t > 0.0 else 1)
	score += g
	bonus_pts += g


func _add_effect(mult: float, secs: float) -> void:
	effects.append([mult, secs])


func _popup(text: String, col: Color) -> void:
	popups.append({"text": text, "t": 1.2, "col": col, "x": car_x, "y": CAR_Y - 70.0})


func _short(m: String) -> String:
	var s := m
	for d in [";", "；", ",", "，", "/", "、"]:
		var i := s.find(d)
		if i > 0:
			s = s.substr(0, i)
	s = s.strip_edges()
	if s.length() > 28:
		s = s.substr(0, 27) + "…"
	return s


func _gap_for(idx: int) -> float:
	var si := clampi(idx / STAGE_LEN, 0, STAGES.size() - 1)
	var t: float = time_override if time_override > 0.0 else float(STAGES[si]["time"])
	return clampf(float(STAGES[si]["speed"]) * t, GATE_MIN_GAP, 3100.0)


func _gate_near(z: float, d: float) -> bool:
	for g in gates:
		if absf(float(g["z"]) - z) < d:
			return true
	return false


func _row_near(z: float, d: float) -> bool:
	for o in obstacles:
		if absf(float(o["z"]) - z) < d:
			return true
	for it in items:
		if absf(float(it["z"]) - z) < d:
			return true
	return false


func _update_gates(delta: float, v: float) -> void:
	for g in gates:
		g["z"] = float(g["z"]) - v * delta
		if not g["resolved"] and float(g["z"]) <= 0.0:
			_resolve_gate(g)
	gates = gates.filter(func(g): return float(g["z"]) > Z_NEAR - 80.0)
	# luôn có cổng kế tiếp ở chân trời: cổng mới sinh khi cổng trước cách đủ một "khoảng cách cổng"
	if gates_spawned < TOTAL_QUESTIONS:
		var last_z := -99999.0
		for g in gates:
			last_z = maxf(last_z, float(g["z"]))
		if gates.is_empty() or last_z + next_gap <= Z_SPAWN:
			if not _row_near(Z_SPAWN, 300.0):
				var z := Z_SPAWN if gates.is_empty() else maxf(last_z + next_gap, Z_SPAWN - 60.0)
				_make_gate(z)
	# cổng chưa chấm gần nhất = câu hỏi hiện tại (HUD)
	var cur = null
	for g in gates:
		if not g["resolved"] and (cur == null or float(g["z"]) < float(cur["z"])):
			cur = g
	question = cur
	if cur != null:
		board_dist = float(cur["z"])
		q_resolved = false
		chosen_lane = -1
		q_time_total = maxf(1.0, float(cur["gap"]) / float(stage()["speed"]))
	else:
		q_resolved = true


func _make_gate(z: float) -> void:
	if deck_i >= deck.size():
		deck.shuffle()
		deck_i = 0
	var w: Dictionary = deck[deck_i]
	deck_i += 1
	# 0: Hán -> nghĩa | 1: nghĩa -> Hán | 2: phiên âm -> Hán | 3: phiên âm -> nghĩa
	var qtype := randi() % 4
	var want_word := qtype == 1 or qtype == 2
	var correct_text: String = w["word"] if want_word else _short(String(w["meaning"]))
	var opts: Array = [{"text": correct_text, "ok": true}]
	var used: Array = [correct_text]
	var tries := 0
	while opts.size() < 4 and tries < 400:
		tries += 1
		var d: Dictionary = pool[randi() % pool.size()]
		if d == w:
			continue
		if (qtype == 2 or qtype == 3) and String(d["pinyin"]) == String(w["pinyin"]):
			continue # cùng phiên âm thì đáp án sẽ mơ hồ
		var t: String = d["word"] if want_word else _short(String(d["meaning"]))
		if used.has(t):
			continue
		used.append(t)
		opts.append({"text": t, "ok": false})
	while opts.size() < 4:
		opts.append({"text": "—", "ok": false})
	opts.shuffle()
	var g := {"z": z, "word": w, "type": qtype, "opts": opts, "resolved": false, "chosen": -1, "gap": next_gap}
	gates.append(g)
	gates_spawned += 1
	next_gap = _gap_for(gates_spawned)


func _resolve_gate(g: Dictionary) -> void:
	g["resolved"] = true
	q_index += 1
	var opts: Array = g["opts"]
	var hit := -1
	for i in 4:
		if absf(car_x - lane_x(i)) <= BOARD_W / 2.0:
			hit = i
			break
	g["chosen"] = hit
	if hit == -1:
		n_missed += 1
		combo = 0
		score = maxi(0, score - 50)
		_add_effect(0.4, 2.0)
		_popup("Bỏ lỡ! -50", Color("fda4af"))
	elif opts[hit]["ok"]:
		n_correct += 1
		combo += 1
		var gain := (100 + mini(combo, 5) * 10) * (2 if x2_t > 0.0 else 1)
		score += gain
		_add_effect(1.3, 1.5)
		_popup("Đúng! +%d" % gain, Color("86efac"))
	else:
		n_wrong += 1
		combo = 0
		score = maxi(0, score - 30)
		_add_effect(0.6, 2.0)
		_popup("Sai! -30", Color("fca5a5"))
	_post({"type": "racing-progress", "run": run_id, "score": score})


func _finish(reason: String) -> void:
	finish_reason = reason
	var total := n_correct + n_wrong + n_missed
	var acc := (float(n_correct) / float(total) * 100.0) if total > 0 else 0.0
	if acc >= 90.0 and hits <= 1 and total >= 12:
		rank_letter = "S"
	elif acc >= 80.0:
		rank_letter = "A"
	elif acc >= 65.0:
		rank_letter = "B"
	elif acc >= 45.0:
		rank_letter = "C"
	else:
		rank_letter = "D"
	if score > best_score:
		best_score = score
		_save_best()
	_report_score()
	state = State.RESULT


# ======================================================================
# Vẽ
# ======================================================================
func _box(rect: Rect2, col: Color, radius: float = 8.0, border: Color = Color(0, 0, 0, 0), bw: int = 0) -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = col
	sb.set_corner_radius_all(int(radius))
	if bw > 0:
		sb.border_color = border
		sb.set_border_width_all(bw)
	draw_style_box(sb, rect)


func _txt(s: String, pos: Vector2, size: int, col: Color, align: int = HORIZONTAL_ALIGNMENT_LEFT, width: float = -1.0) -> void:
	draw_string(font, pos, s, align, width, size, col)


func _ctxt(s: String, cx: float, y: float, size: int, col: Color) -> void:
	draw_string(font, Vector2(cx - 300.0, y), s, HORIZONTAL_ALIGNMENT_CENTER, 600.0, size, col)


func _wrap_center(s: String, rect: Rect2, size: int, col: Color, max_lines: int = 3) -> void:
	var sz: Vector2 = font.get_multiline_string_size(s, HORIZONTAL_ALIGNMENT_CENTER, rect.size.x, size, max_lines)
	var y := rect.position.y + (rect.size.y - sz.y) / 2.0 + font.get_ascent(size)
	draw_multiline_string(font, Vector2(rect.position.x, y), s, HORIZONTAL_ALIGNMENT_CENTER, rect.size.x, size, max_lines, col)


func _button(id: String, rect: Rect2, label: String, col: Color, size: int = 22, txt_col: Color = Color.WHITE) -> void:
	buttons.append({"id": id, "rect": rect})
	_box(rect, col, 12, Color(1, 1, 1, 0.25), 2)
	var y := rect.position.y + rect.size.y / 2.0 + size * 0.36
	draw_string(font, Vector2(rect.position.x, y), label, HORIZONTAL_ALIGNMENT_CENTER, rect.size.x, size, txt_col)


func _heart(c: Vector2, s: float, col: Color) -> void:
	var pts := PackedVector2Array()
	for i in 28:
		var t := TAU * float(i) / 28.0
		var x := 16.0 * pow(sin(t), 3.0)
		var y := -(13.0 * cos(t) - 5.0 * cos(2.0 * t) - 2.0 * cos(3.0 * t) - cos(4.0 * t))
		pts.append(c + Vector2(x, y) * (s / 34.0))
	draw_colored_polygon(pts, col)


func _draw() -> void:
	buttons.clear()
	match state:
		State.MENU:
			_draw_menu()
		State.PLAY:
			_draw_game()
		State.PAUSE:
			_draw_game()
			draw_rect(Rect2(0, 0, W, H), Color(0.04, 0.07, 0.12, 0.8))
			_ctxt("TẠM DỪNG", W / 2.0, 330, 40, Color.WHITE)
			_button("resume", Rect2(120, 370, 240, 56), "Chơi tiếp", Color("16a34a"), 24)
			_button("menu", Rect2(120, 440, 240, 56), "Về màn hình chính", Color("475569"), 20)
		State.RESULT:
			_draw_game()
			_draw_result()


func _draw_menu() -> void:
	draw_rect(Rect2(0, 0, W, H), Color("0f172a"))
	# ảnh bìa + mờ dần xuống nền menu
	draw_texture_rect(tex["cover"], Rect2(0, 0, W, 270), false)
	for i in 10:
		draw_rect(Rect2(0, 230 + i * 4, W, 4), Color(0.06, 0.09, 0.16, float(i + 1) / 10.0))
	_ctxt("词汇狂飙", W / 2.0, 322, 44, Color("fde047"))
	_ctxt("VOCABULARY RACING", W / 2.0, 348, 17, Color("e2e8f0"))
	if embedded:
		_button("exit", Rect2(10, 10, 104, 34), "← Quay lại", Color(0.06, 0.09, 0.16, 0.75), 15)
	if words.size() < 4:
		_ctxt("Cần ít nhất 4 từ vựng để chơi", W / 2.0, 416, 16, Color("fca5a5"))
	elif ext_words:
		_ctxt("Từ vựng đang ôn: %d từ" % words.size(), W / 2.0, 416, 16, Color("cbd5e1"))
	else:
		_ctxt("Chọn cấp độ từ vựng", W / 2.0, 386, 15, Color("cbd5e1"))
	var n := levels.size()
	var bw := 100.0
	var gap := 14.0
	var x0 := W / 2.0 - (n * bw + (n - 1) * gap) / 2.0
	for i in n:
		var lv: int = levels[i]
		var on := sel_levels.has(lv)
		_button("lvl%d" % lv, Rect2(x0 + i * (bw + gap), 396, bw, 42), "HSK %d" % lv, Color("2563eb") if on else Color("334155"), 20)
	_ctxt("Thời gian giữa hai cổng câu hỏi", W / 2.0, 470, 15, Color("cbd5e1"))
	_button("t_minus", Rect2(100, 480, 50, 42), "−", Color("334155"), 26)
	_button("t_plus", Rect2(330, 480, 50, 42), "+", Color("334155"), 26)
	var tl := "Tự động" if time_override <= 0.0 else "%d giây" % int(time_override)
	_box(Rect2(158, 480, 164, 42), Color("1e293b"), 12)
	_ctxt(tl, W / 2.0, 509, 20, Color("fde047"))
	_ctxt("Tự động: 7 → 6 → 5 giây giữa các cổng theo giai đoạn", W / 2.0, 543, 12, Color("64748b"))
	_ctxt("Chọn xe của bạn", W / 2.0, 572, 15, Color("cbd5e1"))
	var cw := 84.0
	var cx0 := W / 2.0 - 5.0 * cw / 2.0
	for i in CAR_COUNT:
		var cell := Rect2(cx0 + (i % 5) * cw + 2, 580 + (i / 5) * 46, cw - 4, 42)
		buttons.append({"id": "car%d" % i, "rect": cell})
		_box(cell, Color("2563eb") if i == sel_car else Color("1e293b"), 10, Color(1, 1, 1, 0.3) if i == sel_car else Color(0, 0, 0, 0), 2)
		_blit("car2_%d" % i, cell.get_center(), _fit("car2_%d" % i, 34.0))
	_button("start", Rect2(110, 682, 260, 54), "BẮT ĐẦU", Color("16a34a"), 28)
	_ctxt("Kỷ lục: %d điểm  •  %d từ" % [best_score, words.size()], W / 2.0, 762, 14, Color("fde047"))
	_ctxt("← → hoặc A / D: đổi làn  •  P: tạm dừng  •  Điện thoại: vuốt", W / 2.0, 780, 12, Color("94a3b8"))


func _quad(X0: float, X1: float, z0: float, z1: float, col: Color) -> void:
	draw_colored_polygon(PackedVector2Array([Vector2(sx(X0, z0), sy(z0)), Vector2(sx(X1, z0), sy(z0)), Vector2(sx(X1, z1), sy(z1)), Vector2(sx(X0, z1), sy(z1))]), col)


func _draw_ground() -> void:
	# trời + núi (cắt từ ảnh nền đường) và bãi cỏ
	draw_texture_rect(tex["sky"], Rect2(0, 0, W, HY + 2.0), false)
	var gc := PackedColorArray([Color("a4e03c"), Color("a4e03c"), Color("7fc728"), Color("7fc728")])
	draw_polygon(PackedVector2Array([Vector2(0, HY), Vector2(W, HY), Vector2(W, H), Vector2(0, H)]), gc)
	var zf := 24000.0
	var zn := Z_NEAR - 40.0
	for sd in [-1.0, 1.0]:
		_quad(sd * HALF_ROAD, sd * (HALF_ROAD + SIDEWALK), zn, zf, Color("f0b6c8")) # vỉa hè lát gạch hồng
		_quad(sd * (HALF_ROAD - 4.0), sd * (HALF_ROAD + 8.0), zn, zf, Color("d9c3e6")) # bó vỉa
	var ac := PackedColorArray([Color("474c68"), Color("474c68"), Color("5d6385"), Color("5d6385")])
	draw_polygon(PackedVector2Array([Vector2(sx(-HALF_ROAD, zn), sy(zn)), Vector2(sx(HALF_ROAD, zn), sy(zn)), Vector2(sx(HALF_ROAD, zf), sy(zf)), Vector2(sx(-HALF_ROAD, zf), sy(zf))]), ac)
	for sd in [-1.0, 1.0]:
		_quad(sd * (HALF_ROAD - 14.0), sd * (HALF_ROAD - 8.0), zn, zf, Color("f8fafc")) # vạch mép đường
	# vạch kẻ làn chuyển động theo quãng đường
	var period := 180.0
	var off := fmod(distance, period)
	var z := zn - off
	while z < Z_FAR:
		var z0 := maxf(z, zn)
		var z1 := z + 90.0
		if z1 > z0:
			for lx in [-100.0, 0.0, 100.0]:
				_quad(lx - 3.5, lx + 3.5, z0, z1, Color("f8fafc"))
		z += period
	# đường gạch ngang trên vỉa hè (cũng chạy theo xe)
	var tp := 130.0
	var toff := fmod(distance, tp)
	var tz := zn - toff
	while tz < Z_FAR:
		if tz > zn:
			var kt := kk(tz)
			for sd in [-1.0, 1.0]:
				draw_line(Vector2(sx(sd * (HALF_ROAD + 8.0), tz), sy(tz)), Vector2(sx(sd * (HALF_ROAD + SIDEWALK), tz), sy(tz)), Color("dd98b1"), maxf(1.0, 2.5 * kt))
		tz += tp
	# sương mờ ở chân trời cho cảnh xa hoà vào bầu trời
	var hz := PackedColorArray([Color(0.85, 0.95, 1.0, 0.0), Color(0.85, 0.95, 1.0, 0.0), Color(0.85, 0.95, 1.0, 0.55), Color(0.85, 0.95, 1.0, 0.55)])
	draw_polygon(PackedVector2Array([Vector2(0, HY - 26.0), Vector2(W, HY - 26.0), Vector2(W, HY + 2.0), Vector2(0, HY + 2.0)]), hz)


func _draw_game() -> void:
	var sh := Vector2(randf_range(-1, 1), randf_range(-1, 1)) * shake * 6.0
	draw_set_transform(sh * 0.4, 0.0, Vector2.ONE)
	_draw_ground()
	# mọi vật thể xếp theo độ sâu: xa vẽ trước, gần vẽ sau
	var dr: Array = []
	for sc in scen:
		dr.append([float(sc["z"]), 0, sc])
	for g in gates:
		dr.append([float(g["z"]), 1, g])
	for o in obstacles:
		dr.append([float(o["z"]), 2, o])
	for it in items:
		dr.append([float(it["z"]), 3, it])
	dr.append([0.0, 4, null])
	dr.sort_custom(func(a, b): return a[0] > b[0])
	for d in dr:
		var z: float = d[0]
		var a := clampf((Z_FAR + 120.0 - z) / 420.0, 0.0, 1.0)
		if int(d[1]) >= 1 and int(d[1]) <= 3:
			a *= clampf((z + 150.0) / 150.0, 0.0, 1.0) # vật đã vượt qua mờ dần, không che xe/nút điều khiển
		match int(d[1]):
			0:
				_draw_scen(d[2], a)
			1:
				_draw_gate(d[2], a)
			2:
				_draw_obstacle(d[2], a)
			3:
				_draw_item(d[2], a)
			4:
				_draw_car(Vector2.ZERO)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	# popup
	for p in popups:
		var a2 := clampf(float(p["t"]) / 0.5, 0.0, 1.0)
		var py := float(p["y"]) - (1.2 - float(p["t"])) * 40.0
		var c: Color = p["col"]
		c.a = a2
		_ctxt(String(p["text"]), float(p["x"]), py, 22, c)
	if flash > 0.0:
		draw_rect(Rect2(0, 0, W, H), Color(1, 0.1, 0.1, flash * 0.3))

	_draw_hud()
	_draw_controls()


func _draw_scen(sc: Dictionary, a: float) -> void:
	var z: float = float(sc["z"])
	var k := kk(z)
	var nm: String = sc["spr"]
	if sc.has("ped"):
		nm = "ped_%d_%d" % [int(sc["ped"]), int(play_time * 7.0 + float(sc["ph"])) % int(sc["nf"])]
	var t: Texture2D = tex[nm]
	var hh: float = float(sc["h"]) * k
	var ww: float = hh * float(t.get_width()) / float(t.get_height())
	var x: float = sx(float(sc["X"]), z)
	if x + ww / 2.0 < -4.0 or x - ww / 2.0 > W + 4.0:
		return
	var y: float = sy(z)
	var rect := Rect2(x - ww / 2.0, y - hh + hh * 0.03, ww, hh)
	if sc.get("flip", false):
		rect = Rect2(x + ww / 2.0, rect.position.y, -ww, hh)
	draw_texture_rect(t, rect, false, Color(1, 1, 1, a))


func _gate_text(txt: String, qword: bool, base: Rect2, k: float, col: Color) -> void:
	# chữ vẽ ở cỡ gốc rồi co theo phối cảnh (không đổi cỡ font mỗi khung hình)
	var size := 13 if txt.length() <= 18 else 11
	if qword:
		var n := txt.length()
		size = 34 if n <= 2 else (26 if n == 3 else (20 if n == 4 else 14))
	draw_set_transform(base.position, 0.0, Vector2(k, k))
	_wrap_center(txt, Rect2(Vector2(5, 3), Vector2(base.size.x - 10, base.size.y - 6)), size, col, 3)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _draw_gate(g: Dictionary, a: float) -> void:
	var z: float = float(g["z"])
	var k := kk(z)
	var yb := sy(z)
	var opts: Array = g["opts"]
	var qtype: int = g["type"]
	var qword := qtype == 1 or qtype == 2
	var done: bool = g["resolved"]
	# vạch đích ca-rô trên mặt đường tại vị trí cổng
	for i in 16:
		var xa := -HALF_ROAD + 25.0 * i
		_quad(xa, xa + 25.0, z - 6.0, z + 14.0, Color(1, 1, 1, 0.55 * a) if i % 2 == 0 else Color(0.1, 0.12, 0.2, 0.45 * a))
	# hai trụ + xà ngang
	var px0 := sx(-HALF_ROAD - 16.0, z)
	var px1 := sx(HALF_ROAD + 16.0, z)
	var pc := Color(0.94, 0.95, 0.98, a)
	var dark := Color(0.2, 0.25, 0.38, a)
	for px in [px0, px1]:
		draw_rect(Rect2(px - 7.0 * k, yb - 205.0 * k, 14.0 * k, 205.0 * k), pc)
		draw_rect(Rect2(px - 7.0 * k, yb - 205.0 * k, 14.0 * k, 205.0 * k), dark, false, maxf(1.0, 2.0 * k))
	draw_rect(Rect2(px0 - 8.0 * k, yb - 204.0 * k, px1 - px0 + 16.0 * k, 26.0 * k), Color(0.2, 0.25, 0.38, a))
	draw_rect(Rect2(px0 - 8.0 * k, yb - 204.0 * k, px1 - px0 + 16.0 * k, 5.0 * k), Color(0.98, 0.8, 0.1, a))
	# 4 bảng đáp án, mỗi bảng ngay trên làn của nó
	for i in 4:
		var cx := sx(lane_wx(i), z)
		var bw := 90.0 * k
		var bh := 74.0 * k
		var rect := Rect2(cx - bw / 2.0, yb - 176.0 * k, bw, bh)
		var col: Color = LANE_COLORS[i]
		var border := Color.WHITE
		if done:
			if opts[i]["ok"]:
				col = Color("16a34a")
				border = Color("bbf7d0")
			elif i == int(g["chosen"]):
				col = Color("b91c1c")
				border = Color("fecaca")
			else:
				col = col.darkened(0.55)
		col.a = 0.94 * a
		border.a = a
		draw_rect(Rect2(rect.position + Vector2(0, 3.0 * k), rect.size), Color(0, 0, 0, 0.25 * a))
		draw_rect(rect, col)
		draw_rect(rect, border, false, maxf(1.0, 3.0 * k))
		if k > 0.17:
			_gate_text(String(opts[i]["text"]), qword, rect, k, Color(1, 1, 1, a))


func _draw_item(it: Dictionary, a: float) -> void:
	var z: float = float(it["z"])
	var k := kk(z)
	var def: Array = ITEMS[String(it["kind"])]
	var bob := sin(play_time * 5.0 + float(it["lane"])) * 5.0
	var sz := _fit(String(def[0]), float(def[1]) * 1.1 * k)
	var c := Vector2(sx(lane_wx(int(it["lane"])), z), sy(z, 34.0 + bob))
	draw_texture_rect(tex[String(def[0])], Rect2(c - sz / 2.0, sz), false, Color(1, 1, 1, a))


func _draw_obstacle(o: Dictionary, a: float) -> void:
	var z: float = float(o["z"])
	var k := kk(z)
	var def: Array = OBST[String(o["kind"])]
	var sz := _fit(String(def[0]), float(def[1]) * k)
	var c := Vector2(sx(lane_wx(int(o["lane"])), z), sy(z))
	var flat: bool = o["kind"] == "puddle" or o["kind"] == "pothole"
	var lift := sz.y * (0.5 if not flat else 0.4)
	draw_texture_rect(tex[String(def[0])], Rect2(c + Vector2(-sz.x / 2.0, -lift - sz.y / 2.0 + sz.y * 0.5 - sz.y * 0.0), sz), false, Color(1, 1, 1, a))


func _draw_car(sh: Vector2) -> void:
	if invuln > 0.0 and int(play_time * 14.0) % 2 == 0 and state == State.PLAY:
		return
	var c := Vector2(car_x, CAR_Y) + sh
	if speed_mult() < 0.9 and state == State.PLAY:
		c.x += sin(play_time * 60.0) * 1.5
	var nm := "car2_%d" % sel_car
	var sz := _fit(nm, CAR_DRAW_W)
	var back := sz.y / 2.0 - 6.0
	# bóng dưới xe
	draw_set_transform(c + Vector2(0, sz.y / 2.0 - 4.0), 0.0, Vector2(1.0, 0.28))
	draw_circle(Vector2.ZERO, sz.x * 0.55, Color(0, 0, 0, 0.3))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	# vệt lửa khi tăng tốc
	if speed_mult() > 1.2:
		var f := PackedVector2Array([c + Vector2(-13, back), c + Vector2(13, back), c + Vector2(0, back + 34 + randf() * 14)])
		draw_colored_polygon(f, Color("f97316"))
		var f2 := PackedVector2Array([c + Vector2(-7, back), c + Vector2(7, back), c + Vector2(0, back + 18 + randf() * 8)])
		draw_colored_polygon(f2, Color("fde047"))
	# khiên bảo vệ
	if has_shield:
		var pulse := 0.5 + 0.5 * sin(play_time * 6.0)
		draw_circle(c, 58.0, Color(0.35, 0.65, 1.0, 0.16 + 0.1 * pulse))
		draw_arc(c, 58.0, 0.0, TAU, 40, Color(0.5, 0.8, 1.0, 0.8), 3.0)
	_blit(nm, c, sz)


func _draw_hud() -> void:
	# dải trên cùng mỏng và trong mờ để vẫn nhìn thấy đường phía sau
	_box(Rect2(6, 4, W - 12, 40), Color(0.06, 0.09, 0.16, 0.6), 12)
	_txt("Điểm", Vector2(16, 17), 10, Color("94a3b8"))
	_txt(str(score), Vector2(16, 38), 20, Color("fde047"))
	var answered := n_correct + n_wrong + n_missed
	_txt("Câu %d/%d · Đúng %d" % [mini(q_index + (0 if question == null or q_resolved else 1), TOTAL_QUESTIONS), TOTAL_QUESTIONS, n_correct], Vector2(96, 17), 10, Color("86efac"))
	_txt(String(stage()["name"]), Vector2(96, 36), 10, Color("94a3b8"))
	var secs := int(play_time)
	_ctxt("%02d:%02d" % [secs / 60, secs % 60], W / 2.0 + 30.0, 26, 17, Color.WHITE)
	var sp: float = clampf(float(stage()["speed"]) * speed_mult() / 600.0, 0.0, 1.0)
	var sc := Color("22c55e") if speed_mult() >= 1.0 else Color("ef4444")
	_box(Rect2(W / 2.0 - 20.0, 33, 100, 5), Color("1e293b"), 2)
	_box(Rect2(W / 2.0 - 20.0, 33, maxf(5.0, 100.0 * sp), 5), sc, 2)
	for i in MAX_HEARTS:
		_heart(Vector2(W - 84 + i * 25, 25), 18, Color("ef4444") if i < hearts else Color("475569"))
	if x2_t > 0.0:
		_blit("item_5", Vector2(W - 112, 24), _fit("item_5", 30.0))
		_txt("%.0fs" % x2_t, Vector2(W - 134, 40), 9, Color("86efac"))
	if has_shield:
		_blit("item_3", Vector2(W - 150, 24), _fit("item_3", 22.0))
	# bảng câu hỏi: gọn, trong mờ
	var qr := Rect2(10, 50, W - 20, 60)
	_box(qr, Color(0.06, 0.09, 0.16, 0.74), 14, Color(0.98, 0.8, 0.08, 0.9), 2)
	if question == null:
		_ctxt("Chuẩn bị câu tiếp theo…", W / 2.0, 87, 16, Color("94a3b8"))
		return
	var w: Dictionary = question["word"]
	match int(question["type"]):
		0:
			var hz := String(w["word"])
			_ctxt(hz, W / 2.0, 86, 30 if hz.length() <= 3 else 22, Color.WHITE)
			_ctxt(String(w["pinyin"]), W / 2.0, 102, 12, Color("fde047"))
		1:
			_ctxt("Chọn chữ Hán đúng cho:", W / 2.0, 65, 11, Color("94a3b8"))
			_wrap_center(_short(String(w["meaning"])), Rect2(24, 68, W - 48, 34), 20, Color.WHITE)
		2:
			_ctxt("Chọn chữ Hán đúng cho phiên âm:", W / 2.0, 65, 11, Color("94a3b8"))
			_ctxt(String(w["pinyin"]), W / 2.0, 95, 28, Color("fde047"))
		_:
			_ctxt("Chọn nghĩa đúng cho phiên âm:", W / 2.0, 65, 11, Color("94a3b8"))
			_ctxt(String(w["pinyin"]), W / 2.0, 95, 28, Color("fde047"))
	# đồng hồ đếm ngược (thời gian còn lại đến khi xe tới bảng đáp án)
	var v: float = maxf(1.0, float(stage()["speed"]) * speed_mult())
	var eta: float = maxf(0.0, board_dist / v)
	var frac := clampf(eta / maxf(0.1, q_time_total), 0.0, 1.0)
	var bc := Color("22c55e") if frac > 0.5 else (Color("f59e0b") if frac > 0.25 else Color("ef4444"))
	_box(Rect2(22, 105, W - 44, 4), Color(0, 0, 0, 0.4), 2)
	_box(Rect2(22, 105, maxf(4.0, (W - 44) * frac), 4), bc, 2)
	_txt("%.1fs" % eta, Vector2(W - 62, 66), 11, bc)


func _round_button(id: String, c: Vector2, r: float, label: String, size: int, dir: int = 0) -> void:
	buttons.append({"id": id, "rect": Rect2(c - Vector2(r, r) * 1.15, Vector2(r, r) * 2.3)})
	draw_circle(c, r, Color(0.06, 0.09, 0.16, 0.42))
	draw_arc(c, r, 0.0, TAU, 32, Color(1, 1, 1, 0.45), 2.0)
	if dir != 0:
		var k := r * 0.38
		var tri := PackedVector2Array([c + Vector2(dir * k, 0), c + Vector2(-dir * k * 0.7, -k), c + Vector2(-dir * k * 0.7, k)])
		draw_colored_polygon(tri, Color(1, 1, 1, 0.92))
	else:
		draw_string(font, Vector2(c.x - 30.0, c.y + size * 0.36), label, HORIZONTAL_ALIGNMENT_CENTER, 60.0, size, Color(1, 1, 1, 0.9))


func _draw_controls() -> void:
	if state != State.PLAY:
		return
	_round_button("left", Vector2(46, H - 46), 30.0, "", 22, -1)
	_round_button("right", Vector2(W - 46, H - 46), 30.0, "", 22, 1)
	_round_button("pause", Vector2(W / 2.0, H - 34), 18.0, "II", 15)


func _draw_result() -> void:
	draw_rect(Rect2(0, 0, W, H), Color(0.04, 0.07, 0.12, 0.97))
	_ctxt("KẾT QUẢ", W / 2.0, 80, 34, Color("fde047"))
	_ctxt(finish_reason, W / 2.0, 112, 16, Color("94a3b8"))
	var total := n_correct + n_wrong + n_missed
	var acc := (float(n_correct) / float(total) * 100.0) if total > 0 else 0.0
	var secs := int(play_time)
	var rank_col := {"S": Color("fde047"), "A": Color("86efac"), "B": Color("7dd3fc"), "C": Color("fdba74"), "D": Color("fca5a5")}
	_box(Rect2(330, 140, 110, 110), Color("1e293b"), 16, rank_col[rank_letter], 3)
	_ctxt(rank_letter, 385, 222, 76, rank_col[rank_letter])
	_ctxt("Xếp hạng", 385, 268, 14, Color("94a3b8"))
	var rows := [
		["Thời gian chơi", "%02d:%02d" % [secs / 60, secs % 60]],
		["Quãng đường", "%d m" % int(distance / 20.0)],
		["Số câu đúng", str(n_correct)],
		["Số câu sai", str(n_wrong)],
		["Số câu bỏ lỡ", str(n_missed)],
		["Tỷ lệ chính xác", "%d%%" % int(round(acc))],
		["Số lần va chạm", str(hits)],
		["Điểm thưởng vật phẩm", str(bonus_pts)],
	]
	var y := 175.0
	for r in rows:
		_txt(String(r[0]), Vector2(40, y), 18, Color("cbd5e1"))
		_txt(String(r[1]), Vector2(190, y), 18, Color.WHITE, HORIZONTAL_ALIGNMENT_RIGHT, 120.0)
		y += 34.0
	_ctxt("TỔNG ĐIỂM", W / 2.0, 480, 16, Color("94a3b8"))
	_ctxt(str(score), W / 2.0, 535, 54, Color("fde047"))
	_ctxt("Kỷ lục: %d" % best_score, W / 2.0, 566, 16, Color("94a3b8"))
	_button("again", Rect2(90, 600, 300, 60), "CHƠI LẠI", Color("16a34a"), 26)
	_button("menu", Rect2(90, 676, 300, 54), "Về màn hình chính", Color("475569"), 20)
