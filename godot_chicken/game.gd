extends "res://base.gd"
# BẮN GÀ - ôn từ vựng tiếng Trung: kéo dây ná chọn hướng, thả tay bắn đá vào chú gà mang đáp án tiếng Việt đúng.
# Màn hình ngang 960x540, vẽ bằng code (_draw), sprite trong assets/sprites (cắt từ assets/src bằng tools/extract.gd).
#
# CÁCH CHỈNH NHANH: xem khối CẤU HÌNH ngay dưới đây (số gà, khoảng cách, tốc độ, thời gian, tim, chế độ chơi).

enum S { MENU, PLAY, PAUSE, RESULT }

# ---------------- CẤU HÌNH ----------------
# hearts = 0: không dùng tim | questions = 0: chơi đến khi hết tim
const MODES := {
	"review": {"name": "Ôn tập", "desc": "Không mất tim • 20 câu", "hearts": 0, "questions": 20},
	"compete": {"name": "Thi đấu", "desc": "3 tim • chơi đến khi hết tim", "hearts": 3, "questions": 0},
}
const QUESTION_TIME := 10.0 # giây mỗi câu
const TARGET_CHICKENS := 3 # số gà chạy cùng lúc (mục tiêu, không bắt buộc)
const TARGET_CHICKENS_LATE := 4 # sau LATE_AFTER câu
const LATE_AFTER := 6
const MIN_GAP_SAME_ROW := 270.0 # khoảng cách tối thiểu giữa hai gà cùng hàng (px)
const MIN_GAP_OTHER_ROW := 120.0 # tối thiểu theo chiều ngang giữa hai gà khác hàng khi sinh ra
const SPEEDS := [66.0, 90.0, 114.0] # chậm / trung bình / hơi nhanh (px/giây)
const SCARE_SPEED_MUL := 2.4 # gà hoảng sợ chạy nhanh gấp mấy lần
const SPAWN_COOLDOWN := 0.9 # giây tối thiểu giữa hai lần sinh gà
const FAINT_HOLD := 1.5 # giây gà nằm ngất trước khi mờ dần
const MIN_CORRECT_VISIBLE := 2.5 # gà đáp án đúng phải còn trên màn hình ít nhất ngần này giây
const SCORE_CORRECT := 100
const SCORE_PER_SEC := 5
# hàng gà: y = vị trí chân, s = tỉ lệ vẽ
# một hàng gà duy nhất (gà nhỏ hơn, dễ ngắm hơn); thêm phần tử để có thêm hàng
const ROWS := [{"y": 372.0, "s": 1.0}]
const SLING_POS := Vector2(480, 409) # góc trên của sprite ná (căn giữa theo x)
const POCKET := Vector2(480, 446) # chỗ đặt đá lúc nghỉ
const STONE_SPEED := 1150.0
const STONE_RANGE := 800.0
const STONE_R := 15.0
const FIRE_COOLDOWN := 0.3
# ------------------------------------------
const COLORS := ["w", "b", "y"]
const FEET := Vector2(112.0, 160.0) # chân gà trong khung 225x181
const SLING_W := 144.0
const BG_NAMES := ["village", "dojo", "snow"]

var state: int = S.MENU
var mode: String = "review"
var sel_levels: Array = [1]
var levels: Array = []
var all_words: Array = [] # có trường level (khi chạy riêng)
var ck: Dictionary = {}
var boards: Dictionary = {}
var bgs: Dictionary = {}
var bg_name: String = "village"

var chickens: Array = []
var stones: Array = []
var fxs: Array = []
var popups: Array = []
var deck: Array = []
var cur: Dictionary = {}
var ans: String = ""
var q_index: int = 0
var timer: float = QUESTION_TIME
var q_wrong: bool = false
var score: int = 0
var streak: int = 0
var hearts: int = 3
var n_correct: int = 0
var n_wrong_hits: int = 0
var correct_list: Array = []
var wrong_list: Array = []
var spawn_cd: float = 0.0
var aiming: bool = false
var aim_pos: Vector2 = Vector2.ZERO
var kb_angle: float = -PI / 2.0
var kb_active: bool = false
var fire_cd: float = 0.0
var sling_snap: float = 0.0
var flash: float = 0.0
var shake: float = 0.0
var sound_on: bool = true
var finish_reason: String = ""
var fit_cache: Dictionary = {}
var play_time: float = 0.0


func game_name() -> String:
	return "chicken"


func on_ready_game() -> void:
	for kind in ["run", "scared", "faint"]:
		var n := 7 if kind == "run" else 8
		for c in COLORS:
			for f in n:
				var key := "%s_%s_%d" % [kind, c, f]
				ck[key] = load("res://assets/sprites/ck_%s.png" % key)
	for n in ["stone_fly", "stone_spark", "stone_dust", "sling_0", "sling_1", "sling_2", "sling_3"]:
		tex[n] = load("res://assets/sprites/%s.png" % n)
	for n in BG_NAMES:
		bgs[n] = load("res://assets/bg/bg_%s.jpg" % n)
	boards = JSON.parse_string(FileAccess.get_file_as_string("res://data/boards.json"))
	var data = JSON.parse_string(FileAccess.get_file_as_string("res://data/vocabulary.json"))
	for e in data:
		var d: Dictionary = {"word": str(e["word"]), "pinyin": str(e["pinyin"]), "meaning": str(e["meaning"]), "level": int(e.get("level", 1))}
		all_words.append(d)
		if not levels.has(d["level"]):
			levels.append(d["level"])
	levels.sort()
	if levels.size() > 0 and not levels.has(1):
		sel_levels = [levels[0]]
	bg_name = BG_NAMES[randi() % BG_NAMES.size()]


