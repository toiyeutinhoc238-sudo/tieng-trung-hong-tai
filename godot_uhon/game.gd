extends "res://base.gd"
# Đại Chiến U Hồn (幽魂大战): thủ thành ôn từ vựng.
# Luật cốt lõi: mua gấu trúc tự do -> đặt tự do -> chỉ đối đầu u hồn CÙNG HÀNG -> kiểm tra nghĩa khi chạm trán.
# Đúng: gấu trúc bắn 3-4 lá tre, cả hai biến mất. Sai: gấu trúc bị loại theo kỹ năng của u hồn, u hồn đi tiếp.
# Toàn bộ từ vựng được chia thành các CHẶNG ~24 từ; hoàn thành mỗi chặng là một mốc lưu tiến trình.

const X0 := 170.0
const Y0 := 134.0
const CW := 86.0
const RH := 72.4
const COLS := 9
const ROWS := 5
const HOUSE_X := 150.0
const SPAWN_X := 1010.0
const ENG := 100.0 # khoảng cách tiếp xúc (u hồn chạm gấu trúc)
const RANGE := 301.0 # tầm bắn của gấu trúc: ~3,5 ô
const CONTACT := 85.0
const PANDA_COST := 50
const DUMP_COST := 30
const COIN_VALUE := 50
const START_COINS := 150
const COIN_EVERY := 5.0
const COIN_LIFE := 10.0
const DUMP_HOLD := 10.0
const WAVES := 5
const STAGE_SIZE := 24
const START_HEARTS := 3
const SAVE_VERSION := 1
const GS := 0.56 # tỉ lệ vẽ u hồn
const PS := 0.95 # tỉ lệ vẽ gấu trúc
const DS := 0.4 # tỉ lệ vẽ sủi cảo
const GHOST_ANCHOR := Vector2(125, 135)
const BOARD := Rect2(80, 107, 90, 56)
const KINDS := ["blue", "red", "green", "yellow"]
const QMODES := [
	{"id": "zh_vi", "name": "Hán → Việt", "sub": "Bảng: chữ Hán · Thẻ: nghĩa"},
	{"id": "vi_zh", "name": "Việt → Hán", "sub": "Bảng: nghĩa · Thẻ: chữ Hán"},
	{"id": "zh_py", "name": "Hán → Pinyin", "sub": "Bảng: chữ Hán · Thẻ: pinyin"},
	{"id": "zh_pyvi", "name": "Hán → Pinyin + Việt", "sub": "Thẻ: pinyin và nghĩa"},
]
const INK := Color("5b3a1e")
const CREAM := Color("fdf0d2")
const GOLD := Color("f6c343")

enum S { MENU, PLAY, PAUSE, WIN, LOSE, DONE }

var state: int = S.MENU
var qmode: String = "zh_vi"
var all_words: Array = []
var levels: Array = []
var sel_levels: Array = [1]
var pool: Array = []
var stage: int = 0
var n_stages: int = 1
var stage_idx: Array = [] # chỉ số (trong pool) của các từ ở chặng hiện tại
var score: int = 0
var base_score: int = 0 # điểm lúc bắt đầu chặng (mốc lưu)
var hearts: int = START_HEARTS
var coins: int = START_COINS
var ghosts: Array = []
var units: Array = []
var bullets: Array = []
var coin_items: Array = []
var popups: Array = []
var cards: Array = [] # 6 chỉ số từ
var card_stale: Array = []
var hold: Dictionary = {}
var sel_cell: Vector2i = Vector2i(-1, -1)
var plan_waves: Array = []
var wave_q: Array = []
var wave_idx: int = -1
var spawn_cd: float = 0.0
var gap_t: float = 0.0
var coin_t: float = 0.0
var uid: int = 1
var anim_t: float = 0.0
var banner: String = ""
var banner_t: float = 0.0
var toast_s: String = ""
var toast_t: float = 0.0
var shake: float = 0.0
var flash: float = 0.0
var sound_on: bool = true
var has_save: bool = false
var save_info: Dictionary = {}
var st_killed: int = 0
var st_missed: int = 0
var st_wrong: int = 0
var st_bonus: int = 0
var last_rows: Array = []
var boards_ok: bool = false
var done_all: bool = false
var rng := RandomNumberGenerator.new()


func game_name() -> String:
	return "uhon"


# ---------------------------------------------------------------- khởi tạo
func on_ready_game() -> void:
	rng.randomize()
	var names: Array = ["bg", "coin", "shovel", "cover"]
	for k in KINDS:
		for i in 11:
			names.append("g_%s_%d" % [k, i])
	for i in 6:
		names.append("p_idle_%d" % i)
	for i in 8:
		names.append("p_atk_%d" % i)
	for i in 5:
		names.append("p_hurt_%d" % i)
	for i in 6:
		names.append("p_die_%d" % i)
	for i in 4:
		names.append("d_%d" % i)
	for i in 7:
		names.append("b_%d" % i)
	for n in names:
		var p := "res://assets/sprites/%s.png" % n
		if n == "bg" or n == "cover":
			p = "res://assets/sprites/%s.jpg" % n
		tex[n] = load(p)
	var data = JSON.parse_string(FileAccess.get_file_as_string("res://data/vocabulary.json"))
	for e in data:
		var d: Dictionary = {"word": str(e["word"]), "pinyin": str(e["pinyin"]), "meaning": str(e["meaning"]), "level": int(e.get("level", 1))}
		all_words.append(d)
		if not levels.has(d["level"]):
			levels.append(d["level"])
	levels.sort()
	_refresh_pool()
	_check_save()


func on_words_changed() -> void:
	_refresh_pool()
	_check_save()


func _refresh_pool() -> void:
	if ext_words:
		pool = words.duplicate()
	else:
		pool = []
		for w in all_words:
			if sel_levels.has(int(w["level"])):
				pool.append(w)
		if pool.size() < 8:
			pool = all_words.duplicate()
	n_stages = maxi(1, int(round(pool.size() / float(STAGE_SIZE))))


func _stage_range(i: int) -> Vector2i:
	var n := pool.size()
	return Vector2i(int(floor(float(i) * n / n_stages)), int(floor(float(i + 1) * n / n_stages)))


func _pool_sig() -> String:
	if pool.is_empty():
		return ""
	return "%d|%s|%s|%s" % [pool.size(), pool[0]["word"], pool[pool.size() / 2]["word"], pool[pool.size() - 1]["word"]]


# ---------------------------------------------------------------- lưu / tiếp tục (mốc đầu mỗi chặng)
# mỗi bộ từ (mỗi cấp HSK) có một ô lưu riêng
func _save_name() -> String:
	return "uhon_%d.txt" % absi(_pool_sig().hash())


func _check_save() -> void:
	has_save = false
	save_info = {}
	if not FileAccess.file_exists("user://" + _save_name()):
		return
	var d = str_to_var(FileAccess.get_file_as_string("user://" + _save_name()))
	if typeof(d) != TYPE_DICTIONARY or int(d.get("version", 0)) != SAVE_VERSION:
		return
	if str(d.get("sig", "")) != _pool_sig() or int(d.get("stage", 0)) >= n_stages:
		return
	has_save = true
	save_info = d


func _write_save(next_stage: int, sc: int) -> void:
	var d := {"version": SAVE_VERSION, "sig": _pool_sig(), "stage": next_stage, "score": sc, "qmode": qmode}
	var f := FileAccess.open("user://" + _save_name() + ".tmp", FileAccess.WRITE)
	if f == null:
		return
	f.store_string(var_to_str(d))
	f.close()
	var da := DirAccess.open("user://")
	if da != null:
		if da.file_exists(_save_name()):
			da.remove(_save_name())
		da.rename(_save_name() + ".tmp", _save_name())
	_check_save()


func _clear_save() -> void:
	var da := DirAccess.open("user://")
	if da != null and da.file_exists(_save_name()):
		da.remove(_save_name())
	has_save = false
	save_info = {}


# ---------------------------------------------------------------- văn bản câu hỏi / đáp án
func q_text(wi: int) -> String:
	var w: Dictionary = pool[wi]
	if qmode == "vi_zh":
		return short_meaning(String(w["meaning"]), 26)
	return String(w["word"])


func a_text(wi: int) -> String:
	var w: Dictionary = pool[wi]
	match qmode:
		"zh_vi":
			return short_meaning(String(w["meaning"]), 22)
		"vi_zh":
			return String(w["word"])
		"zh_py":
			return String(w["pinyin"])
	return "%s\n%s" % [String(w["pinyin"]), short_meaning(String(w["meaning"]), 14)]


func is_match(card_wi: int, ghost_wi: int) -> bool:
	return card_wi == ghost_wi or a_text(card_wi) == a_text(ghost_wi)


