extends Node2D
# Shared part of the two versus games. The web page holds the connection to the match server and
# forwards every message here (postMessage); what the player does goes back the same way.
# This file has the bridge, fonts, drawing helpers, score panels, countdown and result screens.

const ART := "res://assets/art/"
const KIDS := ["boy", "girl"] # seat 0 is the blue boy, seat 1 the pink girl
const SIDE := [Color("2f86e0"), Color("ec5c7f")]
const SIDE_DARK := [Color("1b57a6"), Color("a8284a")]
const INK := Color("33261d")
const MUTED := Color("6b5a48")
const PAPER := Color("fffaf0")
const EDGE := Color("e0c48c")
const GOOD := Color("1f8a4c")
const BAD := Color("c9303c")
const GOLD := Color("ffd04a")
const VEIL := Color(0.05, 0.1, 0.22, 0.6)
const CENTER := HORIZONTAL_ALIGNMENT_CENTER
const LEFT := HORIZONTAL_ALIGNMENT_LEFT
const RIGHT := HORIZONTAL_ALIGNMENT_RIGHT

var font: Font # Vietnamese and pinyin; Han characters fall back to Kaiti
var bold: Font
var han: Font # Kaiti, for the word being asked
var textures := {}

var embedded := false
var web_origin := ""
var js_callback = null

var view := Vector2(1280, 720)
var portrait := false
var touched := false
var pointer := Vector2(-100, -100)
var buttons: Array = []

var phase := "idle" # idle, ready, countdown, play, over
var me := 0
var players: Array = [{"name": "Người chơi 1"}, {"name": "Người chơi 2"}]
var count_until := 0.0
var last_tick := -1
var result: Dictionary = {}
var over_at := 0.0
var asked_rematch := false
var other_wants_rematch := false
var other_left := false
var lost_until := 0.0
var notice := ""
var notice_until := 0.0


func clock() -> float:
	return Time.get_ticks_msec() / 1000.0


func _ready() -> void:
	var noto: FontFile = load("res://assets/fonts/NotoSansSC-subset.otf")
	var kai: FontFile = load("res://assets/fonts/HTKai-subset.ttf")
	noto.fallbacks = [kai]
	font = noto
	var heavy: FontFile = load("res://assets/fonts/BeVietnamPro-Bold.ttf")
	heavy.fallbacks = [noto]
	bold = heavy
	han = kai
	on_start()
	_setup_web()


# ---------------------------------------------------------------- for the two games to fill in
func on_start() -> void:
	pass


func on_clear() -> void:
	pass


func on_message(_message: Dictionary) -> void:
	pass


func update_game(_delta: float) -> void:
	pass


func draw_scene() -> void:
	pass


func draw_score(_seat: int, _rect: Rect2) -> void:
	pass


func on_button(_id: String) -> void:
	pass


func on_key_name(_key: String) -> void:
	pass


func result_delay() -> float:
	return 1.5


func result_reason() -> String:
	return ""


func result_stats() -> String:
	return ""


func hint_line() -> String:
	return ""


# ---------------------------------------------------------------- the web page
func _setup_web() -> void:
	if not OS.has_feature("web"):
		return
	embedded = true
	web_origin = str(JavaScriptBridge.eval("window.location.origin"))
	js_callback = JavaScriptBridge.create_callback(_on_js)
	JavaScriptBridge.get_interface("window").addEventListener("message", js_callback)
	post({"type": "game-ready", "game": "versus"})


func post(data: Dictionary) -> void:
	if not embedded:
		return
	var text := JSON.stringify(data).replace("\\", "\\\\").replace("'", "\\'")
	JavaScriptBridge.eval("window.parent.postMessage(JSON.parse('%s'), window.location.origin)" % text)


## Something for the match server; the page passes it on.
func send(message: Dictionary) -> void:
	post({"type": "vs-send", "msg": message})


