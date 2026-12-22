extends RefCounted
# MazeGenerator: sinh mê cung dạng lưới ô vuông bằng DFS (backtracker) rồi khoét thêm một số tường để có nhiều đường đi.
# grid: PackedByteArray, 1 = tường, 0 = đường. Ô (x, y) -> chỉ số y * tw + x.
# Viền ngoài khép kín, chỉ có đúng một lối vào ở hàng dưới cùng.

const DIRS := [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]


static func generate(cw: int, ch: int, braid: float, rng: RandomNumberGenerator) -> Dictionary:
	var tw := cw * 2 + 1
	var th := ch * 2 + 1
	var grid := PackedByteArray()
	grid.resize(tw * th)
	grid.fill(1)
	var visited := {}
	var start_cell := Vector2i(rng.randi() % cw, rng.randi() % ch)
	var stack: Array = [start_cell]
	visited[start_cell] = true
	grid[(start_cell.y * 2 + 1) * tw + start_cell.x * 2 + 1] = 0
	while stack.size() > 0:
		var c: Vector2i = stack[stack.size() - 1]
		var opts: Array = []
		for d in DIRS:
			var n: Vector2i = c + d
			if n.x >= 0 and n.y >= 0 and n.x < cw and n.y < ch and not visited.has(n):
				opts.append(d)
		if opts.is_empty():
			stack.pop_back()
			continue
		var dd: Vector2i = opts[rng.randi() % opts.size()]
		var nn: Vector2i = c + dd
		visited[nn] = true
		grid[(c.y * 2 + 1 + dd.y) * tw + c.x * 2 + 1 + dd.x] = 0
		grid[(nn.y * 2 + 1) * tw + nn.x * 2 + 1] = 0
		stack.append(nn)
	# khoét thêm tường giữa hai ô đường để tạo vòng, nhiều tuyến lựa chọn
	for y in range(1, th - 1):
		for x in range(1, tw - 1):
			if grid[y * tw + x] == 0:
				continue
			var horiz: bool = (x % 2 == 0 and y % 2 == 1)
			var vert: bool = (x % 2 == 1 and y % 2 == 0)
			if (horiz or vert) and rng.randf() < braid:
				grid[y * tw + x] = 0
	# lối vào duy nhất ở hàng dưới cùng
	var ex := (rng.randi() % cw) * 2 + 1
	grid[(th - 1) * tw + ex] = 0
	return {"tw": tw, "th": th, "grid": grid, "start": Vector2i(ex, th - 1), "cw": cw, "ch": ch}


static func is_open(m: Dictionary, x: int, y: int) -> bool:
	if x < 0 or y < 0 or x >= int(m["tw"]) or y >= int(m["th"]):
		return false
	return (m["grid"] as PackedByteArray)[y * int(m["tw"]) + x] == 0


# khoảng cách (số bước) từ src tới mọi ô đường; -1 nếu không tới được. `blocked`: tập ô bị chặn thêm
static func bfs(m: Dictionary, src: Vector2i, blocked: Dictionary = {}) -> PackedInt32Array:
	var tw: int = m["tw"]
	var th: int = m["th"]
	var dist := PackedInt32Array()
	dist.resize(tw * th)
	dist.fill(-1)
	if not is_open(m, src.x, src.y):
		return dist
	var q: Array = [src]
	dist[src.y * tw + src.x] = 0
	var head := 0
	while head < q.size():
		var c: Vector2i = q[head]
		head += 1
		for d in DIRS:
			var n: Vector2i = c + d
			if is_open(m, n.x, n.y) and dist[n.y * tw + n.x] < 0 and not blocked.has(n):
				dist[n.y * tw + n.x] = dist[c.y * tw + c.x] + 1
				q.append(n)
	return dist


# đường đi ngắn nhất a -> b (không gồm a); rỗng nếu không có
static func path(m: Dictionary, a: Vector2i, b: Vector2i, blocked: Dictionary = {}) -> Array:
	if a == b:
		return []
	var tw: int = m["tw"]
	var prev := {}
	var q: Array = [a]
	prev[a] = a
	var head := 0
	while head < q.size():
		var c: Vector2i = q[head]
		head += 1
		if c == b:
			break
		for d in DIRS:
			var n: Vector2i = c + d
			if is_open(m, n.x, n.y) and not prev.has(n) and (not blocked.has(n) or n == b):
				prev[n] = c
				q.append(n)
	if not prev.has(b):
		return []
	var out: Array = []
	var cur: Vector2i = b
	while cur != a:
		out.push_front(cur)
		cur = prev[cur]
	return out


static func neighbors_open(m: Dictionary, c: Vector2i) -> int:
	var n := 0
	for d in DIRS:
		if is_open(m, c.x + d.x, c.y + d.y):
			n += 1
	return n


# đặt 4 cổng A-D: ưu tiên ngõ cụt, xa điểm vào, cách xa nhau. Trả về [] nếu không đặt được.
static func place_gates(m: Dictionary, rng: RandomNumberGenerator, avoid_sig: String = "") -> Array:
	var dist := bfs(m, m["start"])
	var tw: int = m["tw"]
	var th: int = m["th"]
	var cells: Array = []
	for y in range(1, th - 1):
		for x in range(1, tw - 1):
			if is_open(m, x, y) and dist[y * tw + x] >= 4:
				cells.append(Vector2i(x, y))
	for attempt in 30:
		var pool: Array = cells.duplicate()
		pool.shuffle()
		# ngõ cụt lên trước
		pool.sort_custom(func(a, b): return (neighbors_open(m, a) == 1) and not (neighbors_open(m, b) == 1))
		var picked: Array = []
		var min_sep := 5 - (attempt / 8)
		for c in pool:
			var ok := true
			for p in picked:
				var dm: int = absi(c.x - p.x) + absi(c.y - p.y)
				if dm < min_sep:
					ok = false
					break
			if ok:
				picked.append(c)
			if picked.size() == 4:
				break
		if picked.size() == 4:
			picked.shuffle()
			var sig := ""
			for p in picked:
				sig += "%d,%d;" % [p.x, p.y]
			if sig == avoid_sig:
				continue
			return picked
	return []


static func signature(m: Dictionary) -> String:
	return (m["grid"] as PackedByteArray).hex_encode()
