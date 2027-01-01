extends "res://vs_base.gd"
# Leo Trường Thành: both players get the same word; each right meaning climbs one step of the wall.

const TOTAL := 20
const ANSWER_SECONDS := 10.0
const LETTERS := ["A", "B", "C", "D"]
const BADGES := [Color("2563c9"), Color("b8323f"), Color("8f5a00"), Color("1c7a45")]

var lanes := {} # where the steps are in each background
var steps := [0, 0]
var shown := [0.0, 0.0] # follows `steps` while the climber hops up
var question: Dictionary = {}
var answer: Dictionary = {} # the reveal message; empty while the question is open
var deadline := 0.0
var my_pick := -1
var picked := [false, false]
var pose := ["_back", "_back"]
var pose_until := [0.0, 0.0]
var camera := 0.0
var camera_ready := false


func on_start() -> void:
	for key in ["climb_wide", "climb_tall"]:
		lanes[key] = JSON.parse_string(FileAccess.get_file_as_string("res://data/%s.json" % key))


func on_clear() -> void:
	steps = [0, 0]
	shown = [0.0, 0.0]
	question = {}
	answer = {}
	my_pick = -1
	picked = [false, false]
	pose_until = [0.0, 0.0]
	camera_ready = false


func hint_line() -> String:
	return "Chọn đúng nghĩa để leo 1 bậc · mỗi câu 10 giây"


func on_message(message: Dictionary) -> void:
	match str(message.get("t", "")):
		"q":
			question = message
			answer = {}
			my_pick = -1
			picked = [false, false]
			deadline = clock() + float(message.get("ms", 10000)) / 1000.0
			speak(str(message.get("word", "")))
		"picked":
			picked[int(message.get("seat", 0))] = true
		"reveal":
			answer = message
			for seat in 2:
				steps[seat] = int(message["steps"][seat])
				pose[seat] = "_cheer" if bool(message["ok"][seat]) else "_sad"
				pose_until[seat] = clock() + 1.8
			var right: bool = bool(message["ok"][me])
			beep(880.0 if right else 190.0, 0.18)
			post({"type": "game-word", "word": message.get("word", ""), "ok": right})
		"steps":
			for seat in 2:
				steps[seat] = int(message["steps"][seat])
				shown[seat] = float(steps[seat])
			camera_ready = false


func on_button(id: String) -> void:
	if id == "say":
		speak(str(question.get("word", "")))
	elif id.begins_with("pick"):
		choose(int(id.substr(4)))


func on_key_name(key: String) -> void:
	var choice := ["1", "2", "3", "4"].find(key)
	if choice < 0:
		choice = ["a", "b", "c", "d"].find(key)
	if choice >= 0:
		choose(choice)


func choose(i: int) -> void:
	if phase != "play" or question.is_empty() or not answer.is_empty() or my_pick >= 0 or clock() > deadline:
		return
	if i >= (question.get("options", []) as Array).size():
		return
	my_pick = i
	send({"t": "answer", "n": int(question.get("n", 0)), "choice": i})
	beep(600.0, 0.07)


# ---------------------------------------------------------------- where everything is
func scenery() -> String:
	return "climb_tall" if portrait else "climb_wide"


func card_rect() -> Rect2:
	if portrait:
		var h := clampf(view.y * 0.45, 500.0, 680.0)
		return Rect2(10.0, view.y - h - 10.0, view.x - 20.0, h)
	var w := minf(view.x - 24.0, 1180.0)
	return Rect2((view.x - w) / 2.0, view.y - 250.0, w, 240.0)


## Big enough to fill the screen and to let the start line be lifted clear of the question card.
func picture_scale() -> float:
	var size := texture(scenery() + ".webp").get_size()
	var start: float = lanes[scenery()]["p1"][0][1]
	var lift := (view.y - card_rect().position.y + 8.0) / (size.y - start)
	return maxf(maxf(view.x / size.x, view.y / size.y), lift)


## [feet in picture units, size factor, height of the hop]
func spot(seat: int) -> Array:
	var lane: Array = lanes[scenery()]["p1" if seat == 0 else "p2"]
	var v: float = shown[seat]
	var a := clampi(int(floor(v)), 0, TOTAL)
	var b := mini(a + 1, TOTAL)
	var k := v - a
	var from := Vector2(lane[a][0], lane[a][1])
	var to := Vector2(lane[b][0], lane[b][1])
	var s := lerpf(float(lane[a][2]), float(lane[b][2]), k)
	return [from.lerp(to, k), s, sin(k * PI) * 60.0 * s]


func kid_width() -> float:
	return 150.0 if portrait else 132.0


func update_game(delta: float) -> void:
	for seat in 2:
		shown[seat] = move_toward(shown[seat], float(steps[seat]), delta * 2.4)
		if pose_until[seat] < clock():
			pose[seat] = "_back"
	# the camera keeps the lower climber just above the question card
	var size := texture(scenery() + ".webp").get_size()
	var k := picture_scale()
	var card_top := card_rect().position.y
	var mine := spot(me)
	var other := spot(1 - me)
	var low := maxf(mine[0].y, other[0].y)
	var target := card_top - 14.0 - low * k
	var my_head: float = mine[0].y - kid_width() * mine[1] * 376.0 / 266.0
	target = maxf(target, 160.0 - my_head * k)
	target = clampf(target, view.y - size.y * k, 0.0)
	camera = lerpf(camera, target, 1.0 - exp(-delta * 4.0)) if camera_ready else target
	camera_ready = true