func _on_js(args: Array) -> void:
	var event = args[0]
	if str(event.origin) != web_origin:
		return
	var data = event.data
	if typeof(data) != TYPE_OBJECT:
		return
	var kind := str(data.type)
	if kind == "vs-msg":
		var message = JSON.parse_string(str(data.json))
		if message is Dictionary:
			receive(message)
	elif kind == "vs-key":
		on_key_name(str(data.key).to_lower())


func receive(message: Dictionary) -> void:
	match str(message.get("t", "")):
		"matched":
			me = int(message.get("you", 0))
			players = message.get("players", players)
			for player in players:
				player["name"] = readable(str(player.get("name", "")))
			_clear_match()
			phase = "ready"
		"countdown":
			_clear_match()
			phase = "countdown"
			count_until = clock() + float(message.get("ms", 3000)) / 1000.0
			last_tick = -1
		"peer":
			if bool(message.get("connected", true)):
				if lost_until > 0.0:
					say("Đối thủ đã quay lại")
				lost_until = 0.0
			else:
				lost_until = clock() + float(message.get("ms", 20000)) / 1000.0
		"end":
			if phase != "over":
				over_at = clock()
			result = message
			phase = "over"
			lost_until = 0.0
		"rematch":
			other_wants_rematch = true
		"left":
			other_left = true
			lost_until = 0.0
		"error":
			say(str(message.get("message", "")), 4.0)
		"waiting":
			pass
		_:
			if phase != "over":
				phase = "play"
			on_message(message)


func _clear_match() -> void:
	result = {}
	asked_rematch = false
	other_wants_rematch = false
	other_left = false
	lost_until = 0.0
	on_clear()


## Drops characters the two fonts cannot draw (emoji in a display name and the like).
func readable(text: String) -> String:
	var out := ""
	for i in text.length():
		var code := text.unicode_at(i)
		if code == 32 or (font as FontFile).has_char(code) or (han as FontFile).has_char(code):
			out += text[i]
	out = out.strip_edges()
	return out if out != "" else "Người chơi"


func say(text: String, seconds: float = 2.5) -> void:
	notice = text
	notice_until = clock() + seconds


func beep(freq: float, dur: float = 0.12, kind: String = "sine", vol: float = 0.07) -> void:
	if not embedded:
		return
	JavaScriptBridge.eval("(function(f,d,k,v){try{var c=window.__ac||(window.__ac=new (window.AudioContext||window.webkitAudioContext)());var o=c.createOscillator(),g=c.createGain();o.type=k;o.frequency.value=f;g.gain.value=v;o.connect(g);g.connect(c.destination);o.start();g.gain.exponentialRampToValueAtTime(0.0001,c.currentTime+d);o.stop(c.currentTime+d);}catch(e){}})(%f,%f,'%s',%f)" % [freq, dur, kind, vol])


func speak(text: String) -> void:
	if not embedded or text == "":
		return
	JavaScriptBridge.eval("(function(t){try{var u=new SpeechSynthesisUtterance(t);u.lang='zh-CN';u.rate=.85;speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}})(%s)" % JSON.stringify(text))


# ---------------------------------------------------------------- loop and input
func _process(delta: float) -> void:
	view = get_viewport_rect().size
	portrait = view.y > view.x * 1.05
	if phase == "countdown":
		var n := maxi(0, int(ceil(count_until - clock())))
		if n != last_tick:
			last_tick = n
			beep(520.0 if n > 0 else 880.0, 0.14)
	update_game(minf(delta, 0.05))
	queue_redraw()


func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		touched = true
	elif event is InputEventMouseMotion:
		pointer = event.position
	elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
		pointer = event.position
		# the last button drawn is on top
		for i in range(buttons.size() - 1, -1, -1):
			var area: Rect2 = buttons[i]["rect"]
			if area.has_point(event.position):
				_press(str(buttons[i]["id"]))
				return
	elif event is InputEventKey and event.pressed and not event.echo:
		on_key_name(OS.get_keycode_string(event.keycode).to_lower())


