(function () {
  var staticMeta = document.querySelector('meta[name="nro-static"]');
  var baseMeta = document.querySelector('meta[name="nro-base"]');
  var isStatic = !!(staticMeta && staticMeta.content === 'true');
  var configuredBase = baseMeta ? baseMeta.content.replace(/\/+$/, '') : '';

  if (isStatic && !configuredBase) {
    var selfScript = document.querySelector('script[src*="static-api.js"]');
    if (selfScript && selfScript.src) {
      try {
        configuredBase = new URL(selfScript.src).pathname.replace(/\/Assets\/Js\/static-api\.js(?:\?.*)?$/, '');
      } catch (_e) { /* ignore */ }
    }
  }

  var STORAGE_KEY = 'nro_bang_static_store_v1';
  var cache = {};

  function assetUrl(p) {
    if (!p) return '';
    if (/^(https?:|data:|blob:)/i.test(p)) return p;
    if (p.charAt(0) !== '/') return (configuredBase ? configuredBase + '/' : '') + p;
    return (configuredBase || '') + p;
  }

  function normalizeText(input) {
    return String(input || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function loadJson(name) {
    if (cache[name]) return cache[name];
    var res = await fetch(assetUrl('/static-data/' + name + '.json'));
    if (!res.ok) throw new Error('Không tải được dữ liệu ' + name);
    cache[name] = await res.json();
    return cache[name];
  }

  function getRuntime() {
    var fallback = {
      currentUsername: null,
      users: [
        {
          id: 1,
          username: 'chienbinh',
          password: '123456',
          characterName: 'DragonBang',
          planet: 'Trái Đất',
          avatar: '/images/avatar/traidat.png',
          power: '2,450,000,000',
          goldBars: 500,
          gems: 12000,
          redeemedCodes: ['tanthu']
        },
        {
          id: 2,
          username: 'admin',
          password: 'admin123',
          characterName: 'Admin',
          planet: 'Namếc',
          avatar: '/images/avatar/6101.gif',
          power: '999,999,999,999',
          goldBars: 999999,
          gems: 999999,
          redeemedCodes: []
        }
      ],
      feedbacks: [
        {
          id: 1,
          author: 'pem500m',
          category: 'Đề xuất tính năng',
          title: 'Thêm lịch Boss Thế Giới trực tiếp trên web',
          content: 'Mong Admin bổ sung đồng hồ đếm ngược Boss ở trang Tin tức để anh em dễ theo dõi giờ săn Boss.',
          status: 'Đã phản hồi',
          reply: 'Cảm ơn bạn! Team đã đưa vào lộ trình bản cập nhật tuần tới.',
          createdAt: '2026-11-27T14:20:00+07:00'
        },
        {
          id: 2,
          author: 'bayker',
          category: 'Báo lỗi',
          title: 'Tối ưu phím tắt bản WebGL trên Chrome',
          content: 'Khi mở chat trong game đôi lúc nút Space bị cuộn trang web.',
          status: 'Đã xử lý',
          reply: 'Đã khóa sự kiện cuộn trang khi canvas game đang được focus.',
          createdAt: '2026-11-28T09:15:00+07:00'
        }
      ],
      comments: {}
    };

    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && Array.isArray(saved.users)) return saved;
    } catch (_err) { /* ignore */ }
    return fallback;
  }

  function saveRuntime(rt) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rt));
    } catch (_err) { /* ignore */ }
  }

  function sanitizeUser(u) {
    if (!u) return null;
    return {
      id: u.id,
      username: u.username,
      characterName: u.characterName,
      planet: u.planet,
      avatar: u.avatar,
      power: u.power,
      goldBars: u.goldBars,
      gems: u.gems,
      redeemedCodes: u.redeemedCodes || []
    };
  }

  function currentUser(rt) {
    if (!rt.currentUsername) return null;
    return rt.users.find(function (u) { return u.username === rt.currentUsername; }) || null;
  }

  async function handleStaticApi(url, opts) {
    var parsed = new URL(url, location.origin);
    var pathname = parsed.pathname;
    var method = String((opts && opts.method) || 'GET').toUpperCase();
    var body = {};
    if (opts && opts.body && typeof opts.body === 'string') {
      try { body = JSON.parse(opts.body); } catch (_e) { body = {}; }
    }

    var rt = getRuntime();

    if (pathname === '/api/config') {
      return loadJson('config');
    }

    if (pathname.indexOf('/api/pages/') === 0) {
      var pageId = pathname.slice('/api/pages/'.length);
      var pagesData = await loadJson('pages');
      if (!pagesData[pageId]) throw new Error('Không tìm thấy trang.');
      return pagesData[pageId];
    }

    if (pathname === '/api/articles') {
      var articles = await loadJson('articles');
      var cat = (parsed.searchParams.get('category') || 'all').toLowerCase();
      var tag = (parsed.searchParams.get('tag') || '').trim();
      var q = normalizeText(parsed.searchParams.get('q') || '');
      var page = Math.max(1, parseInt(parsed.searchParams.get('page'), 10) || 1);
      var limit = Math.min(24, Math.max(1, parseInt(parsed.searchParams.get('limit'), 10) || 9));

      var list = articles.map(function (a) {
        var extra = rt.comments[a.slug] || [];
        return Object.assign({}, a, { commentCount: (a.comments || []).length + extra.length });
      });
      if (cat === 'news' || cat === 'guide') list = list.filter(function (a) { return a.category === cat; });
      if (tag && tag !== 'Tất cả') list = list.filter(function (a) { return a.tag.toLowerCase() === tag.toLowerCase(); });
      if (q) list = list.filter(function (a) { return normalizeText(a.title).includes(q) || normalizeText(a.excerpt).includes(q); });

      var total = list.length;
      var totalPages = Math.max(1, Math.ceil(total / limit));
      var safePage = Math.min(page, totalPages);
      var start = (safePage - 1) * limit;
      return { items: list.slice(start, start + limit), pagination: { page: safePage, limit: limit, total: total, totalPages: totalPages } };
    }

    if (pathname.indexOf('/api/articles/') === 0 && pathname.endsWith('/comments') && method === 'POST') {
      var user = currentUser(rt);
      if (!user) throw new Error('Vui lòng đăng nhập để bình luận bài viết.');
      var slug = decodeURIComponent(pathname.slice('/api/articles/'.length, -'/comments'.length));
      var content = String(body.content || '').trim();
      if (content.length < 2 || content.length > 400) throw new Error('Bình luận cần từ 2 đến 400 ký tự.');
      var comment = { id: Date.now(), author: user.characterName, avatar: user.avatar, time: 'Vừa xong', content: content };
      if (!rt.comments[slug]) rt.comments[slug] = [];
      rt.comments[slug].unshift(comment);
      saveRuntime(rt);
      return { status: 'success', comment: comment };
    }

    if (pathname.indexOf('/api/articles/') === 0) {
      var artSlug = decodeURIComponent(pathname.slice('/api/articles/'.length));
      var allArts = await loadJson('articles');
      var found = allArts.find(function (a) { return a.slug === artSlug; });
      if (!found) throw new Error('Không tìm thấy bài viết.');
      var merged = (rt.comments[artSlug] || []).concat(found.comments || []);
      return Object.assign({}, found, { comments: merged });
    }

    if (pathname === '/api/giftcodes') {
      var gcs = await loadJson('giftcodes');
      var cur = currentUser(rt);
      var redeemed = new Set(cur ? cur.redeemedCodes : []);
      return { items: gcs.map(function (g) { return Object.assign({}, g, { redeemed: redeemed.has(g.code.toLowerCase()) }); }) };
    }

    if (pathname === '/api/giftcodes/redeem' && method === 'POST') {
      var u = currentUser(rt);
      if (!u) throw new Error('Vui lòng đăng nhập để nhập Giftcode.');
      var code = String(body.code || '').trim().toLowerCase();
      var gList = await loadJson('giftcodes');
      var gift = gList.find(function (g) { return g.code.toLowerCase() === code; });
      if (!gift) throw new Error('Mã Giftcode "' + code + '" không tồn tại.');
      if (u.redeemedCodes.includes(code)) throw new Error('Tài khoản đã nhận Giftcode "' + gift.code + '" trước đó rồi.');
      u.redeemedCodes.push(code);
      if (code === 'thoivang') u.goldBars += 1000;
      else u.gems += 500;
      saveRuntime(rt);
      return {
        status: 'success',
        message: 'Nhận quà Giftcode "' + gift.code + '" thành công! Vật phẩm đã gửi vào hành trang nhân vật ' + u.characterName + '.',
        user: sanitizeUser(u)
      };
    }

    if (pathname === '/api/rankings') {
      var boards = await loadJson('rankings');
      var rq = normalizeText(parsed.searchParams.get('q') || '');
      if (!rq) return { boards: boards };
      return {
        boards: boards.map(function (b) {
          return Object.assign({}, b, { entries: b.entries.filter(function (e) { return normalizeText(e.name).includes(rq); }) });
        })
      };
    }

    if (pathname === '/api/auth/me') {
      var me = currentUser(rt);
      return { authenticated: !!me, user: sanitizeUser(me) };
    }

    if (pathname === '/api/auth/login' && method === 'POST') {
      var uname = String(body.username || '').trim().toLowerCase();
      var pass = String(body.password || '');
      var match = rt.users.find(function (x) { return x.username === uname && x.password === pass; });
      if (!match) throw new Error('Sai tài khoản hoặc mật khẩu.');
      rt.currentUsername = match.username;
      saveRuntime(rt);
      return { status: 'success', message: 'Đăng nhập thành công! Chào mừng trở lại.', user: sanitizeUser(match) };
    }

    if (pathname === '/api/auth/register' && method === 'POST') {
      var rname = String(body.username || '').trim().toLowerCase();
      var rpass = String(body.password || '');
      var rchar = String(body.characterName || rname).trim().slice(0, 20);
      var rplanet = ['Trái Đất', 'Namếc', 'Xayda'].includes(body.planet) ? body.planet : 'Trái Đất';
      if (!/^[a-z0-9@.]{5,25}$/.test(rname)) throw new Error('Tài khoản cần 5–25 ký tự (a-z, 0-9, @, .).');
      if (rpass.length < 6) throw new Error('Mật khẩu cần tối thiểu 6 ký tự.');
      if (rt.users.some(function (x) { return x.username === rname; })) throw new Error('Tài khoản này đã tồn tại.');
      var avMap = { 'Trái Đất': '/images/avatar/traidat.png', 'Namếc': '/images/avatar/namec.png', 'Xayda': '/images/avatar/xayda.png' };
      var nu = {
        id: Date.now(), username: rname, password: rpass, characterName: rchar || rname,
        planet: rplanet, avatar: avMap[rplanet], power: '15,000,000', goldBars: 100, gems: 2000, redeemedCodes: []
      };
      rt.users.push(nu);
      rt.currentUsername = nu.username;
      saveRuntime(rt);
      return { status: 'success', message: 'Đăng ký tài khoản thành công!', user: sanitizeUser(nu) };
    }

    if (pathname === '/api/auth/password' && method === 'POST') {
      var cu = currentUser(rt);
      if (!cu) throw new Error('Vui lòng đăng nhập trước.');
      if (cu.password !== body.oldPassword) throw new Error('Mật khẩu hiện tại không chính xác.');
      if (String(body.newPassword || '').length < 6) throw new Error('Mật khẩu mới cần tối thiểu 6 ký tự.');
      cu.password = body.newPassword;
      saveRuntime(rt);
      return { status: 'success', message: 'Đổi mật khẩu thành công!' };
    }

    if (pathname === '/api/auth/logout' && method === 'POST') {
      rt.currentUsername = null;
      saveRuntime(rt);
      return { status: 'success', message: 'Đã đăng xuất.' };
    }

    if (pathname === '/api/feedback' && method === 'GET') {
      return { items: rt.feedbacks };
    }

    if (pathname === '/api/feedback' && method === 'POST') {
      var fUser = currentUser(rt);
      var title = String(body.title || '').trim();
      var fContent = String(body.content || '').trim();
      if (title.length < 4) throw new Error('Tiêu đề góp ý cần tối thiểu 4 ký tự.');
      if (fContent.length < 10) throw new Error('Nội dung góp ý cần tối thiểu 10 ký tự.');
      var item = {
        id: Date.now(),
        author: fUser ? fUser.characterName : (body.author || 'Chiến binh ẩn danh'),
        category: body.category || 'Đề xuất tính năng',
        title: title,
        content: fContent,
        status: 'Đang tiếp nhận',
        reply: '',
        createdAt: new Date().toISOString()
      };
      rt.feedbacks.unshift(item);
      saveRuntime(rt);
      return { status: 'success', message: 'Cảm ơn bạn đã gửi góp ý!', item: item };
    }

    if (pathname === '/api/chatbot' && method === 'POST') {
      var faq = await loadJson('faq');
      var cfg = await loadJson('config');
      var mapSug = function (ids) {
        return (ids || []).map(function (id) { return faq.find(function (q) { return q.id === id; }); })
          .filter(Boolean).map(function (q) { return { id: q.id, cau_hoi: q.question }; });
      };
      if (body.action === 'hello') {
        return { success: true, loi_chao: cfg.chatbot.greeting, goi_y: mapSug([1006, 1007, 1003, 1011]) };
      }
      if (body.action === 'pick') {
        var pid = Number(body.id);
        var pItem = faq.find(function (q) { return q.id === pid; });
        if (!pItem) return { success: true, loai: 'khong', tra_loi: 'Mình chưa có thông tin mục này.' };
        return { success: true, loai: 'qa', cau_hoi: pItem.question, tra_loi: pItem.answer, nguon: { muc: pItem.question, tieu_de: pItem.source.title, url: pItem.source.url }, lien_quan: mapSug(pItem.related), log_id: Date.now() };
      }
      if (body.action === 'ask') {
        var qNorm = normalizeText(body.question || '');
        var best = null;
        var bestScore = 0;
        faq.forEach(function (it) {
          var score = 0;
          it.keywords.forEach(function (kw) { if (qNorm.includes(kw)) score += kw.split(' ').length + 1; });
          normalizeText(it.question).split(' ').forEach(function (w) { if (w.length > 2 && qNorm.includes(w)) score += 1; });
          if (score > bestScore) { bestScore = score; best = it; }
        });
        if (best && bestScore >= 1) {
          return { success: true, loai: 'qa', cau_hoi: best.question, tra_loi: best.answer, nguon: { tieu_de: best.source.title, url: best.source.url }, lien_quan: mapSug(best.related), log_id: Date.now() };
        }
        return { success: true, loai: 'goi_y', tra_loi: 'Mình chưa hiểu rõ câu hỏi lắm, có phải bạn muốn hỏi một trong các chủ đề dưới đây không?', goi_y: mapSug([1006, 1007, 1003, 1011]), log_id: Date.now() };
      }
      return { success: true, tra_loi: 'Đã ghi nhận đánh giá để Admin cải thiện câu trả lời!' };
    }

    throw new Error('Không hỗ trợ endpoint: ' + pathname);
  }

  async function apiFetch(url, opts) {
    if (isStatic) {
      return handleStaticApi(url, opts);
    }
    var res = await fetch(url, Object.assign({ headers: { Accept: 'application/json' } }, opts || {}));
    var data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Có lỗi xảy ra (' + res.status + ').');
    return data;
  }

  window.NroEnv = {
    isStatic: isStatic,
    basePath: configuredBase,
    assetUrl: assetUrl,
    apiFetch: apiFetch
  };
})();
