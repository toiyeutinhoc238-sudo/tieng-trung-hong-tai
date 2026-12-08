// Số giây học chưa gửi được lên máy chủ (mất mạng, máy chủ đang khởi động): giữ lại để gửi bù
const keyOf = () => {
  try { return 'pending_study_secs_' + (JSON.parse(localStorage.getItem('user') || 'null')?.email || 'guest'); } catch (e) { return 'pending_study_secs_guest'; }
};

export function takePendingStudy() {
  const key = keyOf();
  const secs = Number(localStorage.getItem(key)) || 0;
  localStorage.removeItem(key);
  return secs;
}

export function keepPendingStudy(secs) {
  const key = keyOf();
  try { localStorage.setItem(key, String(Math.min(6 * 3600, (Number(localStorage.getItem(key)) || 0) + secs))); } catch (e) { /* hết chỗ lưu */ }
}