func on_words_changed() -> void:
	if competitive:
		mode = "compete"


func _pool() -> Array:
	if ext_words:
		return words
	var out: Array = []
	for w in all_words:
		if sel_levels.has(int(w["level"])):
			out.append(w)
	if out.size() < 4:
		return all_words
	return out


# ---------------------------------------------------------------- vòng chơi
func start_game() -> void:
	run_id += 1
	score_reported = false
	state = S.PLAY
	score = 0
	streak = 0
	n_correct = 0
	n_wrong_hits = 0
	q_index = 0
	correct_list = []
	wrong_list = []
	chickens = []
	stones = []
	fxs = []
	popups = []
	deck = []
	hearts = int(MODES[mode]["hearts"])
	bg_name = BG_NAMES[randi() % BG_NAMES.size()] # mỗi lượt chọn ngẫu nhiên 1 nền, giữ nguyên cả lượt
	aiming = false
	kb_active = false
	flash = 0.0
	play_time = 0.0
	spawn_cd = 0.0
	_next_question(true)
	_populate_start()
	post({"type": "game-progress", "run": run_id, "score": 0})


func _draw_word() -> Dictionary:
	if deck.is_empty():
		deck = _pool().duplicate()
		deck.shuffle()
		if cur.size() > 0 and deck.size() > 1 and deck[deck.size() - 1]["word"] == cur["word"]:
			deck.reverse()
	return deck.pop_back()


func _next_question(first: bool = false) -> void:
	var total: int = int(MODES[mode]["questions"])
	if not first and total > 0 and q_index >= total:
		_finish("Hoàn thành %d câu!" % total)
		return
	cur = _draw_word()
	ans = short_meaning(String(cur["meaning"]), 22)
	q_index += 1
	timer = QUESTION_TIME
	q_wrong = false
	spawn_cd = 0.0 # câu mới: kiểm tra ngay xem đã có gà đáp án đúng chưa
	if sound_on:
		speak(String(cur["word"]))


func _finish(reason: String) -> void:
	finish_reason = reason
	state = S.RESULT
	aiming = false
	if score > best_score:
		best_score = score
		save_best()
	report_score(score, {"correct": n_correct, "wrong": wrong_list.size()})
	post({"type": "game-progress", "run": run_id, "score": score})


func _record(ok: bool) -> void:
	var e := {"word": cur["word"], "meaning": short_meaning(String(cur["meaning"]), 40)}
	if ok:
		correct_list.append(e)
	else:
		wrong_list.append(e)
	post({"type": "game-word", "word": String(cur["word"]), "ok": ok})


func _timeout() -> void:
	_record(false)
	streak = 0
	flash = 1.0
	shake = 0.6
	_popup("Hết giờ!", Vector2(480, 120), Color("fca5a5"), 30)
	_beep_wrong()
	if hearts > 0 or int(MODES[mode]["hearts"]) > 0:
		hearts -= 1
		if hearts <= 0:
			_finish("Hết tim!")
			return
	_next_question()


# ---------------------------------------------------------------- gà
func _alive() -> Array:
	return chickens.filter(func(c): return c["state"] == "running")


func _texts_on_screen() -> Array:
	var t: Array = []
	for c in chickens:
		if c["state"] != "gone":
			t.append(c["text"])
	return t


func _peek_next_text() -> String:
	if deck.is_empty():
		return ""
	return short_meaning(String(deck[deck.size() - 1]["meaning"]), 22)


func _pick_text(want_correct: bool) -> String:
	if want_correct:
		return ans
	# đôi khi mang đáp án của câu kế tiếp, để sang câu mới đã có sẵn gà đúng trên sân
	var nxt := _peek_next_text()
	if nxt != "" and nxt != ans and randf() < 0.35 and not _texts_on_screen().has(nxt):
		return nxt
	var pool := _pool()
	var onscreen := _texts_on_screen()
	for i in 40:
		var w: Dictionary = pool[randi() % pool.size()]
		var t := short_meaning(String(w["meaning"]), 22)
		if t != ans and not onscreen.has(t):
			return t
	for i in 40:
		var w2: Dictionary = pool[randi() % pool.size()]
		var t2 := short_meaning(String(w2["meaning"]), 22)
		if t2 != ans:
			return t2
	return "?"


func _pick_speed() -> float:
	var late := q_index > LATE_AFTER
	var r := randf()
	if late:
		return SPEEDS[0] if r < 0.25 else (SPEEDS[1] if r < 0.65 else SPEEDS[2])
	return SPEEDS[0] if r < 0.4 else (SPEEDS[1] if r < 0.8 else SPEEDS[2])