# ---------------------------------------------------------------- bắt đầu chặng
func start_new() -> void:
	run_id += 1
	score_reported = false
	score = 0
	stage = 0
	done_all = false
	_clear_save()
	_begin_stage()
	post({"type": "game-progress", "run": run_id, "score": 0})


func continue_game() -> void:
	if not has_save:
		return
	run_id += 1
	score_reported = false
	score = int(save_info.get("score", 0))
	stage = int(save_info.get("stage", 0))
	qmode = str(save_info.get("qmode", qmode))
	done_all = false
	_begin_stage()
	post({"type": "game-progress", "run": run_id, "score": score})


func retry_stage() -> void:
	run_id += 1
	score_reported = false
	score = base_score
	_begin_stage()
	post({"type": "game-progress", "run": run_id, "score": score})


func _kind_weights() -> Array:
	if stage == 0:
		return [70, 30, 0, 0]
	if stage == 1:
		return [50, 30, 20, 0]
	return [35, 25, 22, 18]


func _pick_kind() -> String:
	var wts := _kind_weights()
	var tot := 0
	for x in wts:
		tot += int(x)
	var r := rng.randi_range(0, tot - 1)
	for i in 4:
		r -= int(wts[i])
		if r < 0:
			return KINDS[i]
	return "blue"


func _begin_stage() -> void:
	base_score = score
	var rg := _stage_range(stage)
	stage_idx = []
	for i in range(rg.x, rg.y):
		stage_idx.append(i)
	stage_idx.shuffle()
	var n := stage_idx.size()
	plan_waves = []
	var k := 0
	for w in WAVES:
		var cnt: int = int(floor(float(w + 1) * n / WAVES)) - int(floor(float(w) * n / WAVES))
		var arr: Array = []
		for j in cnt:
			arr.append({"wi": stage_idx[k], "kind": _pick_kind()})
			k += 1
		plan_waves.append(arr)
	wave_q = []
	wave_idx = -1
	spawn_cd = 0.0
	gap_t = -2.0
	coin_t = 3.0
	ghosts = []
	units = []
	bullets = []
	coin_items = []
	popups = []
	hold = {}
	sel_cell = Vector2i(-1, -1)
	last_rows = []
	hearts = START_HEARTS
	coins = START_COINS
	st_killed = 0
	st_missed = 0
	st_wrong = 0
	st_bonus = 0
	shake = 0.0
	flash = 0.0
	cards = []
	card_stale = []
	for i in 6:
		cards.append(-1)
		card_stale.append(0.0)
	for i in 6:
		cards[i] = _pick_card_word(i)
	banner = "Chặng %d/%d" % [stage + 1, n_stages]
	banner_t = 2.2
	state = S.PLAY


# ---------------------------------------------------------------- chọn từ cho thẻ gấu trúc
func _wanted() -> Array:
	var out: Array = []
	for g in ghosts:
		if g["state"] != "dying":
			out.append(int(g["wi"]))
	var c := 0
	for q in wave_q:
		if c >= 2:
			break
		out.append(int(q["wi"]))
		c += 1
	return out


func _pick_card_word(slot: int) -> int:
	var shown: Array = []
	for i in cards.size():
		if i != slot and int(cards[i]) >= 0:
			shown.append(int(cards[i]))
	var wanted := _wanted()
	var hit := 0
	for s in shown:
		if wanted.has(s):
			hit += 1
	var cand: Array = []
	if hit < 2:
		for wi in wanted:
			if not shown.has(wi):
				cand.append(wi)
	if cand.is_empty():
		for wi in stage_idx:
			if not shown.has(wi):
				cand.append(wi)
	if cand.is_empty():
		return int(stage_idx[0])
	# tránh hai thẻ cùng chữ hiển thị
	var best: Array = []
	for wi in cand:
		var dup := false
		for s in shown:
			if a_text(int(s)) == a_text(int(wi)):
				dup = true
		if not dup:
			best.append(wi)
	if best.is_empty():
		best = cand
	return int(best[rng.randi() % best.size()])


# ---------------------------------------------------------------- tiện ích lưới
func cell_center(col: int, row: int) -> Vector2:
	return Vector2(X0 + col * CW + CW / 2.0, Y0 + row * RH + RH / 2.0)


func cell_at(p: Vector2) -> Vector2i:
	var c := int(floor((p.x - X0) / CW))
	var r := int(floor((p.y - Y0) / RH))
	if p.x < X0 or p.y < Y0 or c < 0 or c >= COLS or r < 0 or r >= ROWS:
		return Vector2i(-1, -1)
	return Vector2i(c, r)


func unit_at(col: int, row: int) -> Dictionary:
	for u in units:
		if int(u["col"]) == col and int(u["row"]) == row:
			return u
	return {}


func toast(s: String) -> void:
	toast_s = s
	toast_t = 1.6


func popup(s: String, pos: Vector2, col: Color, size: int = 22) -> void:
	popups.append({"text": s, "pos": pos, "t": 0.0, "col": col, "size": size})


func _alive_ghosts() -> int:
	var n := 0
	for g in ghosts:
		if g["state"] != "dying" and g["state"] != "leave":
			n += 1
	return n


# ---------------------------------------------------------------- vòng lặp
func update_game(dt: float) -> void:
	anim_t += dt
	if toast_t > 0.0:
		toast_t -= dt
	if banner_t > 0.0:
		banner_t -= dt
	shake = maxf(0.0, shake - dt * 3.0)
	flash = maxf(0.0, flash - dt * 2.5)
	if state != S.PLAY:
		return
	_update_spawning(dt)
	_update_coins(dt)
	_update_units(dt)
	_update_ghosts(dt)
	_update_bullets(dt)
	_update_cards(dt)
	var i := popups.size() - 1
	while i >= 0:
		popups[i]["t"] = float(popups[i]["t"]) + dt
		if float(popups[i]["t"]) > 1.2:
			popups.remove_at(i)
		i -= 1
	_check_end()


func _update_spawning(dt: float) -> void:
	if wave_q.is_empty():
		if wave_idx + 1 >= plan_waves.size():
			return
		gap_t += dt
		if (_alive_ghosts() <= 1 and gap_t >= 3.0) or gap_t >= 15.0:
			wave_idx += 1
			wave_q = plan_waves[wave_idx].duplicate()
			spawn_cd = 0.6
			banner = "Đợt %d/%d" % [wave_idx + 1, WAVES]
			banner_t = 1.8
		return
	spawn_cd -= dt
	if spawn_cd <= 0.0:
		var q: Dictionary = wave_q.pop_front()
		_spawn_ghost(q)
		spawn_cd = rng.randf_range(6.0, 9.0) * maxf(0.62, 1.0 - 0.04 * stage)
		if wave_q.is_empty():
			gap_t = 0.0


func _spawn_ghost(q: Dictionary) -> void:
	var rows: Array = [0, 1, 2, 3, 4]
	rows.shuffle()
	var row: int = rows[0]
	for r in rows:
		if not last_rows.has(r):
			row = r
			break
	last_rows.append(row)
	if last_rows.size() > 2:
		last_rows.pop_front()
	var kind: String = q["kind"]
	var mult := {"blue": 1.0, "red": 0.9, "green": 0.95, "yellow": 0.85}
	var base := (13.0 + 0.9 * minf(float(stage), 12.0)) * float(mult[kind])
	ghosts.append({
		"id": uid, "row": row, "x": SPAWN_X, "kind": kind, "wi": int(q["wi"]), "state": "walk", "speed": base * rng.randf_range(0.92, 1.1),
		"t": rng.randf() * 3.0, "st": 0.0, "ref": -1, "burst": 0.0, "burst_warn": 0.0, "burst_cd": rng.randf_range(5.0, 9.0),
		"reported": false, "wrong": 0, "hit": 0.0, "fr": 3, "alpha": 1.0,
	})
	uid += 1


func _update_coins(dt: float) -> void:
	coin_t -= dt
	if coin_t <= 0.0:
		coin_t = COIN_EVERY
		if coin_items.size() < 4:
			var free: Array = []
			for c in COLS:
				for r in ROWS:
					if unit_at(c, r).is_empty():
						free.append(Vector2i(c, r))
			if free.size() > 0:
				var cl: Vector2i = free[rng.randi() % free.size()]
				coin_items.append({"pos": cell_center(cl.x, cl.y), "t": 0.0, "ph": rng.randf() * 6.0})
	var i := coin_items.size() - 1
	while i >= 0:
		coin_items[i]["t"] = float(coin_items[i]["t"]) + dt
		if float(coin_items[i]["t"]) > COIN_LIFE:
			coin_items.remove_at(i)
		i -= 1