func _press(id: String) -> void:
	if id == "again":
		if not asked_rematch and not other_left:
			asked_rematch = true
			send({"t": "rematch"})
	elif id == "exit":
		post({"type": "vs-exit"})
	else:
		on_button(id)


func add_button(id: String, area: Rect2) -> void:
	buttons.append({"id": id, "rect": area})


func hovering(area: Rect2) -> bool:
	return not touched and area.has_point(pointer)


func _draw() -> void:
	buttons.clear()
	draw_scene()
	if phase == "ready" or phase == "countdown":
		_draw_versus()
	elif phase == "over" and clock() - over_at >= result_delay():
		_draw_result()
	_draw_notices()


# ---------------------------------------------------------------- drawing helpers
func texture(file: String) -> Texture2D:
	if not textures.has(file):
		textures[file] = load(ART + file)
	return textures[file]


func picture(file: String, area: Rect2, tint: Color = Color.WHITE) -> void:
	draw_texture_rect(texture(file), area, false, tint)


func panel(area: Rect2, fill: Color, radius: float = 18.0, edge: Color = Color(0, 0, 0, 0), edge_width: int = 0, shadow: float = 0.0) -> void:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.set_corner_radius_all(int(radius))
	style.corner_detail = 10
	if edge_width > 0:
		style.border_color = edge
		style.set_border_width_all(edge_width)
	if shadow > 0.0:
		style.shadow_color = Color(0.08, 0.1, 0.2, 0.28)
		style.shadow_size = int(shadow)
		style.shadow_offset = Vector2(0, shadow * 0.5)
	draw_style_box(style, area)


## One line, centred vertically in the box and made smaller until it fits.
func write(face: Font, text: String, box: Rect2, size: int, colour: Color, align: int = CENTER, outline: int = 0, outline_colour: Color = Color.WHITE) -> void:
	var px := size
	while px > 11 and face.get_string_size(text, LEFT, -1, px).x > box.size.x:
		px -= 2
	var at := Vector2(box.position.x, box.position.y + (box.size.y + face.get_ascent(px) - face.get_descent(px)) / 2.0)
	if outline > 0:
		draw_string_outline(face, at, text, align, box.size.x, px, outline, outline_colour)
	draw_string(face, at, text, align, box.size.x, px, colour)


## Up to two or three lines, centred in the box and made smaller until they fit.
func write_lines(face: Font, text: String, box: Rect2, size: int, colour: Color) -> void:
	var px := size
	var need := face.get_multiline_string_size(text, CENTER, box.size.x, px)
	while px > 14 and (need.y > box.size.y or need.y > face.get_height(px) * 2.4):
		px -= 2
		need = face.get_multiline_string_size(text, CENTER, box.size.x, px)
	var at := Vector2(box.position.x, box.position.y + (box.size.y - need.y) / 2.0 + face.get_ascent(px))
	draw_multiline_string(face, at, text, CENTER, box.size.x, px, 3, colour)


## A label in a coloured capsule, in the middle of `centre`.
func capsule(text: String, centre: Vector2, colour: Color, size: int = 24) -> void:
	var width := minf(view.x - 24.0, bold.get_string_size(text, LEFT, -1, size).x + 44.0)
	var area := Rect2(centre.x - width / 2.0, centre.y - size, width, size * 2.0)
	panel(area, Color(colour, 0.94), size, Color.WHITE, 3, 6.0)
	write(bold, text, area.grow_individual(-14, 0, -14, 0), size, Color.WHITE)


func heart(centre: Vector2, size: float, colour: Color) -> void:
	var points := PackedVector2Array()
	for i in 30:
		var a := TAU * float(i) / 30.0
		var x := 16.0 * pow(sin(a), 3.0)
		var y := -(13.0 * cos(a) - 5.0 * cos(2.0 * a) - 2.0 * cos(3.0 * a) - cos(4.0 * a))
		points.append(centre + Vector2(x, y) * (size / 34.0))
	draw_colored_polygon(points, colour)


