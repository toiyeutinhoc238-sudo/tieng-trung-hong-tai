/**
 * Chặn việc ghi đè dữ liệu người dùng bằng bản sao lưu cũ.
 *
 * user_data.json chỉ là bản sao lưu: sau mỗi lần deploy / khởi động lại, nó quay về bản nằm trong git.
 * Khi có MongoDB, dữ liệu trong RAM chỉ được tin (và được ghi ngược vào database)
 * sau khi đã đọc thành công từ MongoDB ít nhất một lần.
 */
export function createMongoGuard({ required, isReady, connect, pollMs = 200 }) {
  let loaded = false;
  const trusted = () => !required || loaded;

  return {
    trusted,
    markLoaded() { loaded = true; },

    // chờ kết nối xong (tối đa ms mili giây)
    async waitReady(ms) {
      if (!required || isReady()) return isReady();
      Promise.resolve(connect()).catch(() => {});
      const end = Date.now() + ms;
      while (!isReady() && Date.now() < end) await new Promise((resolve) => setTimeout(resolve, pollMs));
      return isReady();
    },

    // Gắn ở /api: chưa đọc được database thì từ chối mọi thao tác ghi và mọi dữ liệu cá nhân
    middleware(load) {
      return async (req, res, next) => {
        if (trusted()) return next();
        try { await load(); } catch (e) { /* kiểm tra lại trusted() bên dưới */ }
        const publicRead = req.method === 'OPTIONS' || (req.method === 'GET' && !req.path.startsWith('/user'));
        if (trusted() || publicRead) return next();
        return res.status(503).json({ error: 'Hệ thống đang khởi động, vui lòng thử lại sau ít giây.' });
      };
    }
  };
}