func _update_cards(dt: float) -> void:
	var wanted := _wanted()
	for i in 6:
		var wi: int = int(cards[i])
		if wi < 0:
			continue
		# thẻ không còn u hồn nào cần -> thay từ mới sau 3 giây
		var needed := wanted.has(wi)
		if not needed and not wanted.is_empty():
			card_stale[i] = float(card_stale[i]) + dt
			if float(card_stale[i]) > 3.0:
				card_stale[i] = 0.0
				cards[i] = _pick_card_word(i)
		else:
			card_stale[i] = 0.0


# ---------------------------------------------------------------- đơn vị (gấu trúc / sủi cảo)
func _update_units(dt: float) -> void:
	var i := units.size() - 1
	while i >= 0:
		var u: Dictionary = units[i]
		u["t"] = float(u["t"]) + dt
		if u["type"] == "dump":
			if u["contact"]:
				u["hold"] = float(u["hold"]) + dt
				if float(u["hold"]) >= DUMP_HOLD:
					popup("Hết giữ chân", cell_center(int(u["col"]), int(u["row"])) + Vector2(0, -40), Color("fde68a"), 16)
					units.remove_at(i)
		else:
			_update_panda(u, dt)
			if u["state"] == "gone":
				units.remove_at(i)
		i -= 1


func _find_ghost(id: int) -> Dictionary:
	for g in ghosts:
		if int(g["id"]) == id:
			return g
	return {}


func _release_ghost(id: int, by_unit: int = -1) -> void:
	var g := _find_ghost(id)
	if g.is_empty() or g["state"] == "dying":
		return
	if by_unit >= 0 and int(g["ref"]) != by_unit:
		return # u hồn đang bị đơn vị khác giữ
	g["state"] = "walk"
	g["ref"] = -1
	if g["kind"] == "yellow":
		g["burst_warn"] = 0.0
		g["burst"] = 1.2


func _update_panda(u: Dictionary, dt: float) -> void:
	var st: String = u["state"]
	if st == "wait":
		var tg := _find_target(u)
		if not tg.is_empty():
			_start_fight(u, tg)
		return
	var g := _find_ghost(int(u["ghost"]))
	var t: float = u["t"]
	var pcenter := cell_center(int(u["col"]), int(u["row"]))
	if st == "fight":
		var phase: String = u["phase"]
		var ok: bool = u["ok"]
		# u hồn mục tiêu đã biến mất (bị gấu trúc khác hạ...) trước khi gấu trúc này bị loại: quay lại chờ
		if (not ok and (phase == "shoot" or phase == "doomed")) or (ok and phase == "shoot"):
			if g.is_empty() or (not ok and (g["state"] == "dying" or g["state"] == "leave")):
				u["state"] = "wait"
				u["phase"] = ""
				return
		if ok:
			# bắn 3-4 viên rồi biến mất cùng u hồn
			if phase == "shoot":
				if int(u["shot_i"]) < int(u["shots"]) and t >= float(u["next_shot"]):
					u["shot_i"] = int(u["shot_i"]) + 1
					u["next_shot"] = float(u["next_shot"]) + 0.27
					bullets.append({"x": pcenter.x + 30.0, "row": int(u["row"]), "dir": 1, "kind": "hit", "uid": int(u["id"]), "gid": int(u["ghost"]), "t": 0.0})
					beep(620.0 + 40.0 * int(u["shot_i"]), 0.06, "triangle", 0.05)
				if int(u["shot_i"]) >= int(u["shots"]) and int(u["landed"]) >= int(u["shots"]):
					u["phase"] = "vanish"
					u["pt"] = 0.0
					if not g.is_empty():
						_kill_ghost(g)
			elif phase == "vanish":
				u["pt"] = float(u["pt"]) + dt
				if float(u["pt"]) > 0.55:
					u["state"] = "gone"
		else:
			match phase:
				"shoot":
					# gấu trúc vẫn bắn thử một lá; lá này không hạ được u hồn
					if int(u["shot_i"]) < 1 and t >= 0.35:
						u["shot_i"] = 1
						bullets.append({"x": pcenter.x + 30.0, "row": int(u["row"]), "dir": 1, "kind": "wrong", "uid": int(u["id"]), "gid": int(u["ghost"]), "t": 0.0})
				"eat":
					# u hồn hồng ăn gấu trúc 2 lần
					u["pt"] = float(u["pt"]) + dt
					if float(u["pt"]) >= 1.3:
						u["phase"] = "die"
						u["pt"] = 0.0
				"hurt":
					u["pt"] = float(u["pt"]) + dt
					if float(u["pt"]) > 0.45:
						u["phase"] = "die"
						u["pt"] = 0.0
				"die":
					u["pt"] = float(u["pt"]) + dt
					if float(u["pt"]) > 0.75:
						u["state"] = "gone"
						_release_ghost(int(u["ghost"]), int(u["id"]))


# u hồn gần nhất cùng hàng đang đi trong tầm bắn (đã hiện trên sân) và chưa bị gấu trúc khác "khoá"
func _find_target(u: Dictionary) -> Dictionary:
	var ux: float = cell_center(int(u["col"]), int(u["row"])).x
	var best: Dictionary = {}
	var best_d := 99999.0
	for g in ghosts:
		if int(g["row"]) != int(u["row"]):
			continue
		var st: String = g["state"]
		if st != "walk" and st != "hold":
			continue
		var gx: float = g["x"]
		var d := gx - ux
		if d > 24.0 and d <= RANGE and gx <= 955.0 and d < best_d:
			best = g
			best_d = d
	return best


# u hồn tới sát gấu trúc đã bị nó "đánh dấu" (trả lời sai): thực hiện kỹ năng loại gấu trúc
func _doom_contact(g: Dictionary, u: Dictionary) -> void:
	g["state"] = "fight"
	g["ref"] = int(u["id"])
	g["st"] = 0.0
	u["phase"] = "eat" if String(g["kind"]) == "red" else "hurt"
	u["pt"] = 0.0
	u["t"] = 0.0


func _start_fight(u: Dictionary, g: Dictionary) -> void:
	u["state"] = "fight"
	u["t"] = 0.0
	u["pt"] = 0.0
	u["ghost"] = int(g["id"])
	u["gkind"] = String(g["kind"])
	var ok := is_match(int(u["wi"]), int(g["wi"]))
	u["ok"] = ok
	u["shot_i"] = 0
	u["landed"] = 0
	u["phase"] = "shoot"
	if ok:
		u["shots"] = rng.randi_range(3, 4)
		u["next_shot"] = 0.4
		# u hồn đứng yên (choáng) trong lúc bị bắn
		g["state"] = "fight"
		g["ref"] = int(u["id"])
		g["st"] = 0.0
		g["fr"] = 4
	else:
		u["shots"] = 1
		g["wrong"] = int(g["wrong"]) + 1
		st_wrong += 1
		if not bool(g["reported"]):
			g["reported"] = true
			post({"type": "game-word", "word": String(pool[int(g["wi"])]["word"]), "ok": false})
		if String(g["kind"]) == "green":
			# u hồn xanh lá đứng lại để phản đạn
			g["state"] = "fight"
			g["ref"] = int(u["id"])
			g["st"] = 0.0
		beep(180.0, 0.18, "sawtooth", 0.05)


func _kill_ghost(g: Dictionary) -> void:
	g["state"] = "dying"
	g["st"] = 0.0
	st_killed += 1
	score += 100
	var pos := Vector2(float(g["x"]), cell_center(0, int(g["row"])).y - 20.0)
	popup("+100", pos, Color("fde047"), 22)
	beep(880.0, 0.12, "triangle", 0.06)
	if not bool(g["reported"]):
		g["reported"] = true
		post({"type": "game-word", "word": String(pool[int(g["wi"])]["word"]), "ok": true})
	post({"type": "game-progress", "run": run_id, "score": score})


# ---------------------------------------------------------------- u hồn
func _update_ghosts(dt: float) -> void:
	var i := ghosts.size() - 1
	while i >= 0:
		var g: Dictionary = ghosts[i]
		g["t"] = float(g["t"]) + dt
		g["hit"] = maxf(0.0, float(g["hit"]) - dt)
		var st: String = g["state"]
		if st == "walk":
			_ghost_walk(g, dt)
		elif st == "fight":
			g["st"] = float(g["st"]) + dt
			var u := _unit_by_id(int(g["ref"]))
			if u.is_empty():
				_release_ghost(int(g["id"]))
			else:
				g["fr"] = _ghost_fight_frame(g, u)
		elif st == "hold":
			g["st"] = float(g["st"]) + dt
			var u2 := _unit_by_id(int(g["ref"]))
			if u2.is_empty():
				_release_ghost(int(g["id"]))
		elif st == "dying":
			g["st"] = float(g["st"]) + dt
			if float(g["st"]) > 1.15:
				ghosts.remove_at(i)
		elif st == "leave":
			g["alpha"] = float(g["alpha"]) - dt * 3.0
			if float(g["alpha"]) <= 0.0:
				ghosts.remove_at(i)
		i -= 1