func _row_dir(row: int) -> int:
	for c in chickens:
		if c["row"] == row and c["state"] == "running":
			return int(c["dir"])
	return 0


func _make_chicken(row: int, dir: int, x: float, text: String) -> Dictionary:
	var sp := _pick_speed()
	return {"row": row, "dir": dir, "x": x, "speed": sp, "cur_speed": sp, "color": randi() % 3, "text": text, "state": "running", "t": randf() * 3.0, "alpha": 1.0}


# gà ban đầu rải sẵn trên sân, đủ khoảng cách; luôn có ít nhất một gà đáp án đúng
func _populate_start() -> void:
	var dir := 1 if randf() < 0.5 else -1
	var xs: Array = [200.0, 500.0, 800.0]
	var correct_slot := randi() % xs.size()
	var k := 0
	for x in xs:
		var xx: float = x + randf_range(-30.0, 30.0)
		chickens.append(_make_chicken(0, dir, xx, _pick_text(k == correct_slot)))
		k += 1


func _has_good_correct() -> bool:
	for c in chickens:
		if c["state"] != "running" or c["text"] != ans:
			continue
		var d: int = int(c["dir"])
		var left_px: float = (float(W) + 150.0 - float(c["x"])) if d > 0 else (float(c["x"]) + 150.0)
		if left_px / maxf(float(c["speed"]), 1.0) >= MIN_CORRECT_VISIBLE:
			return true
	return false


func _try_spawn(want_correct: bool) -> bool:
	var options := _spawn_options(MIN_GAP_SAME_ROW)
	if options.is_empty() and want_correct:
		options = _spawn_options(MIN_GAP_SAME_ROW * 0.72) # cần gấp đáp án đúng: nới khoảng cách (vẫn không chồng)
	if options.is_empty():
		return false
	var o: Array = options[randi() % options.size()]
	var text := _pick_text(want_correct or (randf() < 0.3 and _count_text(ans) < 2))
	chickens.append(_make_chicken(int(o[0]), int(o[1]), float(o[2]), text))
	return true


func _spawn_options(min_gap: float) -> Array:
	var options: Array = []
	for r in ROWS.size():
		var rd := _row_dir(r)
		var dirs: Array = [rd] if rd != 0 else [1, -1]
		for d in dirs:
			var sx: float = -175.0 if d > 0 else W + 175.0
			var ok := true
			for c in chickens:
				if c["state"] == "gone":
					continue
				var gap: float = absf(float(c["x"]) - sx)
				if c["row"] == r and gap < min_gap:
					ok = false
					break
				if c["row"] != r and gap < MIN_GAP_OTHER_ROW:
					ok = false
					break
			if ok:
				options.append([r, d, sx])
	return options


func _count_text(t: String) -> int:
	var n := 0
	for c in chickens:
		if c["state"] == "running" and c["text"] == t:
			n += 1
	return n


func _manage_spawns(delta: float) -> void:
	spawn_cd -= delta
	if spawn_cd > 0.0:
		return
	var need_correct := not _has_good_correct()
	var target := TARGET_CHICKENS_LATE if q_index > LATE_AFTER else TARGET_CHICKENS
	if need_correct or _alive().size() < target:
		if _try_spawn(need_correct):
			spawn_cd = SPAWN_COOLDOWN if not need_correct else 0.35
		else:
			spawn_cd = 0.25


func _update_chickens(delta: float) -> void:
	for c in chickens:
		c["t"] = float(c["t"]) + delta
		var st: String = c["state"]
		if st == "running":
			var sp: float = float(c["speed"])
			var lead = _leader(c)
			if lead != null and absf(float(lead["x"]) - float(c["x"])) < MIN_GAP_SAME_ROW * 0.92 and float(lead["cur_speed"]) < sp:
				sp = float(lead["cur_speed"])
			c["cur_speed"] = move_toward(float(c["cur_speed"]), sp, 90.0 * delta)
			c["x"] = float(c["x"]) + float(c["dir"]) * float(c["cur_speed"]) * delta
			if (c["dir"] > 0 and c["x"] > W + 190.0) or (c["dir"] < 0 and c["x"] < -190.0):
				c["state"] = "gone"
		elif st == "scared":
			c["cur_speed"] = move_toward(float(c["cur_speed"]), float(c["speed"]) * SCARE_SPEED_MUL, 170.0 * delta)
			c["x"] = float(c["x"]) + float(c["dir"]) * float(c["cur_speed"]) * delta
			if (c["dir"] > 0 and c["x"] > W + 190.0) or (c["dir"] < 0 and c["x"] < -190.0):
				c["state"] = "gone"
		elif st == "faint":
			if float(c["t"]) > FAINT_HOLD + 0.8:
				c["state"] = "gone"
	chickens = chickens.filter(func(c): return c["state"] != "gone")


# gà đang chạy gần nhất phía trước (cùng hàng, cùng hướng)
func _leader(c: Dictionary):
	var best = null
	var bd := 1e9
	for o in chickens:
		if o == c or o["state"] != "running" or o["row"] != c["row"] or o["dir"] != c["dir"]:
			continue
		var d: float = (float(o["x"]) - float(c["x"])) * float(c["dir"])
		if d > 0.0 and d < bd:
			bd = d
			best = o
	return best