# ---------------------------------------------------------------- drawing
func draw_scene() -> void:
	var size := texture(scenery() + ".webp").get_size()
	var k := picture_scale()
	var corner := Vector2((view.x - size.x * k) / 2.0, camera)
	picture(scenery() + ".webp", Rect2(corner, size * k))
	# the one higher up is farther away, so is drawn first
	for seat in ([0, 1] if shown[0] >= shown[1] else [1, 0]):
		draw_climber(seat, corner, k)
	draw_panels()
	if not question.is_empty() and phase != "over":
		draw_card()


func draw_climber(seat: int, corner: Vector2, k: float) -> void:
	var at := spot(seat)
	var s: float = at[1]
	var feet: Vector2 = corner + at[0] * k
	var w := kid_width() * s * k
	var h := w * 376.0 / 266.0
	var lift: float = at[2] * k
	picture(KIDS[seat] + str(pose[seat]) + ".png", Rect2(feet.x - w / 2.0, feet.y - h * 0.963 - lift, w, h))
	if seat == me and phase != "over":
		var top := feet.y - h - lift - 4.0
		var tag := Rect2(feet.x - 34.0, top - 30.0, 68.0, 28.0)
		panel(tag, SIDE_DARK[seat], 14.0, Color.WHITE, 2)
		write(bold, "BẠN", tag, 17, Color.WHITE)
		draw_colored_polygon(PackedVector2Array([Vector2(feet.x - 8, top - 3), Vector2(feet.x + 8, top - 3), Vector2(feet.x, top + 7)]), SIDE_DARK[seat])


func draw_score(seat: int, area: Rect2) -> void:
	var text := "%d/%d" % [int(round(shown[seat])), TOTAL]
	var width := bold.get_string_size(text, LEFT, -1, 30).x
	var block := 40.0 + width
	var x := area.position.x if seat == 0 else area.end.x - block
	_shoe(Vector2(x + 16.0, area.position.y + 20.0), SIDE[seat])
	write(bold, text, Rect2(x + 40.0, area.position.y, width + 4.0, area.size.y), 30, INK, LEFT)
	# a mark when this player has chosen but the answer is still hidden
	if picked[seat] and answer.is_empty():
		var at := Vector2(x + block + 24.0 if seat == 0 else x - 24.0, area.position.y + 20.0)
		draw_circle(at, 14.0, GOOD)
		tick(at, 0.9, Color.WHITE)


func _shoe(c: Vector2, colour: Color) -> void:
	var points := PackedVector2Array()
	for p in [Vector2(-15, -11), Vector2(-4, -12), Vector2(0, -4), Vector2(9, -1), Vector2(16, 3), Vector2(16, 9), Vector2(-15, 9)]:
		points.append(c + p)
	draw_colored_polygon(points, colour)
	draw_line(c + Vector2(-15, 12), c + Vector2(16, 12), INK, 4.0)
	draw_line(c + Vector2(-5, -7), c + Vector2(1, -8), Color.WHITE, 2.0)
	draw_line(c + Vector2(-2, -3), c + Vector2(4, -4), Color.WHITE, 2.0)


func draw_card() -> void:
	var card := card_rect()
	panel(card, Color(PAPER, 0.97), 30.0, EDGE, 6, 16.0)
	var open := answer.is_empty()
	var number := "Câu %d/%d" % [int(question.get("n", 0)) + 1, int(question.get("total", TOTAL))]
	var options: Array = question.get("options", [])
	var word := str(question.get("word", ""))
	var hint := "Nghĩa là gì?"
	var hint_colour := MUTED
	if not open:
		hint = str(answer.get("pinyin", ""))
		hint_colour = GOOD if bool(answer["ok"][me]) else BAD
	elif my_pick >= 0:
		hint = "Đã chọn, chờ đối thủ…"
	elif picked[1 - me]:
		hint = "Đối thủ chọn rồi!"
		hint_colour = BAD
	if portrait:
		var top := card.position.y
		_chip(number, Rect2(card.position.x + 18.0, top + 18.0, 150.0, 44.0))
		_speaker_button(Rect2(card.end.x - 84.0, top + 14.0, 66.0, 52.0))
		write(han, word, Rect2(card.position.x + 20.0, top + 52.0, card.size.x - 40.0, 146.0), 124, INK)
		write(font, hint, Rect2(card.position.x + 20.0, top + 200.0, card.size.x - 40.0, 44.0), 32, hint_colour)
		var list_top := top + 252.0
		var gap := 12.0
		var each := (card.end.y - 16.0 - list_top - gap * 3.0) / 4.0
		for i in options.size():
			draw_option(i, Rect2(card.position.x + 18.0, list_top + i * (each + gap), card.size.x - 36.0, each), str(options[i]))
	else:
		var left := Rect2(card.position.x + 18.0, card.position.y + 14.0, clampf(card.size.x * 0.3, 240.0, 340.0), card.size.y - 28.0)
		_chip(number, Rect2(left.position.x, left.position.y, 140.0, 40.0))
		_speaker_button(Rect2(left.end.x - 62.0, left.position.y - 2.0, 62.0, 44.0))
		write(han, word, Rect2(left.position.x, left.position.y + 40.0, left.size.x, 126.0), 100, INK)
		write(font, hint, Rect2(left.position.x, left.end.y - 42.0, left.size.x, 40.0), 28, hint_colour)
		var grid := Rect2(left.end.x + 20.0, card.position.y + 44.0, card.end.x - left.end.x - 38.0, card.size.y - 58.0)
		var gap := 14.0
		var cell := Vector2((grid.size.x - gap) / 2.0, (grid.size.y - gap) / 2.0)
		for i in options.size():
			var corner := grid.position + Vector2((i % 2) * (cell.x + gap), floorf(i / 2.0) * (cell.y + gap))
			draw_option(i, Rect2(corner, cell), str(options[i]))
	_draw_timer(Vector2(card.position.x + card.size.x / 2.0, card.position.y + 2.0), open)