func speaker_icon(centre: Vector2, s: float, colour: Color) -> void:
	draw_rect(Rect2(centre + Vector2(-10, -5) * s, Vector2(6, 10) * s), colour)
	draw_colored_polygon(PackedVector2Array([centre + Vector2(-4, -5) * s, centre + Vector2(4, -11) * s, centre + Vector2(4, 11) * s, centre + Vector2(-4, 5) * s]), colour)
	draw_arc(centre + Vector2(5, 0) * s, 6.0 * s, -0.9, 0.9, 10, colour, 2.4 * s, true)
	draw_arc(centre + Vector2(5, 0) * s, 11.0 * s, -0.9, 0.9, 12, colour, 2.4 * s, true)


func tick(centre: Vector2, s: float, colour: Color) -> void:
	draw_polyline(PackedVector2Array([centre + Vector2(-9, 0) * s, centre + Vector2(-2, 7) * s, centre + Vector2(10, -7) * s]), colour, 5.0 * s, true)


func cross(centre: Vector2, s: float, colour: Color) -> void:
	draw_line(centre + Vector2(-7, -7) * s, centre + Vector2(7, 7) * s, colour, 5.0 * s, true)
	draw_line(centre + Vector2(7, -7) * s, centre + Vector2(-7, 7) * s, colour, 5.0 * s, true)


# ---------------------------------------------------------------- score panels
func panel_rect(seat: int) -> Rect2:
	var width := minf(360.0, (view.x - 156.0) / 2.0)
	return Rect2(12.0 if seat == 0 else view.x - 12.0 - width, 12.0, width, 100.0)


func draw_panels() -> void:
	for seat in 2:
		var area := panel_rect(seat)
		panel(area, Color(PAPER, 0.96), 26.0, SIDE[seat], 4, 8.0)
		var face := Rect2(area.position + Vector2(8, 10), Vector2(74, 74))
		if seat == 1:
			face.position.x = area.end.x - 82.0
		picture(KIDS[seat] + "_avatar.png", face)
		var left := area.position.x + 90.0 if seat == 0 else area.position.x + 14.0
		var width := area.size.x - 104.0
		write(bold, str(players[seat].get("name", "")), Rect2(left, area.position.y + 8.0, width, 38.0), 26, SIDE_DARK[seat], LEFT if seat == 0 else RIGHT)
		draw_score(seat, Rect2(left, area.position.y + 50.0, width, 40.0))
		if seat == me:
			var tag := Rect2(face.position.x + 9.0, area.end.y - 18.0, 56.0, 28.0)
			panel(tag, SIDE_DARK[seat], 14.0, Color.WHITE, 2)
			write(bold, "BẠN", tag, 17, Color.WHITE)


# ---------------------------------------------------------------- before the match
func _draw_versus() -> void:
	draw_rect(Rect2(Vector2.ZERO, view), VEIL)
	var c := view / 2.0
	var size := 170.0 if portrait else 150.0
	for seat in 2:
		var at := c + Vector2((-1.0 if seat == 0 else 1.0) * size * 0.95, -120.0)
		picture(KIDS[seat] + "_avatar.png", Rect2(at - Vector2.ONE * size / 2.0, Vector2.ONE * size))
		write(bold, str(players[seat].get("name", "")), Rect2(at.x - 140.0, at.y + size / 2.0 + 6.0, 280.0, 44.0), 28, Color.WHITE, CENTER, 10, SIDE_DARK[seat])
	write(bold, "VS", Rect2(c.x - 60.0, c.y - 160.0, 120.0, 80.0), 54, GOLD, CENTER, 14, INK)
	if phase == "ready":
		write(bold, "Đang chờ đối thủ vào trận…", Rect2(20.0, c.y + 50.0, view.x - 40.0, 50.0), 30, Color.WHITE, CENTER, 10, INK)
		return
	var left := count_until - clock()
	var n := int(ceil(left))
	var pop := 1.0 + maxf(0.0, (left - floorf(left)) - 0.65)
	write(bold, str(n) if n > 0 else "Bắt đầu!", Rect2(20.0, c.y + 26.0, view.x - 40.0, 170.0), int(130.0 * pop) if n > 0 else 88, Color.WHITE, CENTER, 22, SIDE_DARK[me])
	write(font, hint_line(), Rect2(20.0, c.y + 206.0, view.x - 40.0, 40.0), 25, Color.WHITE, CENTER, 8, INK)