func _hitbox(c: Dictionary) -> Rect2:
	var s: float = float(ROWS[int(c["row"])]["s"])
	var fy: float = float(ROWS[int(c["row"])]["y"])
	return Rect2(float(c["x"]) - 80.0 * s, fy - 150.0 * s, 160.0 * s, 150.0 * s)


# ---------------------------------------------------------------- ná và đá
func _aim_dir() -> Vector2:
	if aiming:
		var v := Vector2(480, 470) - aim_pos
		if v.length() > 1.0:
			var a := clampf(v.angle(), -PI + 0.12, -0.12) if v.y < 0.0 else (-0.12 if v.x > 0.0 else -PI + 0.12)
			return Vector2.from_angle(a)
	return Vector2.from_angle(kb_angle)


func _pull_len() -> float:
	return (Vector2(480, 470) - aim_pos).length() if aiming else 0.0


func _fire(dir: Vector2) -> void:
	if fire_cd > 0.0:
		return
	fire_cd = FIRE_COOLDOWN
	sling_snap = 0.16
	stones.append({"pos": POCKET + dir * 28.0, "dir": dir, "dist": 0.0, "hit": false})
	if sound_on:
		beep(260.0, 0.08, "triangle", 0.09)


func _update_stones(delta: float) -> void:
	for s in stones:
		var step: float = STONE_SPEED * delta
		s["pos"] = s["pos"] + s["dir"] * step
		s["dist"] = float(s["dist"]) + step
		# kiểm tra va chạm theo đoạn nhỏ để không xuyên qua gà
		for c in chickens:
			if c["state"] != "running":
				continue
			var hb := _hitbox(c).grow(STONE_R * 0.7)
			if hb.has_point(s["pos"]):
				s["hit"] = true
				_on_hit(c, s)
				break
		if not s["hit"] and (float(s["dist"]) > STONE_RANGE or s["pos"].x < -40.0 or s["pos"].x > W + 40.0 or s["pos"].y < -40.0):
			s["hit"] = true
			if s["pos"].x > 0.0 and s["pos"].x < W and s["pos"].y > 0.0:
				fxs.append({"kind": "stone_dust", "pos": s["pos"], "t": 0.0, "life": 0.35, "sc": 0.5})
	stones = stones.filter(func(s): return not s["hit"])


func _on_hit(c: Dictionary, s: Dictionary) -> void:
	fxs.append({"kind": "stone_spark", "pos": s["pos"], "t": 0.0, "life": 0.4, "sc": 0.55})
	var fy: float = float(ROWS[int(c["row"])]["y"])
	var head := Vector2(float(c["x"]), fy - 170.0 * float(ROWS[int(c["row"])]["s"]))
	if c["text"] == ans:
		# đúng: gà choáng/ngất rồi mới biến mất
		c["state"] = "faint"
		c["t"] = 0.0
		c["cur_speed"] = 0.0
		var bonus := int(ceil(timer)) * SCORE_PER_SEC
		streak += 1
		var gain := SCORE_CORRECT + bonus + mini(streak - 1, 5) * 10
		score += gain
		if q_wrong:
			_record(false)
		else:
			n_correct += 1
			_record(true)
		_popup("+%d" % gain, head, Color("fde047"), 30)
		_beep_ok()
		post({"type": "game-progress", "run": run_id, "score": score})
		_next_question()
	else:
		# sai: ghi nhận sai, gà hoảng sợ chạy khỏi màn hình, không mất tim
		c["state"] = "scared"
		c["t"] = 0.0
		n_wrong_hits += 1
		q_wrong = true
		streak = 0
		_popup("Sai rồi!", head, Color("fca5a5"), 26)
		_beep_wrong()


# ---------------------------------------------------------------- cập nhật
func update_game(delta: float) -> void:
	flash = maxf(0.0, flash - delta * 2.0)
	shake = maxf(0.0, shake - delta * 2.5)
	for f in fxs:
		f["t"] = float(f["t"]) + delta
	fxs = fxs.filter(func(f): return float(f["t"]) < float(f["life"]))
	for p in popups:
		p["t"] = float(p["t"]) + delta
	popups = popups.filter(func(p): return float(p["t"]) < 1.1)
	if state != S.PLAY:
		return
	play_time += delta
	fire_cd = maxf(0.0, fire_cd - delta)
	sling_snap = maxf(0.0, sling_snap - delta)
	# ngắm bằng bàn phím
	if Input.is_key_pressed(KEY_LEFT) or Input.is_key_pressed(KEY_A):
		kb_angle = clampf(kb_angle - 1.6 * delta, -PI + 0.12, -0.12)
		kb_active = true
	if Input.is_key_pressed(KEY_RIGHT) or Input.is_key_pressed(KEY_D):
		kb_angle = clampf(kb_angle + 1.6 * delta, -PI + 0.12, -0.12)
		kb_active = true
	_update_chickens(delta)
	_update_stones(delta)
	timer -= delta
	if timer <= 0.0:
		_timeout()
		if state != S.PLAY:
			return
	_manage_spawns(delta)