func _unit_by_id(id: int) -> Dictionary:
	for u in units:
		if int(u["id"]) == id:
			return u
	return {}


func _ghost_fight_frame(g: Dictionary, u: Dictionary) -> int:
	var t: float = g["st"]
	if bool(u["ok"]):
		return 4 if t < 0.5 else 3
	match String(g["kind"]):
		"red":
			return 4 if int(t / 0.32) % 2 == 0 else 3
		"green":
			if u["phase"] == "shoot":
				return 3
			return 5 if t < 3.0 else 3
		_:
			return 4 if t < 0.5 else 3


func _ghost_walk(g: Dictionary, dt: float) -> void:
	var sp: float = g["speed"]
	# kỹ năng chạy nhanh của u hồn vàng
	if g["kind"] == "yellow":
		if float(g["burst_warn"]) > 0.0:
			g["burst_warn"] = float(g["burst_warn"]) - dt
			sp = 0.0
			if float(g["burst_warn"]) <= 0.0:
				g["burst"] = 1.6
		elif float(g["burst"]) > 0.0:
			g["burst"] = float(g["burst"]) - dt
			sp *= 2.5
			if float(g["burst"]) <= 0.0:
				g["burst_cd"] = rng.randf_range(7.0, 10.0)
		else:
			g["burst_cd"] = float(g["burst_cd"]) - dt
			if float(g["burst_cd"]) <= 0.0:
				g["burst_warn"] = 0.45
	var nx: float = float(g["x"]) - sp * dt
	# gặp đơn vị cùng hàng?
	var best: Dictionary = {}
	var best_x := -9999.0
	for u in units:
		if int(u["row"]) != int(g["row"]):
			continue
		var ux: float = cell_center(int(u["col"]), int(u["row"])).x
		if ux <= nx + 30.0 and nx - ux <= ENG and ux > best_x:
			best = u
			best_x = ux
	if not best.is_empty():
		var d: float = nx - best_x
		if best["type"] == "dump":
			g["x"] = maxf(nx, best_x + 62.0)
			if float(g["x"]) - best_x <= 70.0:
				best["contact"] = true
				g["state"] = "hold"
				g["ref"] = int(best["id"])
				g["st"] = 0.0
				g["x"] = best_x + 66.0
		elif best["state"] == "wait":
			# gấu trúc vừa được đặt sát u hồn: đối đầu ngay
			g["x"] = nx
			if d <= CONTACT:
				_start_fight(best, g)
		elif best["state"] == "fight" and best["phase"] == "doomed" and int(best["ghost"]) == int(g["id"]):
			g["x"] = nx
			if d <= CONTACT:
				_doom_contact(g, best)
		else:
			# gấu trúc đang bận với u hồn khác: dừng chờ phía sau
			if d <= 70.0:
				g["state"] = "hold"
				g["ref"] = int(best["id"])
				g["st"] = 0.0
				g["x"] = best_x + 66.0
			else:
				g["x"] = nx
		return
	g["x"] = nx
	if nx <= HOUSE_X:
		hearts -= 1
		st_missed += 1
		shake = 1.0
		flash = 1.0
		g["state"] = "leave"
		beep(150.0, 0.3, "square", 0.06)
		popup("-1 tim", Vector2(HOUSE_X + 20.0, cell_center(0, int(g["row"])).y - 20.0), Color("f87171"), 24)
		if not bool(g["reported"]):
			g["reported"] = true
			post({"type": "game-word", "word": String(pool[int(g["wi"])]["word"]), "ok": false})


# ---------------------------------------------------------------- đạn
func _update_bullets(dt: float) -> void:
	var i := bullets.size() - 1
	while i >= 0:
		var b: Dictionary = bullets[i]
		b["t"] = float(b["t"]) + dt
		var done := false
		if b["kind"] == "reflect":
			b["x"] = float(b["x"]) - 460.0 * dt
			var u := _unit_by_id(int(b["uid"]))
			if u.is_empty():
				done = true
			else:
				var ux: float = cell_center(int(u["col"]), int(u["row"])).x
				if float(b["x"]) <= ux + 10.0:
					done = true
					u["phase"] = "hurt"
					u["pt"] = 0.0
					beep(260.0, 0.12, "square", 0.05)
		else:
			b["x"] = float(b["x"]) + 520.0 * dt
			var g := _find_ghost(int(b["gid"]))
			if g.is_empty() or g["state"] == "dying":
				done = true
			elif float(b["x"]) >= float(g["x"]) - 24.0:
				done = true
				var u2 := _unit_by_id(int(b["uid"]))
				if b["kind"] == "hit":
					g["hit"] = 0.14
					if not u2.is_empty():
						u2["landed"] = int(u2["landed"]) + 1
				elif String(g["kind"]) == "green":
					# u hồn xanh lá phản đạn
					g["fr"] = 5
					if not u2.is_empty():
						bullets.append({"x": float(g["x"]) - 30.0, "row": int(g["row"]), "dir": -1, "kind": "reflect", "uid": int(u2["id"]), "gid": int(g["id"]), "t": 0.0})
						u2["phase"] = "wait_reflect"
						popup("Phản đạn!", Vector2(float(g["x"]), cell_center(0, int(g["row"])).y - 46.0), Color("86efac"), 18)
				else:
					# sai từ: lá tre không hạ được u hồn; gấu trúc chờ u hồn tới và bị loại theo kỹ năng
					g["hit"] = 0.12
					if not u2.is_empty():
						u2["phase"] = "doomed"
					popup("Sai rồi!", Vector2(float(g["x"]), cell_center(0, int(g["row"])).y - 46.0), Color("fca5a5"), 20)
		if done:
			bullets.remove_at(i)
		i -= 1


# ---------------------------------------------------------------- kết thúc chặng
func _check_end() -> void:
	if hearts <= 0:
		_lose()
		return
	if wave_idx + 1 >= plan_waves.size() and wave_q.is_empty() and ghosts.is_empty():
		_win()


func _lose() -> void:
	state = S.LOSE
	hold = {}
	report_score(score, {"stage": stage + 1})
	beep(140.0, 0.5, "sawtooth", 0.07)


func _win() -> void:
	hold = {}
	var acc_bonus := 100 if st_wrong == 0 and st_missed == 0 else 0
	st_bonus = hearts * 50 + acc_bonus
	score += st_bonus
	post({"type": "game-progress", "run": run_id, "score": score})
	beep(660.0, 0.2, "triangle", 0.07)
	if stage + 1 >= n_stages:
		done_all = true
		state = S.DONE
		_clear_save()
		report_score(score, {"stage": n_stages})
	else:
		state = S.WIN
		_write_save(stage + 1, score)


# ---------------------------------------------------------------- nhập liệu
func on_key(k: int) -> void:
	if state == S.PLAY:
		if k == KEY_ESCAPE:
			if not hold.is_empty():
				_cancel_hold()
			else:
				state = S.PAUSE
		elif k >= KEY_1 and k <= KEY_6:
			on_button("c%d" % (k - KEY_1))
		elif k == KEY_7:
			on_button("cd")
		elif k == KEY_8:
			on_button("cs")
		elif k == KEY_P:
			state = S.PAUSE
	elif state == S.PAUSE and (k == KEY_ESCAPE or k == KEY_P):
		state = S.PLAY


func _cancel_hold() -> void:
	if hold.is_empty():
		return
	if hold["type"] != "shovel":
		coins += int(hold["cost"])
	hold = {}
	sel_cell = Vector2i(-1, -1)


func _can_place(c: Vector2i) -> bool:
	if c.x < 0:
		return false
	return unit_at(c.x, c.y).is_empty()


func _place_now(c: Vector2i) -> void:
	var t: String = hold["type"]
	if t == "panda":
		units.append({"id": uid, "type": "panda", "row": c.y, "col": c.x, "wi": int(hold["wi"]), "state": "wait", "t": rng.randf() * 3.0, "ghost": -1, "phase": "", "pt": 0.0})
		cards[int(hold["slot"])] = _pick_card_word(int(hold["slot"]))
		card_stale[int(hold["slot"])] = 0.0
	else:
		units.append({"id": uid, "type": "dump", "row": c.y, "col": c.x, "state": "wait", "t": 0.0, "contact": false, "hold": 0.0})
	uid += 1
	popup("Đã đặt", cell_center(c.x, c.y) + Vector2(0, -36), Color("bbf7d0"), 16)
	beep(520.0, 0.08, "triangle", 0.05)
	hold = {}
	sel_cell = Vector2i(-1, -1)