func _chip(text: String, area: Rect2) -> void:
	panel(area, SIDE_DARK[me], area.size.y / 2.0)
	write(bold, text, area, 24, Color.WHITE)


func _speaker_button(area: Rect2) -> void:
	add_button("say", area)
	panel(area, Color("fdf0cf") if hovering(area) else Color("f6ecd4"), 16.0, EDGE, 3)
	speaker_icon(area.get_center(), 1.3, INK)


func draw_option(i: int, area: Rect2, text: String) -> void:
	var open := answer.is_empty()
	var fill := Color.WHITE
	var edge := EDGE
	var ink := INK
	if not open:
		if i == int(answer.get("answer", -1)):
			fill = Color("d6f2e0")
			edge = GOOD
		elif i == my_pick:
			fill = Color("fddde1")
			edge = BAD
		else:
			ink = Color("7d6d5a")
	elif i == my_pick:
		fill = Color("e0eeff")
		edge = SIDE[me]
	elif my_pick < 0 and hovering(area):
		fill = Color("fff2cf")
		edge = Color("f2a91c")
	panel(area, fill, 20.0, edge, 4, 5.0)
	var badge := Vector2(area.position.x + 38.0, area.get_center().y)
	draw_circle(badge, 23.0, BADGES[i % 4])
	write(bold, LETTERS[i % 4], Rect2(badge - Vector2(23, 23), Vector2(46, 46)), 25, Color.WHITE)
	var box := Rect2(area.position.x + 70.0, area.position.y + 4.0, area.size.x - 84.0, area.size.y - 8.0)
	if not open:
		box.size.x -= 72.0
		# who chose this one
		var picks: Array = answer.get("picks", [-1, -1])
		for seat in 2:
			if int(picks[seat]) == i:
				picture(KIDS[seat] + "_avatar.png", Rect2(area.end.x - 82.0 + seat * 37.0, area.get_center().y - 18.0, 36.0, 36.0))
	write_lines(font, text, box, 31, ink)
	if open and my_pick < 0:
		add_button("pick%d" % i, area)


func _draw_timer(at: Vector2, running: bool) -> void:
	draw_circle(at, 38.0, Color.WHITE)
	draw_arc(at, 38.0, 0.0, TAU, 48, EDGE, 5.0, true)
	if not running:
		if bool(answer["ok"][me]):
			tick(at, 2.0, GOOD)
		else:
			cross(at, 2.0, BAD)
		return
	var left := clampf(deadline - clock(), 0.0, ANSWER_SECONDS)
	var colour := GOOD if left > 3.0 else BAD
	draw_arc(at, 30.0, -PI / 2.0, -PI / 2.0 + TAU * left / ANSWER_SECONDS, 48, colour, 7.0, true)
	write(bold, str(int(ceil(left))), Rect2(at - Vector2(30, 30), Vector2(60, 60)), 30, colour)


# ---------------------------------------------------------------- result
func result_reason() -> String:
	var reached: Array = result.get("steps", [0, 0])
	var seconds: Array = result.get("seconds", [0, 0])
	var winner = result.get("winner")
	var won: bool = winner != null and int(winner) == me
	match str(result.get("reason", "")):
		"left":
			return "Đối thủ đã rời trận." if won else "Bạn đã rời trận."
		"steps":
			return "Bạn leo %d bậc, đối thủ %d bậc." % [int(reached[me]), int(reached[1 - me])]
		"speed":
			var w := int(winner)
			return "Cùng %d bậc — %s trả lời nhanh hơn: %.1f giây so với %.1f giây." % [int(reached[me]), "bạn" if won else "đối thủ", float(seconds[w]), float(seconds[1 - w])]
	return "Ngang tài: mỗi người %d bậc." % int(reached[me])


func result_stats() -> String:
	var right: Array = result.get("correct", [0, 0])
	return "Đúng: bạn %d câu · đối thủ %d câu" % [int(right[me]), int(right[1 - me])]