func on_key(k: int) -> void:
	if state == S.PLAY:
		if k == KEY_SPACE or k == KEY_ENTER:
			_fire(Vector2.from_angle(kb_angle))
		elif k == KEY_P or k == KEY_ESCAPE:
			state = S.PAUSE
			aiming = false
	elif state == S.PAUSE:
		if k == KEY_P or k == KEY_ESCAPE or k == KEY_ENTER or k == KEY_SPACE:
			state = S.PLAY
	elif state == S.MENU:
		if k == KEY_ENTER or k == KEY_SPACE:
			start_game()
	elif state == S.RESULT:
		if k == KEY_ENTER or k == KEY_SPACE:
			start_game()
		elif k == KEY_ESCAPE:
			state = S.MENU


func on_press(pos: Vector2) -> void:
	if state == S.PLAY and pos.distance_to(Vector2(480, 470)) < 190.0:
		aiming = true
		aim_pos = pos
		kb_active = false


func on_drag(pos: Vector2) -> void:
	if aiming:
		aim_pos = pos


func on_release(pos: Vector2) -> void:
	if aiming and state == S.PLAY:
		aim_pos = pos
		if _pull_len() > 22.0:
			_fire(_aim_dir())
	aiming = false


func on_button(id: String) -> void:
	if id.begins_with("lvl"):
		var lv := int(id.substr(3))
		if sel_levels.has(lv):
			if sel_levels.size() > 1:
				sel_levels.erase(lv)
		else:
			sel_levels.append(lv)
	elif id == "m_review":
		mode = "review"
	elif id == "m_compete":
		mode = "compete"
	elif id == "start" or id == "again":
		start_game()
	elif id == "menu":
		report_score(score, {"correct": n_correct, "wrong": wrong_list.size()})
		state = S.MENU
	elif id == "exit":
		report_score(score, {"correct": n_correct, "wrong": wrong_list.size()})
		if embedded:
			post({"type": "game-exit"})
		else:
			state = S.MENU
	elif id == "pause":
		state = S.PAUSE
		aiming = false
	elif id == "resume":
		state = S.PLAY
	elif id == "sound":
		sound_on = not sound_on


# ---------------------------------------------------------------- âm thanh / hiệu ứng
func _beep_ok() -> void:
	if not sound_on:
		return
	beep(523.0, 0.1, "sine", 0.08)
	await get_tree().create_timer(0.09).timeout
	beep(659.0, 0.1, "sine", 0.08)
	await get_tree().create_timer(0.09).timeout
	beep(784.0, 0.16, "sine", 0.08)


func _beep_wrong() -> void:
	if not sound_on:
		return
	beep(150.0, 0.22, "sawtooth", 0.07)


func _popup(text: String, pos: Vector2, col: Color, size: int = 28) -> void:
	popups.append({"text": text, "pos": pos, "t": 0.0, "col": col, "size": size})


# ---------------------------------------------------------------- vẽ
func draw_game() -> void:
	var off := Vector2.ZERO
	if shake > 0.0:
		off = Vector2(randf_range(-1.0, 1.0), randf_range(-1.0, 1.0)) * shake * 5.0
	draw_set_transform(off, 0.0, Vector2.ONE)
	draw_texture_rect(bgs[bg_name], Rect2(0, 0, W, H), false)
	if state == S.MENU:
		_draw_menu()
		return
	_draw_field()
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_hud()
	if flash > 0.0:
		draw_rect(Rect2(0, 0, W, H), Color(1, 0.2, 0.2, flash * 0.28))
	if state == S.PAUSE:
		_draw_pause()
	elif state == S.RESULT:
		_draw_result()


func _draw_field() -> void:
	# gà xếp theo hàng: gà nằm/hoảng ở dưới, gà đang chạy phía trên
	var order: Array = chickens.duplicate()
	order.sort_custom(func(a, b):
		var ya: float = float(ROWS[int(a["row"])]["y"]) + (0.5 if a["state"] == "running" else 0.0)
		var yb: float = float(ROWS[int(b["row"])]["y"]) + (0.5 if b["state"] == "running" else 0.0)
		return ya < yb)
	for c in order:
		_draw_chicken(c)
	for f in fxs:
		var a: float = 1.0 - float(f["t"]) / float(f["life"])
		var t: Texture2D = tex[f["kind"]]
		var sz: Vector2 = t.get_size() * float(f["sc"])
		draw_texture_rect(t, Rect2(f["pos"] - sz / 2.0, sz), false, Color(1, 1, 1, a))
	for s in stones:
		var t2: Texture2D = tex["stone_fly"]
		var sz2: Vector2 = t2.get_size() * 0.5
		draw_set_transform(s["pos"], (s["dir"] as Vector2).angle(), Vector2.ONE)
		# thân đá nằm ở phần bên phải của sprite (đuôi gió bên trái)
		draw_texture_rect(t2, Rect2(Vector2(-sz2.x * 0.7, -sz2.y / 2.0), sz2), false)
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_sling()
	for p in popups:
		var k: float = float(p["t"]) / 1.1
		var col: Color = p["col"]
		col.a = 1.0 - k * k
		var pp: Vector2 = p["pos"] + Vector2(0, -50.0 * k)
		_outlined(String(p["text"]), pp, int(p["size"]), col)