# ---------------------------------------------------------------- after the match
func _draw_result() -> void:
	draw_rect(Rect2(Vector2.ZERO, view), VEIL)
	var width := minf(620.0, view.x - 24.0)
	var height := minf(580.0, view.y - 24.0)
	var grow := minf(1.0, 0.9 + (clock() - over_at - result_delay()) * 0.8)
	var card := Rect2((view - Vector2(width, height) * grow) / 2.0, Vector2(width, height) * grow)
	panel(card, PAPER, 34.0, EDGE, 6, 18.0)
	var winner = result.get("winner")
	var lost: bool = winner != null and int(winner) != me
	var title := "HÒA NHAU"
	var colour := Color("8a5a00")
	if winner != null:
		title = "BẠN THUA" if lost else "BẠN THẮNG!"
		colour = SIDE_DARK[1] if lost else GOOD
	var inner := card.size.x - 48.0
	var x := card.position.x + 24.0
	write(bold, title, Rect2(x, card.position.y + 14.0, inner, 78.0), 60, colour)
	# the winner jumps, the loser is sad
	var kid_height := maxf(80.0, card.size.y - 350.0)
	var kid_width := kid_height * 266.0 / 376.0
	var hop := absf(sin(clock() * 5.0)) * 12.0 if winner != null and not lost else 0.0
	picture(KIDS[me] + ("_sad.png" if lost else "_cheer.png"), Rect2(card.position.x + (card.size.x - kid_width) / 2.0, card.position.y + 100.0 - hop, kid_width, kid_height))
	var y := card.position.y + 110.0 + kid_height
	write_lines(bold, result_reason(), Rect2(x, y, inner, 72.0), 27, INK)
	write(font, result_stats(), Rect2(x, y + 76.0, inner, 36.0), 24, MUTED)

	var again := Rect2(x, card.end.y - 100.0, inner * 0.64, 76.0)
	var leave := Rect2(again.end.x + 14.0, again.position.y, inner - again.size.x - 14.0, 76.0)
	var label := "Đấu lại"
	var ready_for_more := not other_left and not asked_rematch
	if other_left:
		label = "Đối thủ đã rời"
	elif asked_rematch:
		label = "Chờ đối thủ…"
	elif other_wants_rematch:
		label = "Đối thủ rủ đấu lại!"
	var main_colour := GOOD if ready_for_more else Color("9b8f80")
	if ready_for_more and hovering(again):
		main_colour = main_colour.lightened(0.12)
	panel(again, main_colour, 22.0, Color.WHITE, 3, 6.0)
	write(bold, label, again.grow_individual(-12, 0, -12, 0), 32, Color.WHITE)
	panel(leave, Color("e9dfc9") if hovering(leave) else Color("f3ead6"), 22.0, EDGE, 3, 4.0)
	write(bold, "Thoát", leave, 30, INK)
	if ready_for_more:
		add_button("again", again)
	add_button("exit", leave)


func _draw_notices() -> void:
	if lost_until > clock():
		capsule("Đối thủ mất kết nối · chờ %d giây" % int(ceil(lost_until - clock())), Vector2(view.x / 2.0, 150.0), BAD)
	if notice_until > clock():
		capsule(notice, Vector2(view.x / 2.0, 206.0), INK)