func on_press(pos: Vector2) -> void:
	if state != S.PLAY:
		return
	# nhặt xu
	var i := coin_items.size() - 1
	while i >= 0:
		var cp: Vector2 = coin_items[i]["pos"]
		if cp.distance_to(pos) <= 34.0:
			coin_items.remove_at(i)
			coins += COIN_VALUE
			popup("+%d" % COIN_VALUE, cp + Vector2(0, -20), Color("fde047"), 22)
			beep(990.0, 0.08, "sine", 0.06)
			return
		i -= 1
	if hold.is_empty():
		return
	var c := cell_at(pos)
	if c.x < 0:
		return
	if hold["type"] == "shovel":
		var u := unit_at(c.x, c.y)
		if u.is_empty():
			return
		if u["type"] == "panda" and u["state"] != "wait":
			toast("Gấu trúc đang chiến đấu, chưa thể xúc")
			return
		popup("Đã xúc", cell_center(c.x, c.y) + Vector2(0, -36), Color("e5e7eb"), 16)
		units.erase(u)
		hold = {}
		beep(300.0, 0.1, "square", 0.05)
		return
	if not _can_place(c):
		toast("Ô này đã có nhân vật")
		return
	if sel_cell == c:
		_place_now(c)
	else:
		sel_cell = c


func on_button(id: String) -> void:
	match id:
		"play_new":
			start_new()
		"play_cont":
			continue_game()
		"sound":
			sound_on = not sound_on
		"pause":
			state = S.PAUSE
		"resume":
			state = S.PLAY
		"menu":
			state = S.MENU
			_check_save()
		"next":
			stage += 1
			_begin_stage()
		"retry":
			retry_stage()
		"exit":
			if score > 0 and not score_reported and state != S.MENU:
				report_score(score, {"stage": stage + 1})
			if embedded:
				post({"type": "game-exit"})
			else:
				state = S.MENU
				_check_save()
		"ok":
			if not hold.is_empty() and _can_place(sel_cell):
				_place_now(sel_cell)
		"no":
			_cancel_hold()
		"cancel":
			_cancel_hold()
		_:
			if id.begins_with("qm_"):
				qmode = id.substr(3)
				_check_save()
			elif id.begins_with("lv_"):
				var lv := int(id.substr(3))
				if sel_levels.has(lv):
					if sel_levels.size() > 1:
						sel_levels.erase(lv)
				else:
					sel_levels.append(lv)
				_refresh_pool()
				_check_save()
			elif state == S.PLAY and id.begins_with("c") and id.length() == 2 and id != "cd" and id != "cs":
				_card_tap(int(id.substr(1)))
			elif state == S.PLAY and id == "cd":
				_dump_tap()
			elif state == S.PLAY and id == "cs":
				_shovel_tap()


func _has_free_cell() -> bool:
	return units.size() < COLS * ROWS


func _card_tap(slot: int) -> void:
	if not hold.is_empty():
		var same: bool = hold["type"] == "panda" and int(hold["slot"]) == slot
		_cancel_hold()
		if same:
			return
	if coins < PANDA_COST:
		toast("Chưa đủ xu (cần %d)" % PANDA_COST)
		beep(200.0, 0.1, "square", 0.04)
		return
	if not _has_free_cell():
		toast("Sân đã đầy")
		return
	coins -= PANDA_COST
	hold = {"type": "panda", "slot": slot, "wi": int(cards[slot]), "cost": PANDA_COST}
	sel_cell = Vector2i(-1, -1)
	beep(440.0, 0.07, "triangle", 0.05)


func _dump_tap() -> void:
	if not hold.is_empty():
		var same: bool = hold["type"] == "dump"
		_cancel_hold()
		if same:
			return
	if coins < DUMP_COST:
		toast("Chưa đủ xu (cần %d)" % DUMP_COST)
		return
	if not _has_free_cell():
		toast("Sân đã đầy")
		return
	coins -= DUMP_COST
	hold = {"type": "dump", "cost": DUMP_COST}
	sel_cell = Vector2i(-1, -1)
	beep(400.0, 0.07, "triangle", 0.05)


func _shovel_tap() -> void:
	if not hold.is_empty():
		var same: bool = hold["type"] == "shovel"
		_cancel_hold()
		if same:
			return
	hold = {"type": "shovel", "cost": 0}
	sel_cell = Vector2i(-1, -1)


# ---------------------------------------------------------------- vẽ: tiện ích
func spr(name: String, anchor: Vector2, at: Vector2, scale: float, flip: bool = false, mod: Color = Color.WHITE) -> void:
	var t: Texture2D = tex[name]
	var sz := Vector2(t.get_size()) * scale
	var top := at - anchor * scale
	if flip:
		# lật ngang quanh điểm neo (ảnh gốc vẽ u hồn bay sang phải, game cho chạy sang trái)
		draw_texture_rect(t, Rect2(at.x - sz.x + anchor.x * scale, top.y, -sz.x, sz.y), false, mod)
	else:
		draw_texture_rect(t, Rect2(top, sz), false, mod)


func outline_txt(s: String, pos: Vector2, size: int, col: Color, width: float, oc: Color = Color(0.15, 0.08, 0.02, 0.95)) -> void:
	for o in [Vector2(-2, 0), Vector2(2, 0), Vector2(0, -2), Vector2(0, 2), Vector2(-1.5, -1.5), Vector2(1.5, 1.5), Vector2(-1.5, 1.5), Vector2(1.5, -1.5)]:
		draw_string(font, pos + o, s, HORIZONTAL_ALIGNMENT_CENTER, width, size, oc)
	draw_string(font, pos, s, HORIZONTAL_ALIGNMENT_CENTER, width, size, col)


const BRK := TextServer.BREAK_WORD_BOUND | TextServer.BREAK_GRAPHEME_BOUND | TextServer.BREAK_MANDATORY


func fit_text(s: String, r: Rect2, max_size: int, min_size: int, col: Color, max_lines: int = 3) -> void:
	var size := max_size
	var sz := Vector2.ZERO
	while size > min_size:
		sz = font.get_multiline_string_size(s, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, size, max_lines, BRK)
		if sz.y <= r.size.y and sz.x <= r.size.x + 1.0:
			break
		size -= 1
	sz = font.get_multiline_string_size(s, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, size, max_lines, BRK)
	var y := r.position.y + (r.size.y - sz.y) / 2.0 + font.get_ascent(size)
	draw_multiline_string(font, Vector2(r.position.x, y), s, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, size, max_lines, col, BRK)


# ---------------------------------------------------------------- vẽ: màn chơi
func draw_game() -> void:
	if state == S.MENU:
		_draw_menu()
		return
	var off := Vector2.ZERO
	if shake > 0.0:
		off = Vector2(sin(anim_t * 60.0), cos(anim_t * 53.0)) * shake * 5.0
	draw_set_transform(off, 0.0, Vector2.ONE)
	draw_texture_rect(tex["bg"], Rect2(0, 0, W, H), false)
	_draw_field()
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_hud()
	if flash > 0.0:
		draw_rect(Rect2(0, 0, W, H), Color(1, 0.1, 0.1, flash * 0.22))
	if banner_t > 0.0 and state == S.PLAY:
		var a := clampf(banner_t / 0.5, 0.0, 1.0)
		box(Rect2(W / 2.0 - 190, 236, 380, 70), Color(0.15, 0.08, 0.02, 0.62 * a), 18)
		outline_txt(banner, Vector2(W / 2.0 - 300, 285), 38, Color(1, 0.93, 0.6, a), 600.0)
	if toast_t > 0.0:
		box(Rect2(W / 2.0 - 190, 470, 380, 34), Color(0.1, 0.05, 0.02, 0.8), 16)
		ctxt(toast_s, W / 2.0 + 0.0, 493, 18, Color("fde68a"))
	match state:
		S.PAUSE:
			_draw_pause()
		S.WIN:
			_draw_result(true)
		S.LOSE:
			_draw_result(false)
		S.DONE:
			_draw_done()