func _outlined(s: String, c: Vector2, size: int, col: Color) -> void:
	for o in [Vector2(-2, 0), Vector2(2, 0), Vector2(0, -2), Vector2(0, 2)]:
		draw_string(font, c - Vector2(300, 0) + o, s, HORIZONTAL_ALIGNMENT_CENTER, 600.0, size, Color(0.1, 0.05, 0.02, col.a))
	draw_string(font, c - Vector2(300, 0), s, HORIZONTAL_ALIGNMENT_CENTER, 600.0, size, col)


func _anim_frame(c: Dictionary) -> Array:
	var t: float = float(c["t"])
	match String(c["state"]):
		"running":
			var fps := 6.0 + float(c["cur_speed"]) / 22.0
			return ["run", int(t * fps) % 7]
		"scared":
			if t < 0.14:
				return ["scared", 1]
			if t < 0.28:
				return ["scared", 2]
			if t < 0.5:
				return ["scared", 3]
			return ["scared", 4 + int(t * 14.0) % 3]
		_:
			# faint: khung 2 (trúng) -> 7 (nằm ngất)
			var f := 2 + int(t / 0.13)
			return ["faint", mini(f, 7)]


func _draw_chicken(c: Dictionary) -> void:
	var row: Dictionary = ROWS[int(c["row"])]
	var s: float = float(row["s"])
	var fy: float = float(row["y"])
	var fl := int(c["dir"]) < 0
	var af := _anim_frame(c)
	var key := "%s_%s_%d" % [af[0], COLORS[int(c["color"])], int(af[1])]
	var t: Texture2D = ck[key]
	var alpha := 1.0
	if c["state"] == "faint":
		var ft: float = float(c["t"]) - FAINT_HOLD
		if ft > 0.0:
			alpha = clampf(1.0 - ft / 0.8, 0.0, 1.0)
	var mod := Color(1, 1, 1, alpha)
	draw_set_transform(Vector2(float(c["x"]), fy), 0.0, Vector2(-s if fl else s, s))
	draw_texture(t, -FEET, mod)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	# chữ trên bảng đáp án (bảng để trống trong sprite, nội dung tạo động)
	var b: Array = boards.get(key, [0, 0, 0, 0, 0, 0])
	if float(b[3]) >= 52.0:
		var lx: float = float(b[0]) - FEET.x
		var ly: float = float(b[1]) - FEET.y
		var ang: float = float(b[2])
		if fl:
			lx = -lx
			ang = -ang
		var centre := Vector2(float(c["x"]) + lx * s, fy + ly * s)
		var bw: float = maxf(float(b[3]) * 1.12, 74.0) * s
		var bh: float = maxf(float(b[4]), 38.0) * 1.15 * s
		_board_text(centre, ang, bw, bh, String(c["text"]), alpha)


func _board_text(centre: Vector2, ang: float, w: float, h: float, text: String, alpha: float) -> void:
	var ck_key := "%s|%d" % [text, int(w)]
	var size: int = 9
	if fit_cache.has(ck_key):
		size = int(fit_cache[ck_key])
	else:
		for sz in range(21, 8, -1):
			var lh: float = font.get_height(sz)
			var dims: Vector2 = font.get_multiline_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, w, sz, 4)
			var widest := 0.0
			for word in text.split(" "):
				widest = maxf(widest, font.get_string_size(word, HORIZONTAL_ALIGNMENT_LEFT, -1, sz).x)
			if dims.y <= lh * 2.05 and dims.y <= h + 8.0 and widest <= w:
				size = sz
				break
		fit_cache[ck_key] = size
	var dims2: Vector2 = font.get_multiline_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, w, size, 3)
	draw_set_transform(centre, ang, Vector2.ONE)
	var y := -dims2.y / 2.0 + font.get_ascent(size)
	draw_multiline_string(font, Vector2(-w / 2.0, y), text, HORIZONTAL_ALIGNMENT_CENTER, w, size, 3, Color(0.27, 0.13, 0.04, alpha))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _draw_sling() -> void:
	var fr := 0
	var pull := 0.0
	var pdir := Vector2(0, 1)
	if sling_snap > 0.0:
		fr = 3
	elif aiming or kb_active:
		pull = minf(_pull_len(), 90.0) if aiming else 40.0
		pdir = -_aim_dir()
		fr = 1 if pull < 36.0 else 2
	var t: Texture2D = tex["sling_%d" % fr]
	draw_texture(t, SLING_POS + Vector2(-t.get_width() / 2.0, 0.0))
	# viên đá đặt trong dây ná
	var stone_tex: Texture2D = tex["stone_fly"]
	var pk: Vector2 = POCKET + pdir * (pull * 0.42) + Vector2(0, 8)
	if sling_snap <= 0.0 and (fire_cd <= 0.0 or aiming):
		var sz := Vector2(34, 30)
		var st: Texture2D = stone_tex
		# phần thân đá (bỏ đuôi gió) trong sprite bay: cắt nửa phải
		var src := Rect2(st.get_width() * 0.28, 0, st.get_width() * 0.72, st.get_height())
		draw_texture_rect_region(st, Rect2(pk - sz / 2.0, sz), src)
	# đường ngắm bằng chấm tròn
	if aiming or kb_active:
		var d := _aim_dir()
		for i in range(1, 11):
			var a := 1.0 - float(i) / 11.0
			var dp := POCKET + d * (36.0 + i * 24.0)
			draw_circle(dp, 5.8 - i * 0.18, Color(0.1, 0.05, 0.02, a * 0.7))
			draw_circle(dp, 4.2 - i * 0.18, Color(1, 1, 1, a * 0.95))


