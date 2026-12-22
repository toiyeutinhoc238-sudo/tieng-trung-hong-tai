extends RefCounted
# TẤT CẢ thông số cân bằng của game Mê Cung nằm ở đây (tốc độ, tim, quái vật, nhện, vật phẩm, độ khó theo màn).
# Đơn vị tốc độ/khoảng cách: ô (tile) và giây.

const MAX_HEARTS_OPTIONS := [3, 5]
const DEFAULT_HEARTS := 3
const MAX_MONSTERS := 6 # tuyệt đối không vượt quá, tính tổng mọi loại quái vật

const PLAYER_SPEED := 4.3
const PLAYER_RADIUS := 0.3
const HURT_LOCK := 0.35 # giây khoá xử lý va chạm sau khi bị trừ tim (không phải bất tử)
const GATE_RADIUS := 0.4

const SPEED := {"fire": 2.0, "water": 1.7, "earth": 1.5, "wind": 1.7, "spider": 1.7, "spider_chase": 2.9}
const MONSTER_HIT_DIST := 0.58
const MONSTER_MIN_START_DIST := 6 # số bước tối thiểu từ điểm xuất phát tới nơi quái vật hoạt động
const SPIDER_MIN_START_DIST := 9
const PATROL_HALF_LEN := 3 # độ dài mỗi bên tuyến tuần tra (ô)
const WANDER_RADIUS := 5 # bán kính hoạt động (số bước) của quái lang thang
const WANDER_WAIT := Vector2(0.4, 1.3) # thời gian chờ trước khi chọn điểm đến mới

# Nhện
const SPIDER_DETECT := 6 # phát hiện người chơi trong phạm vi (số bước đường đi)
const SPIDER_LOSE := 9 # xa hơn mức này (số bước) thì mất dấu
const SPIDER_LOSE_TIME := 1.5
const SPIDER_PATROL_RADIUS := 4
const WEB_RANGE := 2 # phun tơ tối đa 2 ô theo lưới, phải thẳng hàng và không bị tường chắn
const WEB_COOLDOWN := 4.0
const WEB_SPEED := 6.0
const WEB_SLOW_MUL := 0.45
const WEB_SLOW_TIME := 2.2
const WEB_WINDUP := 0.45 # nhện đứng yên khi phun

# Vật phẩm: trung bình 2-3 màn một lần
const ITEM_MIN_GAP := 2 # sau ngần này màn mới có thể xuất hiện
const ITEM_CHANCE_AT_MIN := 0.5
const ITEM_FORCE_GAP := 3 # đủ ngần này màn mà chưa có thì chắc chắn xuất hiện
const ITEM_MIN_START_DIST := 3
const ITEM_MIN_MONSTER_DIST := 4.0

# Chuyển màn
const WIN_CELEBRATE := 0.8
const FADE_OUT := 2.0 # màn hình tối dần ~2 giây
const FADE_IN := 0.8

const SCORE_BASE := 100
const SCORE_PER_LEVEL := 10

# Bảng độ khó theo mốc màn (lấy dòng cuối cùng có "from" <= màn hiện tại).
# cw/ch: số ô phòng (mê cung có (2cw+1) x (2ch+1) ô lưới) | braid: tỉ lệ khoét thêm tường tạo nhiều đường đi
# mult: nhân tốc độ quái vật. Tổng quái vật luôn bị chặn bởi MAX_MONSTERS.
const LEVELS := [
	{"from": 1, "cw": 5, "ch": 3, "braid": 0.18, "fire": 1, "water": 0, "earth": 0, "wind": 0, "spider": 0, "mult": 0.85},
	{"from": 3, "cw": 6, "ch": 4, "braid": 0.18, "fire": 1, "water": 1, "earth": 0, "wind": 0, "spider": 0, "mult": 0.9},
	{"from": 5, "cw": 6, "ch": 4, "braid": 0.2, "fire": 1, "water": 1, "earth": 1, "wind": 0, "spider": 0, "mult": 0.95},
	{"from": 7, "cw": 7, "ch": 4, "braid": 0.2, "fire": 1, "water": 1, "earth": 1, "wind": 1, "spider": 0, "mult": 1.0},
	{"from": 9, "cw": 7, "ch": 5, "braid": 0.22, "fire": 2, "water": 1, "earth": 1, "wind": 1, "spider": 0, "mult": 1.05},
	{"from": 10, "cw": 8, "ch": 5, "braid": 0.22, "fire": 1, "water": 1, "earth": 1, "wind": 1, "spider": 1, "mult": 1.08},
	{"from": 13, "cw": 8, "ch": 5, "braid": 0.24, "fire": 1, "water": 2, "earth": 1, "wind": 1, "spider": 1, "mult": 1.12},
	{"from": 16, "cw": 8, "ch": 5, "braid": 0.25, "fire": 2, "water": 1, "earth": 1, "wind": 1, "spider": 1, "mult": 1.18},
]


static func level_cfg(level: int) -> Dictionary:
	var best: Dictionary = LEVELS[0]
	for e in LEVELS:
		if int(e["from"]) <= level:
			best = e
	var cfg: Dictionary = best.duplicate()
	cfg["mult"] = minf(1.45, float(best["mult"]) + 0.012 * maxf(0.0, float(level - int(best["from"]))))
	return cfg
