/**
 * Hai nút ở màn hình chờ của mọi game nhập vai: 新游戏 Chơi mới · 继续游戏 Chơi tiếp.
 * Nút "Bắt đầu" sẵn có của game được dùng làm "Chơi tiếp"; "Chơi mới" được chèn ngay trước nó.
 */
import './title_buttons.css';

export const NEW_GAME_CONFIRM = 'Chơi mới từ đầu? Bản đang chơi (ngày, tiền, những thứ đã mở) sẽ bị xóa. Kỷ lục trên bảng xếp hạng vẫn được giữ.';

export function titleButtons(play, { hasSave, loading, day, onNew }) {
  if (!play) return;
  let row = play.parentElement;
  if (!row.classList.contains('tt-row')) {
    row = document.createElement('div');
    row.className = 'tt-row';
    play.before(row);
    const fresh = document.createElement('button');
    fresh.type = 'button';
    fresh.className = `${play.className} tt-new`;
    // tiệm trà sữa / tạp hóa / nông trại dùng .play-chn + .play-vi, các tiệm còn lại dùng .zh + <b>
    fresh.innerHTML = (play.querySelector('.play-chn')
      ? '<span class="play-chn">新游戏</span><span class="play-vi">Chơi mới</span>'
      : '<span class="zh">新游戏</span><b>Chơi mới</b>') + '<i class="fa-solid fa-rotate-right"></i>';
    row.append(fresh, play);
  }
  const fresh = row.querySelector('.tt-new');
  fresh.onclick = onNew;
  fresh.disabled = !!loading;
  play.disabled = !!loading || !hasSave;
  row.classList.toggle('has-save', !!hasSave);
  const zh = play.querySelector('.play-chn, .zh');
  const vi = play.querySelector('.play-vi, b');
  if (zh) zh.textContent = '继续游戏';
  if (vi) vi.textContent = loading ? 'Đang tải…' : hasSave ? `Chơi tiếp · Ngày ${day}` : 'Chơi tiếp';
}