func _draw_hud() -> void:
	# tim và điểm (góc trên trái)
	var max_h: int = int(MODES[mode]["hearts"])
	box(Rect2(14, 12, 270, 46), Color(0.06, 0.09, 0.16, 0.6), 14)
	if max_h > 0:
		for i in max_h:
			heart(Vector2(40 + i * 36, 36), 28, Color("ef4444") if i < hearts else Color(1, 1, 1, 0.22))
	else:
		txt("Ôn tập", Vector2(30, 43), 22, Color("93c5fd"))
	var qtxt := ("%d/%d" % [q_index, int(MODES[mode]["questions"])]) if int(MODES[mode]["questions"]) > 0 else ("Câu %d" % q_index)
	txt(qtxt, Vector2(150, 43), 20, Color("e2e8f0"))
	box(Rect2(14, 64, 150, 36), Color(0.06, 0.09, 0.16, 0.6), 12)
	txt("Điểm %d" % score, Vector2(28, 89), 20, Color("fde047"))
	# nút
	_icon_button("exit", Vector2(924, 36), 22)
	_icon_button("pause", Vector2(924, 92), 22)
	_icon_button("sound", Vector2(924, 148), 22)
	# bảng câu hỏi + vòng thời gian (góc dưới trái)
	var c := Vector2(82, 474)
	draw_circle(c, 62, Color(0.06, 0.09, 0.16, 0.5))
	draw_circle(c, 53, Color("fff7e6"))
	draw_arc(c, 57, 0, TAU, 48, Color(0.25, 0.2, 0.15, 0.35), 7.0)
	var frac := clampf(timer / QUESTION_TIME, 0.0, 1.0)
	var rc := Color("22c55e") if frac > 0.5 else (Color("f59e0b") if frac > 0.25 else Color("ef4444"))
	draw_arc(c, 57, -PI / 2.0, -PI / 2.0 + TAU * frac, 48, rc, 7.0)
	var word: String = String(cur.get("word", ""))
	var n := word.length()
	var fs := 44 if n <= 2 else (32 if n == 3 else (25 if n == 4 else 20))
	draw_string(font, Vector2(c.x - 60.0, c.y + fs * 0.3), word, HORIZONTAL_ALIGNMENT_CENTER, 120.0, fs, Color("1f2937"))
	draw_string(font, Vector2(c.x - 60.0, c.y + 43.0), "%d" % int(ceil(maxf(timer, 0.0))), HORIZONTAL_ALIGNMENT_CENTER, 120.0, 13, Color(rc.r * 0.7, rc.g * 0.7, rc.b * 0.7))


func _icon_button(id: String, c: Vector2, r: float) -> void:
	round_button(id, c, r, "", 16, 0, 0.55)
	var col := Color(1, 1, 1, 0.95)
	if id == "pause":
		draw_rect(Rect2(c + Vector2(-8, -9), Vector2(5, 18)), col)
		draw_rect(Rect2(c + Vector2(3, -9), Vector2(5, 18)), col)
	elif id == "exit":
		draw_line(c + Vector2(-8, -8), c + Vector2(8, 8), col, 4.0)
		draw_line(c + Vector2(-8, 8), c + Vector2(8, -8), col, 4.0)
	elif id == "sound":
		speaker_icon(c, 1.15)
		if not sound_on:
			draw_line(c + Vector2(-12, 12), c + Vector2(12, -12), Color("ef4444"), 4.0)


func _dim(a: float = 0.55) -> void:
	draw_rect(Rect2(0, 0, W, H), Color(0.04, 0.06, 0.12, a))