func _draw_field() -> void:
	# ô được phép đặt
	if not hold.is_empty() and state == S.PLAY:
		var pulse := 0.12 + 0.06 * sin(anim_t * 6.0)
		for c in COLS:
			for r in ROWS:
				var u := unit_at(c, r)
				var rc := Rect2(X0 + c * CW + 3, Y0 + r * RH + 3, CW - 6, RH - 6)
				if hold["type"] == "shovel":
					if not u.is_empty():
						box(rc, Color(1, 0.3, 0.2, 0.22 + pulse), 8, Color(1, 0.4, 0.3, 0.9), 2)
				elif u.is_empty():
					box(rc, Color(1, 1, 1, pulse), 8)
		var hc := cell_at(get_local_mouse_position())
		if hold["type"] != "shovel" and sel_cell.x < 0 and _can_place(hc) and not embedded:
			_draw_hold_preview(hc, 0.45)
		if hold["type"] == "panda":
			var rcell := sel_cell if sel_cell.x >= 0 else hc
			if _can_place(rcell) and (sel_cell.x >= 0 or not embedded):
				_draw_range(rcell)
		if sel_cell.x >= 0:
			var rc2 := Rect2(X0 + sel_cell.x * CW + 2, Y0 + sel_cell.y * RH + 2, CW - 4, RH - 4)
			box(rc2, Color(1, 0.95, 0.4, 0.28), 8, Color("fde047"), 3)
			_draw_hold_preview(sel_cell, 0.7)
	# xu
	for c in coin_items:
		var cp: Vector2 = c["pos"]
		var life: float = float(c["t"])
		if life > COIN_LIFE - 2.0 and int(life * 8.0) % 2 == 0:
			continue
		var bob := sin(anim_t * 4.0 + float(c["ph"])) * 3.0
		var sc := minf(1.0, life * 5.0) * 0.46
		draw_circle(cp + Vector2(0, bob), 24.0 * sc / 0.46, Color(1, 0.95, 0.5, 0.28))
		spr("coin", Vector2(48, 48), cp + Vector2(0, bob), sc)
	# theo hàng: đơn vị -> u hồn
	for r in ROWS:
		for u in units:
			if int(u["row"]) == r:
				_draw_unit(u)
		for g in ghosts:
			if int(g["row"]) == r:
				_draw_ghost(g)
	for b in bullets:
		_draw_bullet(b)
	for p in popups:
		var k: float = float(p["t"]) / 1.2
		var col: Color = p["col"]
		col.a = 1.0 - k * k
		var pp: Vector2 = (p["pos"] as Vector2) + Vector2(0, -34.0 * k)
		outline_txt(String(p["text"]), pp - Vector2(150, 0), int(p["size"]), col, 300.0)


# dải tầm bắn của gấu trúc (~3,5 ô về phía bên phải, nơi u hồn đi tới)
func _draw_range(c: Vector2i) -> void:
	var cc := cell_center(c.x, c.y)
	var x2 := minf(cc.x + RANGE, 956.0)
	var r := Rect2(cc.x, Y0 + c.y * RH + 8, x2 - cc.x, RH - 16)
	box(r, Color(1, 0.95, 0.5, 0.22), 10, Color(1, 0.95, 0.5, 0.85), 2)
	var x := cc.x + 40.0
	while x < x2 - 10.0:
		var m := Vector2(x, cc.y)
		draw_colored_polygon(PackedVector2Array([m + Vector2(-5, -8), m + Vector2(6, 0), m + Vector2(-5, 8)]), Color(1, 0.95, 0.5, 0.85))
		x += 46.0


func _draw_hold_preview(c: Vector2i, a: float) -> void:
	var cc := cell_center(c.x, c.y)
	if hold["type"] == "panda":
		spr("p_idle_0", Vector2(80, 165), Vector2(cc.x, cc.y + RH / 2.0 - 2.0), PS, false, Color(1, 1, 1, a))
	else:
		spr("d_0", Vector2(130, 245), Vector2(cc.x, cc.y + RH / 2.0 - 3.0), DS, false, Color(1, 1, 1, a))


func _draw_unit(u: Dictionary) -> void:
	var cc := cell_center(int(u["col"]), int(u["row"]))
	var foot := Vector2(cc.x, cc.y + RH / 2.0 - 2.0)
	var t: float = u["t"]
	if u["type"] == "dump":
		var f := int(t * 3.0) % 4
		spr("d_%d" % f, Vector2(130, 245), foot + Vector2(0, 1), DS)
		if bool(u["contact"]):
			var k: float = float(u["hold"]) / DUMP_HOLD
			draw_arc(cc + Vector2(0, -34), 11.0, -PI / 2.0, -PI / 2.0 + TAU * (1.0 - k), 24, Color("fde047"), 4.0)
			draw_arc(cc + Vector2(0, -34), 11.0, 0.0, TAU, 24, Color(0, 0, 0, 0.35), 1.5)
		return
	var name := "p_idle_0"
	var mod := Color.WHITE
	var st: String = u["state"]
	if st == "wait":
		name = "p_idle_%d" % (int(t * 4.0) % 6)
	else:
		var ph: String = u["phase"]
		if bool(u["ok"]):
			if ph == "shoot":
				name = _atk_frame(t)
			else:
				var k2: float = float(u["pt"])
				var fi := mini(5, 3 + int(k2 / 0.2))
				name = "p_die_%d" % fi
		else:
			var kind: String = u["gkind"]
			var pt: float = u["pt"]
			if kind == "red" and ph == "eat":
				name = "p_hurt_%d" % (1 if int(t / 0.32) % 2 == 0 else 2)
				var k3: float = fmod(t, 0.65) / 0.65
				draw_rect(Rect2(cc.x - 20, cc.y - 40, 40, 5), Color(0, 0, 0, 0.5))
				draw_rect(Rect2(cc.x - 19, cc.y - 39, 38 * k3, 3), Color("fb7185"))
			elif ph == "shoot":
				name = _atk_frame(t)
			elif ph == "wait_reflect" or ph == "doomed":
				name = "p_hurt_0"
			elif ph == "hurt":
				name = "p_hurt_%d" % (0 if pt < 0.2 else 1)
			elif ph == "die":
				name = "p_die_%d" % mini(5, int(pt / 0.14))
			else:
				name = "p_hurt_0"
	spr(name, Vector2(80, 165), foot, PS, false, mod)


func _atk_frame(t: float) -> String:
	if t < 0.3:
		return "p_atk_%d" % mini(3, int(t / 0.075))
	var ph := fmod(t - 0.3, 0.27) / 0.27
	return "p_atk_%d" % (4 + int(ph * 4.0))


func _ghost_frame_id(g: Dictionary) -> int:
	match String(g["state"]):
		"walk":
			if g["kind"] == "yellow" and float(g["burst_warn"]) > 0.0:
				return 4
			if float(g["hit"]) > 0.0:
				return 6
			return [0, 1, 2, 1][int(float(g["t"]) * 6.0) % 4]
		"fight":
			if float(g["hit"]) > 0.0:
				return 6
			return int(g["fr"])
		"hold":
			return 7 if int(float(g["t"]) * 3.0) % 2 == 0 else 3
		"dying":
			var s: float = g["st"]
			if s < 0.15:
				return 6
			if s < 0.4:
				return 7
			if s < 0.65:
				return 8
			if s < 0.9:
				return 9
			return 10
		"leave":
			return 0
	return 0


func _draw_ghost(g: Dictionary) -> void:
	var kind: String = g["kind"]
	var f := _ghost_frame_id(g)
	var cy := cell_center(0, int(g["row"])).y + 12.0
	var bob := 0.0
	if g["state"] == "walk":
		bob = sin(float(g["t"]) * 7.0) * 2.0
	var at := Vector2(float(g["x"]), cy + bob)
	var a: float = g["alpha"]
	# bóng
	draw_circle(Vector2(at.x - 6.0, cy + 40.0), 1.0, Color(0, 0, 0, 0))
	if g["state"] != "dying" or f < 10:
		var sh := Color(0, 0, 0, 0.18 * a)
		draw_set_transform(Vector2(at.x - 8.0, cy + 36.0), 0.0, Vector2(1.0, 0.28))
		draw_circle(Vector2.ZERO, 34.0, sh)
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	# vệt tốc độ của u hồn vàng
	if kind == "yellow" and float(g["burst"]) > 0.0 and g["state"] == "walk":
		for i in 3:
			var ly := at.y - 18.0 + i * 16.0
			draw_line(Vector2(at.x + 40.0, ly), Vector2(at.x + 90.0 + i * 10.0, ly), Color(1, 0.95, 0.5, 0.7), 3.0)
	spr("g_%s_%d" % [kind, f], GHOST_ANCHOR, at, GS, true, Color(1, 1, 1, a))
	# chữ trên bảng
	if f <= 8 or (f == 9):
		var bx := at.x + (BOARD.position.x - GHOST_ANCHOR.x) * GS
		var by := at.y + (BOARD.position.y - GHOST_ANCHOR.y) * GS
		var br := Rect2(bx + 3.0, by + 2.0, BOARD.size.x * GS - 6.0, BOARD.size.y * GS - 4.0)
		var col := Color(0.25, 0.13, 0.04, a * (0.5 if f == 9 else 1.0))
		fit_text(q_text(int(g["wi"])), br, 24, 9, col)


func _draw_bullet(b: Dictionary) -> void:
	var y := cell_center(0, int(b["row"])).y + 2.0
	var f := int(float(b["t"]) * 16.0) % 7
	var flip: bool = b["kind"] == "reflect"
	var mod := Color(1, 0.55, 0.55) if flip else Color.WHITE
	var bob := sin(float(b["t"]) * 20.0) * 1.5
	spr("b_%d" % f, Vector2(54, 35), Vector2(float(b["x"]), y + bob), 0.7, flip, mod)


