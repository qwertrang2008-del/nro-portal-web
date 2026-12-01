const express = require('express');

function parseCookies(header = '') {
  const result = {};
  String(header).split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch (_e) {
        result[key] = val;
      }
    }
  });
  return result;
}

function createApiRouter(store) {
  const router = express.Router();
  const COOKIE_NAME = 'nro_sky_session';

  function getCurrentUser(req) {
    const cookies = parseCookies(req.headers.cookie);
    const username = store.verifyToken(cookies[COOKIE_NAME]);
    if (!username) return null;
    return store.findUser(username);
  }

  function setSessionCookie(res, username) {
    const token = store.signToken(username);
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });
  }

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: store.config.brand.name, timestamp: new Date().toISOString() });
  });

  router.get('/config', (_req, res) => {
    res.json(store.config);
  });

  router.get('/pages/:id', (req, res) => {
    const page = store.pages[String(req.params.id || '')];
    if (!page) {
      return res.status(404).json({ status: 'error', message: 'Không tìm thấy trang.' });
    }
    return res.json(page);
  });

  // ---- Articles (News & Guides) ----
  router.get('/articles', (req, res) => {
    const category = String(req.query.category || 'all').toLowerCase();
    const tag = String(req.query.tag || '').trim();
    const q = store.normalizeText(req.query.q || '');
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(24, Math.max(1, parseInt(req.query.limit, 10) || 9));

    let list = store.articles.map((a) => ({
      id: a.id,
      slug: a.slug,
      category: a.category,
      tag: a.tag,
      pinned: !!a.pinned,
      isNew: !!a.isNew,
      title: a.title,
      author: a.author,
      authorAvatar: a.authorAvatar,
      date: a.date,
      dateDisplay: a.dateDisplay,
      relativeTime: a.relativeTime,
      image: a.image,
      excerpt: a.excerpt,
      commentCount: (store.runtime.articleComments[a.slug] || []).length
    }));

    if (category === 'news' || category === 'guide') {
      list = list.filter((a) => a.category === category);
    }
    if (tag && tag !== 'Tất cả') {
      list = list.filter((a) => a.tag.toLowerCase() === tag.toLowerCase());
    }
    if (q) {
      list = list.filter((a) =>
        store.normalizeText(a.title).includes(q) ||
        store.normalizeText(a.excerpt).includes(q)
      );
    }

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    const items = list.slice(start, start + limit);

    res.json({
      items,
      pagination: { page: safePage, limit, total, totalPages }
    });
  });

  router.get('/articles/:slug', (req, res) => {
    const slug = String(req.params.slug || '').trim();
    const article = store.articles.find((a) => a.slug === slug);
    if (!article) {
      return res.status(404).json({ status: 'error', message: 'Không tìm thấy bài viết.' });
    }
    const comments = store.runtime.articleComments[slug] || [];
    return res.json({
      ...article,
      comments
    });
  });

  router.post('/articles/:slug/comments', (req, res) => {
    const user = getCurrentUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Vui lòng đăng nhập để bình luận bài viết.' });
    }
    const slug = String(req.params.slug || '').trim();
    const article = store.articles.find((a) => a.slug === slug);
    if (!article) {
      return res.status(404).json({ status: 'error', message: 'Không tìm thấy bài viết.' });
    }
    const content = String(req.body.content || '').trim();
    if (content.length < 2 || content.length > 400) {
      return res.status(400).json({ status: 'error', message: 'Bình luận cần từ 2 đến 400 ký tự.' });
    }
    const comment = {
      id: store.runtime.nextIds.comment++,
      author: user.characterName || user.username,
      avatar: user.avatar || '/images/avatar/traidat.png',
      time: 'Vừa xong',
      content
    };
    if (!store.runtime.articleComments[slug]) {
      store.runtime.articleComments[slug] = [];
    }
    store.runtime.articleComments[slug].unshift(comment);
    store.save();
    return res.status(201).json({ status: 'success', comment });
  });

  // ---- Giftcodes ----
  router.get('/giftcodes', (req, res) => {
    const user = getCurrentUser(req);
    const redeemedSet = new Set(user ? (user.redeemedCodes || []) : []);
    const list = store.giftcodes.map((g) => ({
      ...g,
      redeemed: redeemedSet.has(g.code.toLowerCase())
    }));
    res.json({ items: list });
  });

  router.post('/giftcodes/redeem', (req, res) => {
    const user = getCurrentUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Vui lòng đăng nhập để nhập Giftcode.' });
    }
    const code = String(req.body.code || '').trim().toLowerCase();
    if (!code) {
      return res.status(400).json({ status: 'error', message: 'Bạn chưa nhập mã Giftcode.' });
    }
    const gift = store.giftcodes.find((g) => g.code.toLowerCase() === code);
    if (!gift) {
      return res.status(404).json({ status: 'error', message: `Mã Giftcode "${code}" không tồn tại hoặc đã hết hạn.` });
    }
    if (!Array.isArray(user.redeemedCodes)) {
      user.redeemedCodes = [];
    }
    if (user.redeemedCodes.includes(code)) {
      return res.status(409).json({ status: 'error', message: `Tài khoản đã nhận Giftcode "${gift.code}" trước đó rồi.` });
    }
    user.redeemedCodes.push(code);
    if (code === 'thoivang') {
      user.goldBars += 1000;
    } else {
      user.gems += 500;
    }
    store.save();
    return res.json({
      status: 'success',
      message: `Nhận quà Giftcode "${gift.code}" thành công! Vật phẩm đã gửi vào hành trang nhân vật ${user.characterName}.`,
      gift,
      user: store.sanitizeUser(user)
    });
  });

  // ---- Rankings ----
  router.get('/rankings', (req, res) => {
    const q = store.normalizeText(req.query.q || '');
    const boards = store.rankings.map((board) => {
      if (!q) return board;
      return {
        ...board,
        entries: board.entries.filter((e) => store.normalizeText(e.name).includes(q))
      };
    });
    res.json({ boards });
  });

  // ---- Auth ----
  router.get('/auth/me', (req, res) => {
    const user = getCurrentUser(req);
    if (!user) {
      return res.json({ authenticated: false, user: null });
    }
    return res.json({ authenticated: true, user: store.sanitizeUser(user) });
  });

  router.post('/auth/login', (req, res) => {
    const username = String(req.body.username || req.body.Username || '').trim().toLowerCase();
    const password = String(req.body.password || req.body.Password || '');

    if (!/^[a-z0-9@.]{4,25}$/.test(username)) {
      return res.status(400).json({ status: 'error', message: 'Tài khoản chỉ gồm chữ thường, số, @ hoặc . (4–25 ký tự).' });
    }
    const user = store.findUser(username);
    if (!user || !store.verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ status: 'error', message: 'Sai tài khoản hoặc mật khẩu.' });
    }
    setSessionCookie(res, user.username);
    return res.json({
      status: 'success',
      message: 'Đăng nhập thành công! Chào mừng trở lại.',
      user: store.sanitizeUser(user)
    });
  });

  router.post('/auth/register', (req, res) => {
    const username = String(req.body.username || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const characterName = String(req.body.characterName || username).trim().slice(0, 20);
    const planet = ['Trái Đất', 'Namếc', 'Xayda'].includes(req.body.planet) ? req.body.planet : 'Trái Đất';

    if (!/^[a-z0-9@.]{5,25}$/.test(username)) {
      return res.status(400).json({ status: 'error', message: 'Tài khoản cần 5–25 ký tự (a-z, 0-9, @, .).' });
    }
    if (password.length < 6 || password.length > 50) {
      return res.status(400).json({ status: 'error', message: 'Mật khẩu cần tối thiểu 6 ký tự.' });
    }
    if (store.findUser(username)) {
      return res.status(409).json({ status: 'error', message: 'Tài khoản này đã tồn tại.' });
    }

    const avatarMap = {
      'Trái Đất': '/images/avatar/traidat.png',
      'Namếc': '/images/avatar/namec.png',
      'Xayda': '/images/avatar/xayda.png'
    };

    const newUser = {
      id: store.runtime.nextIds.user++,
      username,
      passwordHash: store.hashPassword(password),
      characterName: characterName || username,
      planet,
      avatar: avatarMap[planet],
      power: '15,000,000',
      goldBars: 100,
      gems: 2000,
      redeemedCodes: [],
      role: 'player',
      createdAt: new Date().toISOString()
    };
    store.runtime.users.push(newUser);
    store.save();
    setSessionCookie(res, newUser.username);
    return res.status(201).json({
      status: 'success',
      message: 'Đăng ký tài khoản thành công!',
      user: store.sanitizeUser(newUser)
    });
  });

  router.post('/auth/password', (req, res) => {
    const user = getCurrentUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Vui lòng đăng nhập trước.' });
    }
    const oldPassword = String(req.body.oldPassword || '');
    const newPassword = String(req.body.newPassword || '');
    if (!store.verifyPassword(oldPassword, user.passwordHash)) {
      return res.status(400).json({ status: 'error', message: 'Mật khẩu hiện tại không chính xác.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ status: 'error', message: 'Mật khẩu mới cần tối thiểu 6 ký tự.' });
    }
    user.passwordHash = store.hashPassword(newPassword);
    store.save();
    return res.json({ status: 'success', message: 'Đổi mật khẩu thành công!' });
  });

  router.post('/auth/logout', (_req, res) => {
    res.clearCookie(COOKIE_NAME, { path: '/' });
    res.json({ status: 'success', message: 'Đã đăng xuất.' });
  });

  // ---- Feedback ----
  router.get('/feedback', (_req, res) => {
    res.json({ items: store.runtime.feedbacks });
  });

  router.post('/feedback', (req, res) => {
    const user = getCurrentUser(req);
    const category = String(req.body.category || 'Đề xuất tính năng').trim();
    const title = String(req.body.title || '').trim();
    const content = String(req.body.content || '').trim();
    const guestAuthor = String(req.body.author || '').trim();

    if (title.length < 4 || title.length > 100) {
      return res.status(400).json({ status: 'error', message: 'Tiêu đề góp ý cần từ 4 đến 100 ký tự.' });
    }
    if (content.length < 10 || content.length > 1000) {
      return res.status(400).json({ status: 'error', message: 'Nội dung góp ý cần từ 10 đến 1000 ký tự.' });
    }

    const item = {
      id: store.runtime.nextIds.feedback++,
      author: user ? user.characterName : (guestAuthor || 'Chiến binh ẩn danh'),
      category,
      title,
      content,
      status: 'Đang tiếp nhận',
      reply: '',
      createdAt: new Date().toISOString()
    };
    store.runtime.feedbacks.unshift(item);
    store.save();
    return res.status(201).json({
      status: 'success',
      message: 'Cảm ơn bạn đã gửi góp ý! Admin sẽ kiểm tra và phản hồi sớm nhất.',
      item
    });
  });

  // ---- Chatbot ----
  router.post('/chatbot', (req, res) => {
    const action = String(req.body.action || 'hello');

    const mapSuggestions = (ids) =>
      (ids || [])
        .map((id) => store.faq.find((q) => q.id === id))
        .filter(Boolean)
        .map((q) => ({ id: q.id, cau_hoi: q.question }));

    if (action === 'hello') {
      return res.json({
        success: true,
        loi_chao: store.config.chatbot.greeting,
        goi_y: mapSuggestions([1006, 1007, 1003, 1011])
      });
    }

    if (action === 'pick') {
      const id = Number(req.body.id);
      const item = store.faq.find((q) => q.id === id);
      if (!item) {
        return res.json({
          success: true,
          loai: 'khong',
          tra_loi: 'Mình chưa tìm thấy thông tin chi tiết cho mục này. Bạn có thể tham gia nhóm Zalo để Admin hỗ trợ trực tiếp nhé!'
        });
      }
      return res.json({
        success: true,
        loai: 'qa',
        cau_hoi: item.question,
        tra_loi: item.answer,
        nguon: { muc: item.question, tieu_de: item.source.title, url: item.source.url },
        lien_quan: mapSuggestions(item.related),
        log_id: Date.now()
      });
    }

    if (action === 'ask') {
      const q = store.normalizeText(req.body.question || '');
      let best = null;
      let bestScore = 0;

      for (const item of store.faq) {
        let score = 0;
        for (const kw of item.keywords) {
          if (q.includes(kw)) score += kw.split(' ').length + 1;
        }
        const titleWords = store.normalizeText(item.question).split(' ');
        for (const w of titleWords) {
          if (w.length > 2 && q.includes(w)) score += 1;
        }
        if (score > bestScore) {
          bestScore = score;
          best = item;
        }
      }

      if (best && bestScore >= 1) {
        return res.json({
          success: true,
          loai: 'qa',
          cau_hoi: best.question,
          tra_loi: best.answer,
          nguon: { tieu_de: best.source.title, url: best.source.url },
          lien_quan: mapSuggestions(best.related),
          log_id: Date.now()
        });
      }

      return res.json({
        success: true,
        loai: 'goi_y',
        tra_loi: 'Mình chưa hiểu rõ câu hỏi lắm, có phải bạn muốn hỏi một trong các chủ đề dưới đây không?',
        goi_y: mapSuggestions([1006, 1007, 1003, 1011]),
        log_id: Date.now()
      });
    }

    if (action === 'feedback') {
      store.runtime.chatbotFeedbackCount += 1;
      store.save();
      return res.json({
        success: true,
        tra_loi: 'Đã ghi nhận đánh giá để Admin cải thiện câu trả lời!'
      });
    }

    return res.status(400).json({ success: false, message: 'Yêu cầu chatbot không hợp lệ.' });
  });

  return router;
}

module.exports = { createApiRouter };