func _draw_menu() -> void:
	_dim(0.58)
	box(Rect2(190, 24, 580, 492), Color(0.06, 0.09, 0.16, 0.78), 22, Color(1, 1, 1, 0.14), 2)
	ctxt("打鸡", W / 2.0, 100, 56, Color("fde047"))
	ctxt("BẮN GÀ", W / 2.0, 138, 30, Color.WHITE)
	ctxt("Kéo dây ná để ngắm hướng, thả tay để bắn trúng chú gà mang đáp án đúng", W / 2.0, 168, 15, Color("cbd5e1"))
	if competitive:
		mode = "compete"
		ctxt("Chế độ thi đấu • %s" % MODES["compete"]["desc"], W / 2.0, 214, 18, Color("fde047"))
	else:
		for i in 2:
			var id: String = ["review", "compete"][i]
			var on: bool = mode == id
			var r := Rect2(236 + i * 250, 190, 238, 64)
			buttons.append({"id": "m_" + id, "rect": r})
			box(r, Color("2563eb") if on else Color("334155"), 14, Color(1, 1, 1, 0.3 if on else 0.1), 2)
			ctxt(String(MODES[id]["name"]), r.get_center().x, r.position.y + 28, 22, Color.WHITE)
			ctxt(String(MODES[id]["desc"]), r.get_center().x, r.position.y + 50, 13, Color("e2e8f0"))
	if not ext_words and levels.size() > 0:
		ctxt("Cấp độ từ vựng", W / 2.0, 288, 16, Color("cbd5e1"))
		var bw := 92.0
		var x0 := W / 2.0 - levels.size() * (bw + 10.0) / 2.0 + 5.0
		for i in levels.size():
			var lv: int = levels[i]
			var on2 := sel_levels.has(lv)
			button("lvl%d" % lv, Rect2(x0 + i * (bw + 10.0), 300, bw, 44), "HSK %d" % lv, Color("2563eb") if on2 else Color("334155"), 19)
	else:
		ctxt("%d từ vựng" % words.size(), W / 2.0, 322, 17, Color("cbd5e1"))
	button("start", Rect2(350, 372, 260, 62), "BẮT ĐẦU", Color("16a34a"), 28)
	ctxt("Kỷ lục: %d điểm" % best_score, W / 2.0, 462, 17, Color("fde047"))
	ctxt("Phím: ← → ngắm • Space bắn • P tạm dừng", W / 2.0, 492, 13, Color("94a3b8"))
	if embedded:
		button("exit", Rect2(206, 40, 74, 34), "Thoát", Color("475569"), 15)


func _draw_pause() -> void:
	_dim(0.6)
	box(Rect2(250, 110, 460, 320), Color(0.06, 0.09, 0.16, 0.9), 20, Color(1, 1, 1, 0.16), 2)
	ctxt("TẠM DỪNG", W / 2.0, 164, 34, Color("fde047"))
	var lines := ["Chạm vào dây ná rồi kéo để chọn hướng bắn.", "Thả tay để bắn viên đá (lực không đổi).", "Bắn trúng gà có bảng đáp án đúng để qua câu.", "Bắn trượt hay trúng gà sai không mất tim;", "hết 10 giây mà chưa đúng mới mất 1 tim."]
	for i in lines.size():
		ctxt(lines[i], W / 2.0, 204 + i * 26, 16, Color("e2e8f0"))
	button("resume", Rect2(310, 350, 160, 52), "Tiếp tục", Color("16a34a"), 22)
	button("menu", Rect2(490, 350, 160, 52), "Về menu", Color("475569"), 22)


func _draw_result() -> void:
	_dim(0.66)
	box(Rect2(80, 28, 800, 484), Color(0.06, 0.09, 0.16, 0.94), 22, Color(1, 1, 1, 0.16), 2)
	ctxt("KẾT QUẢ", W / 2.0, 76, 34, Color("fde047"))
	ctxt(finish_reason, W / 2.0, 104, 17, Color("cbd5e1"))
	var wrong_n := wrong_list.size()
	var stats := [["Điểm", str(score), Color("fde047")], ["Đúng", str(correct_list.size()), Color("4ade80")], ["Sai", str(wrong_n), Color("f87171")], ["Kỷ lục", str(best_score), Color("93c5fd")]]
	for i in stats.size():
		var x := 120.0 + i * 190.0
		box(Rect2(x, 118, 170, 62), Color(1, 1, 1, 0.07), 12)
		ctxt(String(stats[i][0]), x + 85, 142, 14, Color("94a3b8"))
		ctxt(String(stats[i][1]), x + 85, 170, 26, stats[i][2])
	_result_list("Từ đã trả lời đúng", correct_list, Rect2(110, 196, 360, 250), Color("4ade80"))
	_result_list("Từ trả lời sai / hết giờ", wrong_list, Rect2(490, 196, 360, 250), Color("f87171"))
	button("again", Rect2(250, 452, 220, 48), "Chơi lại", Color("16a34a"), 24)
	button("exit", Rect2(490, 452, 220, 48), "Thoát", Color("475569"), 24)


func _result_list(title: String, list: Array, r: Rect2, col: Color) -> void:
	box(r, Color(1, 1, 1, 0.05), 12)
	txt(title + " (%d)" % list.size(), Vector2(r.position.x + 14, r.position.y + 26), 17, col)
	var maxn := 8
	for i in mini(list.size(), maxn):
		var e: Dictionary = list[i]
		var y := r.position.y + 58 + i * 23
		txt(String(e["word"]), Vector2(r.position.x + 14, y), 17, Color.WHITE, HORIZONTAL_ALIGNMENT_LEFT, 110.0)
		txt(short_meaning(String(e["meaning"]), 24), Vector2(r.position.x + 130, y), 15, Color("cbd5e1"), HORIZONTAL_ALIGNMENT_LEFT, 215.0)
	if list.size() > maxn:
		txt("… và %d từ nữa" % (list.size() - maxn), Vector2(r.position.x + 14, r.position.y + 58 + maxn * 23), 14, Color("94a3b8"))
	elif list.is_empty():
		txt("—", Vector2(r.position.x + 14, r.position.y + 58), 17, Color("64748b"))