# ---------------------------------------------------------------- vẽ: HUD
func _draw_hud() -> void:
	# bảng trái (trên mái nhà)
	box(Rect2(6, 6, 158, 112), Color(0.2, 0.1, 0.04, 0.78), 14, Color(1, 0.85, 0.4, 0.5), 2)
	spr("coin", Vector2(48, 48), Vector2(30, 32), 0.34)
	for o in [Vector2(-2, 0), Vector2(2, 0), Vector2(0, -2), Vector2(0, 2)]:
		draw_string(font, Vector2(52, 42) + o, str(coins), HORIZONTAL_ALIGNMENT_LEFT, 100.0, 28, Color(0.15, 0.08, 0.02, 0.95))
	draw_string(font, Vector2(52, 42), str(coins), HORIZONTAL_ALIGNMENT_LEFT, 100.0, 28, Color("fde047"))
	for i in START_HEARTS:
		heart(Vector2(26 + i * 34, 68), 26, Color("ef4444") if i < hearts else Color(1, 1, 1, 0.22))
	draw_string(font, Vector2(14, 96), "Chặng %d/%d" % [stage + 1, n_stages], HORIZONTAL_ALIGNMENT_LEFT, 150.0, 15, Color("fef3c7"))
	var wv := clampi(wave_idx + 1, 0, WAVES)
	draw_string(font, Vector2(14, 114), "Đợt %d/%d  ·  %d điểm" % [wv, WAVES, score], HORIZONTAL_ALIGNMENT_LEFT, 150.0, 13, Color(1, 1, 1, 0.85))
	# thẻ
	for i in 6:
		_draw_card(i)
	_draw_special_card("cd", 6)
	_draw_special_card("cs", 7)
	# dải dưới
	var left := stage_idx.size() - st_killed - st_missed
	box(Rect2(176, 506, 330, 26), Color(0.15, 0.08, 0.02, 0.6), 13)
	var prog := float(st_killed + st_missed) / maxf(1.0, float(stage_idx.size()))
	box(Rect2(180, 510, 322 * prog, 18), Color("86efac"), 9)
	draw_string(font, Vector2(176, 525), "Còn %d u hồn" % left, HORIZONTAL_ALIGNMENT_CENTER, 330.0, 15, Color.WHITE)
	if hold.is_empty() and stage == 0 and st_killed < 3:
		box(Rect2(510, 504, 380, 30), Color(0.15, 0.08, 0.02, 0.7), 15)
		draw_string(font, Vector2(510, 525), "Chọn thẻ đúng nghĩa, đặt cùng hàng (bắn xa ~3 ô)", HORIZONTAL_ALIGNMENT_CENTER, 380.0, 14, Color("fde68a"))
	if not hold.is_empty():
		var msg := "Chạm ô để đặt, chạm lần nữa để xác nhận"
		if hold["type"] == "shovel":
			msg = "Chạm vào nhân vật muốn xúc"
		box(Rect2(520, 504, 300, 30), Color(0.15, 0.08, 0.02, 0.75), 15)
		draw_string(font, Vector2(520, 525), msg, HORIZONTAL_ALIGNMENT_CENTER, 300.0, 14, Color("fde68a"))
		button("cancel", Rect2(828, 504, 54, 30), "Hủy", Color(0.75, 0.2, 0.2, 0.9), 15)
	round_button("pause", Vector2(905, 519), 14.0, "II", 14)
	round_button("sound", Vector2(938, 519), 14.0, "", 14)
	speaker_icon(Vector2(938, 519), 0.9)
	if not sound_on:
		draw_line(Vector2(926, 531), Vector2(950, 507), Color("ef4444"), 3.0)
	# xác nhận đặt
	if sel_cell.x >= 0 and not hold.is_empty():
		var cc := cell_center(sel_cell.x, sel_cell.y)
		var by := clampf(cc.y - RH / 2.0 - 10.0, 128.0, 470.0)
		round_button("ok", Vector2(cc.x - 22, by), 15.0, "", 18)
		draw_circle(Vector2(cc.x - 22, by), 14.0, Color("22c55e"))
		draw_polyline(PackedVector2Array([Vector2(cc.x - 29, by), Vector2(cc.x - 23, by + 6), Vector2(cc.x - 14, by - 6)]), Color.WHITE, 3.0)
		round_button("no", Vector2(cc.x + 22, by), 15.0, "", 18)
		draw_circle(Vector2(cc.x + 22, by), 14.0, Color("ef4444"))
		draw_line(Vector2(cc.x + 16, by - 6), Vector2(cc.x + 28, by + 6), Color.WHITE, 3.0)
		draw_line(Vector2(cc.x + 28, by - 6), Vector2(cc.x + 16, by + 6), Color.WHITE, 3.0)


func _card_rect(slot: int) -> Rect2:
	return Rect2(176 + slot * 96, 6, 92, 104)


func _draw_card(i: int) -> void:
	var r := _card_rect(i)
	var wi: int = int(cards[i])
	var can := coins >= PANDA_COST
	var held: bool = not hold.is_empty() and hold["type"] == "panda" and int(hold["slot"]) == i
	buttons.append({"id": "c%d" % i, "rect": r})
	var a := 1.0 if (can or held) else 0.6
	box(r, Color(CREAM.r, CREAM.g, CREAM.b, a), 12, Color("f59e0b") if held else Color(0.45, 0.27, 0.1, a), 4 if held else 3)
	if held:
		box(r.grow(3), Color(1, 0.9, 0.3, 0.25), 14)
	spr("p_idle_%d" % (int(anim_t * 3.0 + i) % 6), Vector2(80, 165), Vector2(r.position.x + 28, r.position.y + 44), 0.28, false, Color(1, 1, 1, a))
	# giá
	box(Rect2(r.position.x + 50, r.position.y + 5, 38, 20), Color(0.35, 0.2, 0.05, 0.9 * a), 10)
	spr("coin", Vector2(48, 48), Vector2(r.position.x + 60, r.position.y + 15), 0.17)
	draw_string(font, Vector2(r.position.x + 64, r.position.y + 20), str(PANDA_COST), HORIZONTAL_ALIGNMENT_LEFT, 30.0, 13, Color("fde047") if can else Color("fca5a5"))
	draw_string(font, Vector2(r.position.x + 4, r.position.y + 14), str(i + 1), HORIZONTAL_ALIGNMENT_LEFT, 20.0, 11, Color(0.45, 0.27, 0.1, 0.6))
	if wi >= 0:
		fit_text(a_text(wi), Rect2(r.position.x + 4, r.position.y + 50, r.size.x - 8, 50), 22, 10, Color(INK.r, INK.g, INK.b, a))


func _draw_special_card(id: String, slot: int) -> void:
	var r := _card_rect(slot)
	buttons.append({"id": id, "rect": r})
	var held: bool = not hold.is_empty() and ((id == "cd" and hold["type"] == "dump") or (id == "cs" and hold["type"] == "shovel"))
	var can := id == "cs" or coins >= DUMP_COST
	var a := 1.0 if (can or held) else 0.6
	box(r, Color(CREAM.r, CREAM.g, CREAM.b, a), 12, Color("f59e0b") if held else Color(0.45, 0.27, 0.1, a), 4 if held else 3)
	if held:
		box(r.grow(3), Color(1, 0.9, 0.3, 0.25), 14)
	if id == "cd":
		spr("d_%d" % (int(anim_t * 3.0) % 4), Vector2(130, 245), Vector2(r.position.x + 38, r.position.y + 54), 0.24, false, Color(1, 1, 1, a))
		box(Rect2(r.position.x + 50, r.position.y + 5, 38, 20), Color(0.35, 0.2, 0.05, 0.9 * a), 10)
		spr("coin", Vector2(48, 48), Vector2(r.position.x + 60, r.position.y + 15), 0.17)
		draw_string(font, Vector2(r.position.x + 64, r.position.y + 20), str(DUMP_COST), HORIZONTAL_ALIGNMENT_LEFT, 30.0, 13, Color("fde047") if can else Color("fca5a5"))
		fit_text("Sủi cảo\ngiữ chân", Rect2(r.position.x + 4, r.position.y + 62, r.size.x - 8, 38), 15, 10, Color(INK.r, INK.g, INK.b, a), 2)
	else:
		spr("shovel", Vector2(55, 55), Vector2(r.position.x + 46, r.position.y + 34), 0.5, false, Color(1, 1, 1, a))
		fit_text("铲子", Rect2(r.position.x + 4, r.position.y + 64, r.size.x - 8, 36), 24, 12, Color(INK.r, INK.g, INK.b, a), 1)
	draw_string(font, Vector2(r.position.x + 4, r.position.y + 14), str(slot + 1), HORIZONTAL_ALIGNMENT_LEFT, 20.0, 11, Color(0.45, 0.27, 0.1, 0.6))


# ---------------------------------------------------------------- vẽ: các màn hình phụ
func _dim(a: float = 0.55) -> void:
	draw_rect(Rect2(0, 0, W, H), Color(0.05, 0.03, 0.01, a))


func _panel(r: Rect2) -> void:
	box(r.grow(5), Color(0.45, 0.27, 0.1, 1.0), 24)
	box(r, Color(CREAM.r, CREAM.g, CREAM.b, 0.98), 20)


func _draw_pause() -> void:
	_dim()
	var r := Rect2(W / 2.0 - 190, 130, 380, 280)
	_panel(r)
	draw_string(font, Vector2(r.position.x, r.position.y + 54), "Tạm dừng", HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 34, INK)
	button("resume", Rect2(r.position.x + 50, r.position.y + 80, 280, 54), "Tiếp tục", Color("16a34a"), 24)
	button("menu", Rect2(r.position.x + 50, r.position.y + 146, 280, 54), "Về menu (giữ mốc đã lưu)", Color("d97706"), 18)
	button("exit", Rect2(r.position.x + 50, r.position.y + 212, 280, 50), "Thoát game", Color("b91c1c"), 20)


func _draw_result(win: bool) -> void:
	_dim(0.6)
	var r := Rect2(W / 2.0 - 250, 90, 500, 350)
	_panel(r)
	var title := "Chặng %d hoàn thành!" % (stage + 1) if win else "U hồn đã tràn vào nhà!"
	draw_string(font, Vector2(r.position.x, r.position.y + 56), title, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 34, Color("15803d") if win else Color("b91c1c"))
	var total := stage_idx.size()
	var lines: Array = [
		["U hồn đã hạ", "%d / %d" % [st_killed, total]],
		["Chọn nhầm (gấu trúc bị loại)", str(st_wrong)],
		["Tim còn lại", str(hearts)],
		["Điểm", "%d" % score],
	]
	if win:
		lines.insert(3, ["Thưởng chặng", "+%d" % st_bonus])
	for i in lines.size():
		var y := r.position.y + 100 + i * 36
		draw_string(font, Vector2(r.position.x + 50, y), String(lines[i][0]), HORIZONTAL_ALIGNMENT_LEFT, 300.0, 20, INK)
		draw_string(font, Vector2(r.position.x + r.size.x - 200, y), String(lines[i][1]), HORIZONTAL_ALIGNMENT_RIGHT, 150.0, 22, Color("92400e"))
	if win:
		draw_string(font, Vector2(r.position.x, r.position.y + 292), "Đã lưu tiến trình: lần sau chơi tiếp từ chặng %d" % (stage + 2), HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 15, Color("15803d"))
		button("next", Rect2(r.position.x + 30, r.position.y + 300, 220, 38), "Chặng tiếp theo", Color("16a34a"), 20)
		button("menu", Rect2(r.position.x + 270, r.position.y + 300, 200, 38), "Về menu", Color("d97706"), 18)
	else:
		draw_string(font, Vector2(r.position.x, r.position.y + 292), "Điểm đã được ghi nhận", HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 15, Color("92400e"))
		button("retry", Rect2(r.position.x + 30, r.position.y + 300, 220, 38), "Chơi lại chặng này", Color("16a34a"), 20)
		button("menu", Rect2(r.position.x + 270, r.position.y + 300, 200, 38), "Về menu", Color("d97706"), 18)


func _draw_done() -> void:
	_dim(0.6)
	var r := Rect2(W / 2.0 - 250, 120, 500, 290)
	_panel(r)
	draw_string(font, Vector2(r.position.x, r.position.y + 64), "Hoàn thành tất cả!", HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 38, Color("15803d"))
	draw_string(font, Vector2(r.position.x, r.position.y + 114), "Bạn đã bảo vệ nhà qua %d chặng" % n_stages, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 20, INK)
	draw_string(font, Vector2(r.position.x, r.position.y + 168), "Tổng điểm: %d" % score, HORIZONTAL_ALIGNMENT_CENTER, r.size.x, 34, Color("92400e"))
	button("menu", Rect2(r.position.x + 130, r.position.y + 214, 240, 50), "Về menu", Color("d97706"), 22)


# ---------------------------------------------------------------- vẽ: menu
func _draw_menu() -> void:
	draw_texture_rect(tex["bg"], Rect2(0, 0, W, H), false)
	_dim(0.5)
	# bìa
	var cr := Rect2(24, 24, 450, 253)
	box(cr.grow(5), Color(0.45, 0.27, 0.1), 18)
	draw_texture_rect(tex["cover"], cr, false)
	# nút chơi
	var by := 296.0
	var n_stage_txt := "%d chặng · %d từ" % [n_stages, pool.size()]
	draw_string(font, Vector2(24, by + 8), n_stage_txt, HORIZONTAL_ALIGNMENT_CENTER, 450.0, 16, Color(1, 1, 1, 0.85))
	if has_save:
		button("play_cont", Rect2(24, by + 20, 450, 62), "Tiếp tục · chặng %d/%d (%d điểm)" % [int(save_info["stage"]) + 1, n_stages, int(save_info["score"])], Color("16a34a"), 24)
		button("play_new", Rect2(24, by + 92, 450, 46), "Chơi mới (xóa tiến trình đã lưu)", Color("d97706"), 18)
	else:
		button("play_new", Rect2(24, by + 20, 450, 70), "Bắt đầu chơi", Color("16a34a"), 30)
		draw_string(font, Vector2(24, by + 118), "Tiến trình tự lưu sau mỗi chặng, hôm sau chơi tiếp được", HORIZONTAL_ALIGNMENT_CENTER, 450.0, 15, Color(1, 1, 1, 0.8))
	# bảng chọn
	var pr := Rect2(500, 24, 436, 440)
	box(pr, Color(0.2, 0.1, 0.04, 0.8), 20, Color(1, 0.85, 0.4, 0.5), 2)
	draw_string(font, Vector2(pr.position.x, pr.position.y + 36), "Kiểu ôn tập", HORIZONTAL_ALIGNMENT_CENTER, pr.size.x, 24, Color("fde68a"))
	for i in QMODES.size():
		var q: Dictionary = QMODES[i]
		var rc := Rect2(pr.position.x + 18, pr.position.y + 54 + i * 62, pr.size.x - 36, 54)
		var on: bool = qmode == String(q["id"])
		buttons.append({"id": "qm_" + String(q["id"]), "rect": rc})
		box(rc, Color("f59e0b") if on else Color(1, 1, 1, 0.1), 12, Color(1, 1, 1, 0.5 if on else 0.2), 2)
		draw_string(font, Vector2(rc.position.x, rc.position.y + 25), String(q["name"]), HORIZONTAL_ALIGNMENT_CENTER, rc.size.x, 20, Color(0.2, 0.1, 0.02) if on else Color.WHITE)
		draw_string(font, Vector2(rc.position.x, rc.position.y + 46), String(q["sub"]), HORIZONTAL_ALIGNMENT_CENTER, rc.size.x, 13, Color(0.3, 0.16, 0.04) if on else Color(1, 1, 1, 0.65))
	var y := pr.position.y + 54 + QMODES.size() * 62 + 18
	if not ext_words:
		draw_string(font, Vector2(pr.position.x, y), "Cấp HSK", HORIZONTAL_ALIGNMENT_CENTER, pr.size.x, 16, Color(1, 1, 1, 0.8))
		var x := pr.position.x + 18
		for lv in levels:
			var on2: bool = sel_levels.has(lv)
			var rl := Rect2(x, y + 8, 40, 32)
			buttons.append({"id": "lv_%d" % lv, "rect": rl})
			box(rl, Color("f59e0b") if on2 else Color(1, 1, 1, 0.12), 10)
			draw_string(font, Vector2(rl.position.x, rl.position.y + 22), str(lv), HORIZONTAL_ALIGNMENT_CENTER, rl.size.x, 18, Color(0.2, 0.1, 0.02) if on2 else Color.WHITE)
			x += 46.0
		y += 52.0
	fit_text("Mua gấu trúc → đặt cùng hàng với u hồn, bắn xa 3–4 ô. Đúng nghĩa: bắn hạ. Sai: mất gấu trúc.", Rect2(pr.position.x + 20, y, pr.size.x - 40, 70), 16, 12, Color(1, 1, 1, 0.8), 3)
	round_button("sound", Vector2(914, 500), 16.0, "", 14)
	speaker_icon(Vector2(914, 500), 1.0)
	if not sound_on:
		draw_line(Vector2(901, 512), Vector2(927, 488), Color("ef4444"), 3.0)
	if embedded:
		button("exit", Rect2(24, 486, 110, 36), "Thoát", Color(0.5, 0.1, 0.1, 0.85), 16)
