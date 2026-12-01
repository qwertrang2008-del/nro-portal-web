(function () {
  var appRoot = document.getElementById('app-root');
  var accountBox = document.getElementById('site-account');
  var navToggle = document.getElementById('nav-toggle');
  var navMenu = document.getElementById('site-navigation');
  var toastContainer = document.getElementById('toast-container');

  var state = {
    config: null,
    user: null,
    cleanupView: null
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type) {
    var toast = document.createElement('div');
    toast.className = 'toast' + (type ? ' is-' + type : '');
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(function () {
      toast.remove();
    }, 3200);
  }

  function asset(p) {
    return window.NroEnv ? window.NroEnv.assetUrl(p) : p;
  }

  function isStaticMode() {
    return !!(window.NroEnv && window.NroEnv.isStatic);
  }

  async function api(url, opts) {
    return window.NroEnv.apiFetch(url, opts);
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString('vi-VN');
  }

  function applyConfig(cfg) {
    state.config = cfg;
    if (!cfg || !cfg.brand) return;
    var logoImg = document.getElementById('brand-logo-img');
    var footerLogoImg = document.getElementById('footer-logo-img');
    var ageText = document.getElementById('age-notice-text');
    var footerDesc = document.getElementById('footer-desc');
    var footerCopy = document.getElementById('footer-copyright');
    var footerQuote = document.getElementById('footer-quote');
    var footerZalo = document.getElementById('footer-zalo-link');

    if (logoImg && cfg.brand.logo) {
      logoImg.src = asset(cfg.brand.logo);
      logoImg.alt = cfg.brand.name;
    }
    if (footerLogoImg && cfg.brand.logo) {
      footerLogoImg.src = asset(cfg.brand.logo);
      footerLogoImg.alt = cfg.brand.name;
    }
    if (ageText) ageText.textContent = cfg.brand.ageNotice || ageText.textContent;
    if (footerDesc) footerDesc.textContent = cfg.brand.footerDesc || footerDesc.textContent;
    if (footerCopy) footerCopy.textContent = cfg.brand.copyright || footerCopy.textContent;
    if (footerQuote) footerQuote.textContent = cfg.brand.footerQuote || footerQuote.textContent;
    if (footerZalo && cfg.links && cfg.links.zalo) footerZalo.href = cfg.links.zalo;

    window.dispatchEvent(new CustomEvent('nro:config', { detail: cfg }));
  }

  function renderAccountHeader() {
    if (!accountBox) return;
    if (!state.user) {
      accountBox.innerHTML =
        '<a class="button button-outline account-login" href="/dang-nhap" data-nav>' +
        '<i class="bi bi-person" aria-hidden="true"></i> Đăng nhập</a>';
      return;
    }
    var u = state.user;
    accountBox.innerHTML =
      '<details class="account-menu">' +
        '<summary>' +
          '<img src="' + escapeHtml(asset(u.avatar)) + '" alt="Avatar ' + escapeHtml(u.characterName) + '">' +
          '<span>' + escapeHtml(u.characterName) + '</span>' +
          '<i class="bi bi-chevron-down" aria-hidden="true"></i>' +
        '</summary>' +
        '<div class="account-menu-panel">' +
          '<div class="account-menu-balance">' +
            'Thỏi vàng: ' + formatNumber(u.goldBars) + ' • Ngọc: ' + formatNumber(u.gems) +
          '</div>' +
          '<a href="/dang-nhap" data-nav><i class="bi bi-person-badge"></i> Hồ sơ tài khoản</a>' +
          '<a href="/giftcode" data-nav><i class="bi bi-gift"></i> Nhập Giftcode</a>' +
          '<a href="/users/feedback" data-nav><i class="bi bi-chat-square-text"></i> Góp ý máy chủ</a>' +
          '<button type="button" class="account-logout" id="header-logout-btn"><i class="bi bi-box-arrow-right"></i> Đăng xuất</button>' +
        '</div>' +
      '</details>';

    var logoutBtn = document.getElementById('header-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async function () {
        await api('/api/auth/logout', { method: 'POST' });
        state.user = null;
        renderAccountHeader();
        showToast('Đã đăng xuất tài khoản.', 'success');
        renderRoute(currentRouteUrl());
      });
    }
  }

  function currentRouteUrl() {
    if (isStaticMode()) {
      return (location.hash && location.hash.slice(1)) || '/';
    }
    return location.pathname + location.search;
  }

  function updateActiveNav(pathname, fullRoute) {
    var navLinks = document.querySelectorAll('#site-navigation a');
    navLinks.forEach(function (a) {
      var href = a.dataset.route || a.getAttribute('href');
      var active = href === pathname ||
        (href === '/forum' && (pathname === '/tin-tuc' || pathname.indexOf('/bai-viet/') === 0)) ||
        (href === '/users/feedback' && pathname === '/gop-y');
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });

    document.querySelectorAll('.quick-links a').forEach(function (a) {
      var target = a.dataset.route || a.getAttribute('href');
      a.classList.toggle('is-active', fullRoute === target || (pathname === '/choi-ngay' && target === '/choi-ngay'));
    });
  }

  function articleCardHtml(item) {
    return (
      '<article class="article-card">' +
        '<a class="article-card-image" href="/bai-viet/' + escapeHtml(item.slug) + '" data-nav>' +
          '<img src="' + escapeHtml(asset(item.image)) + '" alt="' + escapeHtml(item.title) + '" width="640" height="360" loading="lazy">' +
        '</a>' +
        '<div class="article-card-body">' +
          '<p class="article-card-meta">' +
            '<strong>' + escapeHtml(item.author) + '</strong>' +
            '<span>' + escapeHtml(item.relativeTime) + ' &bull; <time datetime="' + escapeHtml(item.date) + '">' + escapeHtml(item.dateDisplay) + '</time></span>' +
            '<span class="article-tag-badge">' + escapeHtml(item.tag) + '</span>' +
          '</p>' +
          '<h3 class="article-card-title">' +
            '<a href="/bai-viet/' + escapeHtml(item.slug) + '" data-nav>' + escapeHtml(item.title) + '</a>' +
            (item.isNew ? '<span class="badge-new">NEW</span>' : '') +
          '</h3>' +
          '<p class="article-card-excerpt">' + escapeHtml(item.excerpt) + '</p>' +
          '<a class="article-card-read" href="/bai-viet/' + escapeHtml(item.slug) + '" data-nav>Đọc bài viết</a>' +
        '</div>' +
      '</article>'
    );
  }

  // ---- Page Renderers ----
  async function renderHome() {
    var cfg = state.config;
    document.title = cfg.brand.name + ' — ' + cfg.brand.tagline;

    var resNews = await api('/api/articles?category=news&limit=3');
    var resGuides = await api('/api/articles?category=guide&limit=3');

    appRoot.innerHTML =
      '<section class="home-hero">' +
        '<img class="home-hero-image" src="' + escapeHtml(asset(cfg.brand.heroImage)) + '" alt="Thế giới Ngọc Rồng Online" width="1280" height="720">' +
        '<div class="home-hero-shade"></div>' +
        '<div class="home-hero-content">' +
          '<span class="eyebrow"><i class="bi bi-stars" aria-hidden="true"></i> ' + escapeHtml(cfg.hero.eyebrow) + '</span>' +
          '<h1>' + escapeHtml(cfg.hero.titleLine1) + '<br><span>' + escapeHtml(cfg.hero.titleHighlight) + '</span></h1>' +
          '<p>' + escapeHtml(cfg.hero.subtitle) + '</p>' +
          '<div class="home-hero-actions">' +
            '<a class="button button-primary" href="/choi-ngay" data-nav><i class="bi bi-controller" aria-hidden="true"></i> Chơi ngay</a>' +
            '<a class="button button-zalo" href="' + escapeHtml(cfg.links.zalo) + '" target="_blank" rel="noopener noreferrer"><i class="bi bi-people" aria-hidden="true"></i> Nhóm Zalo</a>' +
          '</div>' +
          '<div class="home-hero-note"><i class="bi bi-info-circle" aria-hidden="true"></i> ' + escapeHtml(cfg.hero.note) + '</div>' +
        '</div>' +
      '</section>' +
      '<div class="home-article-sections">' +
        '<section class="home-article-section" aria-labelledby="home-news-title">' +
          '<div class="home-article-heading">' +
            '<div><span class="eyebrow">Cập nhật mới nhất</span><h2 id="home-news-title">Tin tức mới</h2></div>' +
            '<a class="home-section-link" href="/forum" data-nav>Xem tất cả <i class="bi bi-arrow-right"></i></a>' +
          '</div>' +
          '<div class="article-grid">' + resNews.items.map(articleCardHtml).join('') + '</div>' +
        '</section>' +
        '<section class="home-article-section" aria-labelledby="home-intro-title">' +
          '<div class="home-article-heading">' +
            '<div><span class="eyebrow">Khám phá máy chủ</span><h2 id="home-intro-title">Giới thiệu</h2></div>' +
            '<a class="home-section-link" href="/gioi-thieu" data-nav>Xem tất cả <i class="bi bi-arrow-right"></i></a>' +
          '</div>' +
          '<div class="article-grid">' + resGuides.items.map(articleCardHtml).join('') + '</div>' +
        '</section>' +
      '</div>' +
      '<section class="community-banner">' +
        '<div>' +
          '<span class="eyebrow">Cùng nhau phiêu lưu</span>' +
          '<h2>Sẵn sàng trở thành chiến binh?</h2>' +
          '<p>Tham gia nhóm Zalo cộng đồng để nhận giftcode sự kiện và tìm bang hội đồng hành.</p>' +
        '</div>' +
        '<a class="button button-primary" href="' + escapeHtml(cfg.links.zalo) + '" target="_blank" rel="noopener noreferrer">Tham gia ngay <i class="bi bi-arrow-right"></i></a>' +
      '</section>';
  }

  async function renderForum(searchParams) {
    var cfg = state.config;
    document.title = 'Tin tức | ' + cfg.brand.name;

    var currentTag = searchParams.get('tag') || 'Tất cả';
    var currentQ = searchParams.get('q') || '';
    var currentPage = Number(searchParams.get('p') || 1);

    var data = await api('/api/articles?category=news&limit=6&page=' + currentPage +
      '&tag=' + encodeURIComponent(currentTag) + '&q=' + encodeURIComponent(currentQ));

    var tags = ['Tất cả', 'Sự kiện', 'Cập nhật', 'Bảo trì'];

    var paginationHtml = '';
    if (data.pagination.totalPages > 1) {
      paginationHtml = '<div class="forum-pagination-bar"><nav class="pagination" aria-label="Phân trang">';
      for (var p = 1; p <= data.pagination.totalPages; p++) {
        paginationHtml += '<button type="button" class="pagination-link' + (p === data.pagination.page ? ' pagination-current' : '') + '" data-page="' + p + '">' + p + '</button>';
      }
      paginationHtml += '</nav></div>';
    }

    appRoot.innerHTML =
      '<div class="box_list_chuyenmuc">' +
        '<h1 class="page-section-title">Tin tức & Sự kiện</h1>' +
        '<div class="forum-feature-links">' +
          '<a href="/giftcode" data-nav><img src="' + escapeHtml(asset('/images/avatars/admin.svg')) + '" alt="" width="44" height="44"><span><strong>Giftcode</strong><small>Quà tặng miễn phí dành cho người chơi</small></span></a>' +
          '<a href="/bang-xep-hang" data-nav><img src="' + escapeHtml(asset('/images/avatars/xayda.svg')) + '" alt="" width="44" height="44"><span><strong>Bảng Xếp Hạng</strong><small>Theo dõi thứ hạng máy chủ theo thời gian thực</small></span></a>' +
        '</div>' +
        '<p class="forum-welcome" role="note">' + escapeHtml(cfg.brand.welcomeBanner) + '</p>' +
        '<div class="filter-toolbar">' +
          '<div class="filter-pills">' +
            tags.map(function (t) {
              return '<button type="button" class="filter-pill' + (t === currentTag ? ' is-active' : '') + '" data-tag="' + escapeHtml(t) + '">' + escapeHtml(t) + '</button>';
            }).join('') +
          '</div>' +
          '<form class="search-input-wrap" id="forum-search-form">' +
            '<i class="bi bi-search"></i>' +
            '<input type="search" id="forum-search-input" value="' + escapeHtml(currentQ) + '" placeholder="Tìm bài viết, sự kiện...">' +
          '</form>' +
        '</div>' +
        (data.items.length
          ? '<div class="article-grid">' + data.items.map(articleCardHtml).join('') + '</div>'
          : '<div class="surface-card" style="padding:24px;text-align:center;color:var(--muted);">Không tìm thấy bài viết phù hợp.</div>') +
        paginationHtml +
      '</div>';

    appRoot.querySelectorAll('[data-tag]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = new URLSearchParams();
        if (btn.dataset.tag !== 'Tất cả') next.set('tag', btn.dataset.tag);
        if (currentQ) next.set('q', currentQ);
        navigateTo('/forum' + (next.toString() ? '?' + next.toString() : ''));
      });
    });

    appRoot.querySelectorAll('[data-page]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = new URLSearchParams();
        if (currentTag !== 'Tất cả') next.set('tag', currentTag);
        if (currentQ) next.set('q', currentQ);
        next.set('p', btn.dataset.page);
        navigateTo('/forum?' + next.toString());
      });
    });

    var searchForm = document.getElementById('forum-search-form');
    if (searchForm) {
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var qVal = document.getElementById('forum-search-input').value.trim();
        var next = new URLSearchParams();
        if (currentTag !== 'Tất cả') next.set('tag', currentTag);
        if (qVal) next.set('q', qVal);
        navigateTo('/forum' + (next.toString() ? '?' + next.toString() : ''));
      });
    }
  }

  async function renderGuides() {
    var cfg = state.config;
    document.title = 'Giới thiệu máy chủ | ' + cfg.brand.name;
    var data = await api('/api/articles?category=guide&limit=12');

    appRoot.innerHTML =
      '<div class="box_list_chuyenmuc">' +
        '<h1 class="page-section-title">Giới thiệu máy chủ ' + escapeHtml(cfg.brand.name) + '</h1>' +
        '<p class="forum-welcome" role="note">' + escapeHtml(cfg.brand.welcomeBanner) + '</p>' +
        '<div class="article-grid">' + data.items.map(articleCardHtml).join('') + '</div>' +
      '</div>';
  }

  async function renderArticleDetail(slug) {
    var cfg = state.config;
    var article;
    try {
      article = await api('/api/articles/' + encodeURIComponent(slug));
    } catch (_err) {
      appRoot.innerHTML = '<div class="surface-card" style="padding:32px;text-align:center;"><h1>Không tìm thấy bài viết</h1><p><a class="button button-secondary" href="/forum" data-nav>Quay lại Tin tức</a></p></div>';
      return;
    }

    document.title = article.title + ' | ' + cfg.brand.name;
    var backUrl = article.category === 'guide' ? '/gioi-thieu' : '/forum';

    function renderCommentItem(c) {
      return (
        '<div class="post-comment">' +
          '<img class="post-comment-avatar" src="' + escapeHtml(asset(c.avatar)) + '" alt="">' +
          '<div>' +
            '<div class="post-comment-header">' +
              '<span class="post-comment-author">' + escapeHtml(c.author) + '</span>' +
              '<span class="post-comment-time">' + escapeHtml(c.time) + '</span>' +
            '</div>' +
            '<div>' + escapeHtml(c.content) + '</div>' +
          '</div>' +
        '</div>'
      );
    }

    appRoot.innerHTML =
      '<div class="return-bar"><a href="' + backUrl + '" data-nav><i class="bi bi-arrow-left"></i> Quay lại</a></div>' +
      '<article class="about-article">' +
        '<header class="about-article-heading">' +
          '<img class="about-article-author-avatar" src="' + escapeHtml(asset(article.authorAvatar)) + '" alt="">' +
          '<div>' +
            '<p class="article-card-meta"><strong>' + escapeHtml(article.author) + '</strong> <span>' + escapeHtml(article.relativeTime) + ' &bull; ' + escapeHtml(article.dateDisplay) + '</span></p>' +
            '<h1>' + escapeHtml(article.title) + '</h1>' +
          '</div>' +
        '</header>' +
        '<img class="article-cover" src="' + escapeHtml(asset(article.image)) + '" alt="' + escapeHtml(article.title) + '">' +
        '<div class="post-rich-content">' + article.contentHtml + '</div>' +
        '<section class="post-comments">' +
          '<h2>Bình luận (' + article.comments.length + ')</h2>' +
          '<div class="post-comment-list" id="comment-list">' +
            (article.comments.length
              ? article.comments.map(renderCommentItem).join('')
              : '<p style="color:var(--muted);margin:0;">Chưa có bình luận nào. Hãy là người đầu tiên thảo luận!</p>') +
          '</div>' +
          (state.user
            ? '<form class="comment-form" id="comment-form">' +
                '<textarea id="comment-content" maxlength="400" placeholder="Nhập bình luận của bạn (2-400 ký tự)..." required></textarea>' +
                '<div><button class="button button-secondary" type="submit"><i class="bi bi-send"></i> Gửi bình luận</button></div>' +
              '</form>'
            : '<p style="color:var(--muted);">Vui lòng <a href="/dang-nhap" data-nav style="color:var(--ice-700);font-weight:700;">đăng nhập</a> để gửi bình luận.</p>') +
        '</section>' +
      '</article>';

    var form = document.getElementById('comment-form');
    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var textarea = document.getElementById('comment-content');
        try {
          var res = await api('/api/articles/' + encodeURIComponent(slug) + '/comments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: textarea.value.trim() })
          });
          showToast('Đã đăng bình luận!', 'success');
          textarea.value = '';
          renderArticleDetail(slug);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  async function renderGiftcodes() {
    var cfg = state.config;
    document.title = 'Giftcode miễn phí | ' + cfg.brand.name;
    var data = await api('/api/giftcodes');

    appRoot.innerHTML =
      '<div class="giftcode-page">' +
        '<h1 class="page-section-title">GIFTCODE FREE</h1>' +
        '<div class="surface-card giftcode-redeem-box">' +
          '<div>' +
            '<strong>Nhập Giftcode nhận quà ngay</strong>' +
            '<div style="color:var(--muted);font-size:13px;">' +
              (state.user
                ? 'Đang chọn nhân vật: <strong>' + escapeHtml(state.user.characterName) + '</strong> (' + escapeHtml(state.user.planet) + ')'
                : 'Đăng nhập tài khoản để đổi Giftcode trực tiếp trên web hoặc bấm mã để sao chép.') +
            '</div>' +
          '</div>' +
          '<form class="giftcode-redeem-form" id="redeem-form">' +
            '<input type="text" id="redeem-code-input" placeholder="Nhập mã (vd: nangcap, thoivang)" required>' +
            '<button class="button button-primary" type="submit"><i class="bi bi-gift"></i> Nhận quà</button>' +
          '</form>' +
        '</div>' +
        '<div class="giftcode-panel">' +
          data.items.map(function (g) {
            return (
              '<article class="giftcode-post">' +
                '<header class="giftcode-post-header">' +
                  '<img class="giftcode-avatar" src="' + escapeHtml(asset(g.authorAvatar)) + '" alt="" width="44" height="44">' +
                  '<div>' +
                    '<div class="giftcode-author">' + escapeHtml(g.author) + '</div>' +
                    '<div class="giftcode-meta">' + escapeHtml(g.timeAgo) + '</div>' +
                  '</div>' +
                  '<div class="giftcode-actions">' +
                    (g.redeemed ? '<span class="giftcode-status-pill"><i class="bi bi-check-circle-fill"></i> Đã nhận</span>' : '') +
                    '<button type="button" class="giftcode-code" data-copy="' + escapeHtml(g.code) + '" title="Bấm để sao chép mã">' +
                      '<span>' + escapeHtml(g.code) + '</span>' +
                      '<i class="bi bi-clipboard"></i>' +
                    '</button>' +
                  '</div>' +
                '</header>' +
                '<div class="giftcode-post-content">' +
                  '<p class="giftcode-desc">' + escapeHtml(g.description) + '</p>' +
                  '<div class="giftcode-item-list">' +
                    g.items.map(function (item) {
                      return '<div class="giftcode-item"><img class="giftcode-item-icon" src="' + escapeHtml(asset(item.icon)) + '" alt=""><span>' + escapeHtml(item.name) + ' ' + escapeHtml(item.qty) + '</span></div>';
                    }).join('') +
                  '</div>' +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>' +
      '</div>';

    appRoot.querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var code = btn.dataset.copy;
        document.getElementById('redeem-code-input').value = code;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).catch(function () {});
        }
        showToast('Đã sao chép mã Giftcode: ' + code, 'success');
      });
    });

    document.getElementById('redeem-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var code = document.getElementById('redeem-code-input').value.trim();
      try {
        var res = await api('/api/giftcodes/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: code })
        });
        state.user = res.user;
        renderAccountHeader();
        showToast(res.message, 'success');
        renderGiftcodes();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  async function renderRankings(searchParams) {
    var cfg = state.config;
    document.title = 'Bảng xếp hạng | ' + cfg.brand.name;
    var q = searchParams.get('q') || '';
    var data = await api('/api/rankings?q=' + encodeURIComponent(q));

    appRoot.innerHTML =
      '<div class="ranking-page">' +
        '<div class="filter-toolbar">' +
          '<h1 class="page-section-title" style="margin:0;">BẢNG XẾP HẠNG</h1>' +
          '<form class="search-input-wrap" id="rank-search-form">' +
            '<i class="bi bi-search"></i>' +
            '<input type="search" id="rank-search-input" value="' + escapeHtml(q) + '" placeholder="Tìm tên nhân vật...">' +
          '</form>' +
        '</div>' +
        data.boards.map(function (board) {
          return (
            '<section class="bxh-box">' +
              '<h2>' + escapeHtml(board.title) + '</h2>' +
              '<p class="ranking-note">' + escapeHtml(board.note) + '</p>' +
              '<div class="ranking-table-wrap">' +
                '<table class="ranking-table">' +
                  '<thead><tr><th>TOP</th><th>Avatar</th><th>Tên nhân vật</th><th>' + escapeHtml(board.scoreLabel) + '</th><th>Phần thưởng</th></tr></thead>' +
                  '<tbody>' +
                    (board.entries.length
                      ? board.entries.map(function (row) {
                          var posClass = row.rank <= 3 ? ' ranking-position-' + row.rank : '';
                          return (
                            '<tr>' +
                              '<td class="ranking-position' + posClass + '">#' + row.rank + '</td>' +
                              '<td class="ranking-avatar"><img src="' + escapeHtml(asset(row.avatar)) + '" alt="' + escapeHtml(row.name) + '"></td>' +
                              '<td><span class="ranking-character-name">' + escapeHtml(row.name) + '</span><span class="ranking-character-planet">' + escapeHtml(row.planet) + '</span></td>' +
                              '<td class="ranking-score">' + escapeHtml(row.score) + '</td>' +
                              '<td class="ranking-reward-cell"><div class="ranking-reward-grid">' +
                                row.rewards.map(function (rw) {
                                  return '<span class="ranking-reward-item" title="' + escapeHtml(rw.name) + '"><img class="ranking-reward-icon" src="' + escapeHtml(asset(rw.icon)) + '" alt=""><span>' + escapeHtml(rw.qty) + '</span></span>';
                                }).join('') +
                              '</div></td>' +
                            '</tr>'
                          );
                        }).join('')
                      : '<tr><td colspan="5" style="padding:20px;color:var(--muted);">Không có nhân vật nào khớp từ khóa.</td></tr>') +
                  '</tbody>' +
                '</table>' +
              '</div>' +
            '</section>'
          );
        }).join('') +
      '</div>';

    document.getElementById('rank-search-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var val = document.getElementById('rank-search-input').value.trim();
      navigateTo('/bang-xep-hang' + (val ? '?q=' + encodeURIComponent(val) : ''));
    });
  }

  async function renderFeedback() {
    var cfg = state.config;
    document.title = 'Góp ý máy chủ | ' + cfg.brand.name;
    var data = await api('/api/feedback');

    appRoot.innerHTML =
      '<div>' +
        '<h1 class="page-section-title">Góp ý & Báo lỗi</h1>' +
        '<div class="feedback-layout">' +
          '<section class="surface-card feedback-card">' +
            '<h2 style="margin-top:0;font-size:18px;">Gửi góp ý mới</h2>' +
            '<form class="feedback-form" id="feedback-form">' +
              '<label class="form-field">' +
                '<span>Chuyên mục</span>' +
                '<select id="fb-category">' +
                  '<option value="Đề xuất tính năng">Đề xuất tính năng</option>' +
                  '<option value="Báo lỗi">Báo lỗi game / web</option>' +
                  '<option value="Cân bằng sức mạnh">Cân bằng sức mạnh</option>' +
                  '<option value="Hỗ trợ tài khoản">Hỗ trợ tài khoản</option>' +
                '</select>' +
              '</label>' +
              (!state.user
                ? '<label class="form-field"><span>Tên nhân vật (tùy chọn)</span><input type="text" id="fb-author" maxlength="30" placeholder="VD: DragonSky"></label>'
                : '') +
              '<label class="form-field"><span>Tiêu đề</span><input type="text" id="fb-title" minlength="4" maxlength="100" placeholder="Tóm tắt ngắn gọn góp ý..." required></label>' +
              '<label class="form-field"><span>Nội dung chi tiết</span><textarea id="fb-content" minlength="10" maxlength="1000" placeholder="Mô tả chi tiết để Admin xử lý nhanh hơn..." required></textarea></label>' +
              '<button class="button button-secondary" type="submit"><i class="bi bi-send"></i> Gửi góp ý</button>' +
            '</form>' +
          '</section>' +
          '<section class="feedback-list">' +
            data.items.map(function (fb) {
              var isDone = fb.status !== 'Đang tiếp nhận';
              return (
                '<article class="surface-card feedback-item">' +
                  '<div class="feedback-item-head">' +
                    '<strong>' + escapeHtml(fb.title) + '</strong>' +
                    '<span class="feedback-badge' + (isDone ? ' is-done' : '') + '">' + escapeHtml(fb.status) + '</span>' +
                  '</div>' +
                  '<div style="font-size:12px;color:var(--muted);margin-bottom:6px;">' +
                    escapeHtml(fb.category) + ' &bull; ' + escapeHtml(fb.author) +
                  '</div>' +
                  '<div style="font-size:14px;">' + escapeHtml(fb.content) + '</div>' +
                  (fb.reply ? '<div class="feedback-reply"><strong>Admin:</strong> ' + escapeHtml(fb.reply) + '</div>' : '') +
                '</article>'
              );
            }).join('') +
          '</section>' +
        '</div>' +
      '</div>';

    document.getElementById('feedback-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var authorEl = document.getElementById('fb-author');
      try {
        var res = await api('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: document.getElementById('fb-category').value,
            author: authorEl ? authorEl.value.trim() : '',
            title: document.getElementById('fb-title').value.trim(),
            content: document.getElementById('fb-content').value.trim()
          })
        });
        showToast(res.message, 'success');
        renderFeedback();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  function renderAuth() {
    var cfg = state.config;
    if (state.user) {
      var u = state.user;
      document.title = 'Tài khoản ' + u.characterName + ' | ' + cfg.brand.name;
      appRoot.innerHTML =
        '<section class="auth-container" style="max-width:640px;">' +
          '<div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">' +
            '<img src="' + escapeHtml(asset(u.avatar)) + '" alt="" width="56" height="56" style="border-radius:50%;border:2px solid var(--line);">' +
            '<div>' +
              '<span class="eyebrow">Hồ sơ chiến binh</span>' +
              '<h1 style="margin:2px 0 0;">' + escapeHtml(u.characterName) + '</h1>' +
              '<div style="color:var(--muted);font-size:13px;">Tài khoản: @' + escapeHtml(u.username) + ' &bull; Hành tinh: ' + escapeHtml(u.planet) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="account-overview-grid">' +
            '<div class="stat-tile"><small>Sức mạnh</small><strong>' + escapeHtml(u.power) + '</strong></div>' +
            '<div class="stat-tile"><small>Thỏi vàng / Ngọc</small><strong>' + formatNumber(u.goldBars) + ' TV / ' + formatNumber(u.gems) + ' Ngọc</strong></div>' +
          '</div>' +
          '<div class="stat-tile" style="margin-bottom:18px;">' +
            '<small>Giftcode đã nhận (' + u.redeemedCodes.length + ')</small>' +
            '<div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;">' +
              (u.redeemedCodes.length
                ? u.redeemedCodes.map(function (c) { return '<span class="giftcode-status-pill">' + escapeHtml(c) + '</span>'; }).join('')
                : '<span style="color:var(--muted);font-size:13px;">Chưa nhận giftcode nào.</span>') +
            '</div>' +
          '</div>' +
          '<h2 style="font-size:17px;margin:0 0 10px;">Đổi mật khẩu</h2>' +
          '<form id="change-pw-form">' +
            '<label class="form-field"><span>Mật khẩu hiện tại</span><input type="password" id="old-pw" required></label>' +
            '<label class="form-field"><span>Mật khẩu mới (tối thiểu 6 ký tự)</span><input type="password" id="new-pw" minlength="6" required></label>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
              '<button class="button button-secondary" type="submit">Cập nhật mật khẩu</button>' +
              '<button class="button button-outline-dark" type="button" id="account-logout-btn">Đăng xuất</button>' +
            '</div>' +
          '</form>' +
        '</section>';

      document.getElementById('change-pw-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        try {
          var res = await api('/api/auth/password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              oldPassword: document.getElementById('old-pw').value,
              newPassword: document.getElementById('new-pw').value
            })
          });
          showToast(res.message, 'success');
          e.target.reset();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });

      document.getElementById('account-logout-btn').addEventListener('click', async function () {
        await api('/api/auth/logout', { method: 'POST' });
        state.user = null;
        renderAccountHeader();
        showToast('Đã đăng xuất.', 'success');
        renderAuth();
      });
      return;
    }

    document.title = 'Đăng nhập | ' + cfg.brand.name;
    var mode = 'login';

    function drawAuthForm() {
      appRoot.innerHTML =
        '<section class="auth-container">' +
          '<div class="auth-tabs">' +
            '<button type="button" class="auth-tab' + (mode === 'login' ? ' is-active' : '') + '" data-mode="login">Đăng nhập</button>' +
            '<button type="button" class="auth-tab' + (mode === 'register' ? ' is-active' : '') + '" data-mode="register">Đăng ký mới</button>' +
          '</div>' +
          '<span class="eyebrow">' + (mode === 'login' ? 'Chào mừng trở lại' : 'Tạo nhân vật mới') + '</span>' +
          '<h1>' + (mode === 'login' ? 'Đăng nhập ' + escapeHtml(cfg.brand.name) : 'Đăng ký ' + escapeHtml(cfg.brand.name)) + '</h1>' +
          '<p class="auth-description">' + (mode === 'login' ? 'Đăng nhập để quản lý tài khoản và nhận Giftcode.' : 'Tạo tài khoản và chọn hành tinh khởi đầu của bạn.') + '</p>' +
          '<form id="auth-form">' +
            '<label class="form-field"><span>Tài khoản</span><input type="text" id="auth-username" minlength="4" maxlength="25" placeholder="vd: chienbinh" required></label>' +
            (mode === 'register'
              ? '<label class="form-field"><span>Tên nhân vật</span><input type="text" id="auth-char" maxlength="20" placeholder="Tên hiển thị trong game" required></label>' +
                '<label class="form-field"><span>Hành tinh khởi đầu</span><select id="auth-planet"><option value="Trái Đất">Trái Đất</option><option value="Namếc">Namếc</option><option value="Xayda">Xayda</option></select></label>'
              : '') +
            '<label class="form-field"><span>Mật khẩu</span><span class="password-field"><input type="password" id="auth-password" minlength="6" required><button type="button" class="toggle-password" id="toggle-pw" aria-label="Hiện mật khẩu"><i class="bi bi-eye"></i></button></span></label>' +
            '<button class="button button-secondary" type="submit"><i class="bi bi-box-arrow-in-right"></i> ' + (mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản') + '</button>' +
          '</form>' +
          (mode === 'login'
            ? '<div class="demo-login-box"><span>Tài khoản thử: <code>chienbinh</code> / <code>123456</code></span><button type="button" class="button button-primary" style="min-height:32px;padding:5px 12px;font-size:12px;" id="quick-demo-login">Dùng thử ngay</button></div>'
            : '') +
          '<p class="auth-note"><i class="bi bi-shield-check"></i> Không chia sẻ mật khẩu hoặc mã xác thực với bất kỳ ai.</p>' +
        '</section>';

      appRoot.querySelectorAll('.auth-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
          mode = tab.dataset.mode;
          drawAuthForm();
        });
      });

      var pwBtn = document.getElementById('toggle-pw');
      var pwInput = document.getElementById('auth-password');
      pwBtn.addEventListener('click', function () {
        var hidden = pwInput.type === 'password';
        pwInput.type = hidden ? 'text' : 'password';
        pwBtn.firstChild.className = hidden ? 'bi bi-eye-slash' : 'bi bi-eye';
      });

      var quickBtn = document.getElementById('quick-demo-login');
      if (quickBtn) {
        quickBtn.addEventListener('click', function () {
          document.getElementById('auth-username').value = 'chienbinh';
          document.getElementById('auth-password').value = '123456';
          document.getElementById('auth-form').dispatchEvent(new Event('submit', { cancelable: true }));
        });
      }

      document.getElementById('auth-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        var endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
        var payload = {
          username: document.getElementById('auth-username').value.trim().toLowerCase(),
          password: document.getElementById('auth-password').value
        };
        if (mode === 'register') {
          payload.characterName = document.getElementById('auth-char').value.trim();
          payload.planet = document.getElementById('auth-planet').value;
        }
        try {
          var res = await api(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          state.user = res.user;
          renderAccountHeader();
          showToast(res.message, 'success');
          renderAuth();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    drawAuthForm();
  }

  function renderPlayWebGL() {
    var cfg = state.config;
    document.title = 'Chơi ' + cfg.brand.name + ' trên web | ' + cfg.brand.name;

    appRoot.innerHTML =
      '<div>' +
        '<h1 class="page-section-title">Chơi ' + escapeHtml(cfg.brand.name) + ' trực tiếp trên Web</h1>' +
        '<div class="game-card" id="game-card">' +
          '<canvas id="game-canvas" width="960" height="540" tabindex="0"></canvas>' +
          '<div class="game-footer-bar">' +
            '<div style="display:flex;align-items:center;gap:10px;">' +
              '<img src="' + escapeHtml(asset(cfg.brand.favicon)) + '" alt="" width="24" height="24">' +
              '<strong>' + escapeHtml(cfg.brand.name) + ' WebGL Preview • Đảo Băng</strong>' +
            '</div>' +
            '<div style="display:flex;gap:8px;align-items:center;">' +
              '<button type="button" class="button button-outline" style="min-height:32px;padding:4px 10px;font-size:12.5px;" id="toggle-vpad"><i class="bi bi-keyboard"></i> Phím ảo</button>' +
              '<button type="button" class="button button-primary" style="min-height:32px;padding:4px 12px;font-size:12.5px;" id="btn-fullscreen"><i class="bi bi-arrows-fullscreen"></i> Toàn màn hình</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="virtual-pad" hidden style="margin-top:12px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="button button-outline-dark" data-vkey="ArrowLeft">◀ Trái</button>' +
          '<button type="button" class="button button-outline-dark" data-vkey="ArrowUp">▲ Bay lên</button>' +
          '<button type="button" class="button button-outline-dark" data-vkey="ArrowRight">▶ Phải</button>' +
          '<button type="button" class="button button-primary" data-vkey="Space">⚡ Chưởng Ki</button>' +
        '</div>' +
        '<p class="game-controls-hint">Dùng phím mũi tên / WASD để di chuyển &amp; bay, nhấn <strong>Space</strong> để bắn chưởng thu thập Ngọc Rồng trên bầu trời Đảo Băng!</p>' +
      '</div>';

    var canvas = document.getElementById('game-canvas');
    var ctx = canvas.getContext('2d');
    var keys = {};
    var player = { x: 180, y: 380, vx: 0, vy: 0, dir: 1, power: 1500000, ki: 100 };
    var orbs = [];
    var blasts = [];
    var stars = Array.from({ length: 10 }, function (_, i) {
      return { x: 260 + ((i * 137) % 640), y: 90 + ((i * 89) % 310), star: (i % 7) + 1, bob: i };
    });
    var rafId = 0;
    var tick = 0;

    function spawnBlast() {
      blasts.push({ x: player.x + player.dir * 26, y: player.y - 16, vx: player.dir * 9, life: 55 });
    }

    function onKeyDown(e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) !== -1 && document.activeElement === canvas) {
        e.preventDefault();
      }
      keys[e.code] = true;
      if (e.code === 'Space' && document.activeElement === canvas) spawnBlast();
    }
    function onKeyUp(e) {
      keys[e.code] = false;
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    var vpad = document.getElementById('virtual-pad');
    document.getElementById('toggle-vpad').addEventListener('click', function () {
      vpad.hidden = !vpad.hidden;
    });
    vpad.querySelectorAll('[data-vkey]').forEach(function (b) {
      var k = b.dataset.vkey;
      b.addEventListener('mousedown', function () {
        keys[k] = true;
        if (k === 'Space') spawnBlast();
      });
      b.addEventListener('mouseup', function () { keys[k] = false; });
      b.addEventListener('mouseleave', function () { keys[k] = false; });
      b.addEventListener('touchstart', function (ev) {
        ev.preventDefault();
        keys[k] = true;
        if (k === 'Space') spawnBlast();
      });
      b.addEventListener('touchend', function () { keys[k] = false; });
    });

    document.getElementById('btn-fullscreen').addEventListener('click', function () {
      var card = document.getElementById('game-card');
      if (card.requestFullscreen) card.requestFullscreen();
    });

    function frame() {
      tick += 0.04;
      if (keys.ArrowLeft || keys.KeyA) { player.vx = -4.2; player.dir = -1; }
      else if (keys.ArrowRight || keys.KeyD) { player.vx = 4.2; player.dir = 1; }
      else { player.vx *= 0.82; }

      if (keys.ArrowUp || keys.KeyW) { player.vy = -4.0; }
      else { player.vy = Math.min(player.vy + 0.25, 5.5); }

      player.x = Math.max(30, Math.min(canvas.width - 30, player.x + player.vx));
      player.y = Math.max(55, Math.min(430, player.y + player.vy));

      // Background sky & snowy peaks
      var sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
      sky.addColorStop(0, '#0f4c75');
      sky.addColorStop(0.58, '#4db5e6');
      sky.addColorStop(1, '#dcf3fc');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Mountains
      ctx.fillStyle = '#8ccbe8';
      ctx.beginPath();
      ctx.moveTo(0, 440); ctx.lineTo(180, 260); ctx.lineTo(360, 440);
      ctx.lineTo(540, 220); ctx.lineTo(740, 440); ctx.lineTo(890, 280); ctx.lineTo(960, 440);
      ctx.closePath();
      ctx.fill();

      // Drifting clouds
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (var c = 0; c < 4; c++) {
        var cx = ((c * 260 + tick * 18) % 1080) - 60;
        var cy = 70 + (c % 2) * 45;
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.arc(cx + 22, cy - 6, 26, 0, Math.PI * 2);
        ctx.arc(cx + 46, cy, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // Snowy ground
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 430, canvas.width, 110);
      ctx.fillStyle = '#bfe6f7';
      ctx.fillRect(0, 430, canvas.width, 10);

      // Snowy pine trees
      [90, 430, 810].forEach(function (tx) {
        ctx.fillStyle = '#1b6f93';
        ctx.beginPath();
        ctx.moveTo(tx, 365); ctx.lineTo(tx - 24, 430); ctx.lineTo(tx + 24, 430);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#eaf8ff';
        ctx.beginPath();
        ctx.moveTo(tx, 365); ctx.lineTo(tx - 11, 395); ctx.lineTo(tx + 11, 395);
        ctx.closePath();
        ctx.fill();
      });

      // Dragon Balls
      stars.forEach(function (s) {
        var sy = s.y + Math.sin(tick + s.bob) * 7;
        var dx = player.x - s.x;
        var dy = (player.y - 18) - sy;
        if (dx * dx + dy * dy < 34 * 34) {
          player.power += 250000;
          s.x = 80 + Math.random() * 800;
          s.y = 90 + Math.random() * 290;
          orbs.push({ x: player.x, y: player.y - 30, life: 28, txt: '+250K SM' });
        }
        ctx.beginPath();
        ctx.arc(s.x, sy, 14, 0, Math.PI * 2);
        ctx.fillStyle = '#ffb703';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#8f3d00';
        ctx.stroke();
        ctx.fillStyle = '#d92b2b';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(s.star + '★', s.x, sy + 4);
      });

      // Energy Blasts
      blasts = blasts.filter(function (b) { return b.life > 0; });
      blasts.forEach(function (b) {
        b.x += b.vx;
        b.life -= 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(130, 235, 255, 0.9)';
        ctx.fill();
      });

      // Floating text
      orbs = orbs.filter(function (o) { return o.life > 0; });
      orbs.forEach(function (o) {
        o.y -= 1;
        o.life -= 1;
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(o.txt, o.x, o.y);
      });

      // Chibi Warrior
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.scale(player.dir, 1);
      // Aura
      ctx.beginPath();
      ctx.arc(0, -18, 28 + Math.sin(tick * 3) * 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(72, 202, 228, 0.25)';
      ctx.fill();
      // Body
      ctx.fillStyle = '#155f86';
      ctx.fillRect(-10, -24, 20, 24);
      // Head
      ctx.beginPath();
      ctx.arc(0, -34, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe0bd';
      ctx.fill();
      // Spiky ice hair
      ctx.fillStyle = '#3bc9db';
      ctx.beginPath();
      ctx.moveTo(-14, -36); ctx.lineTo(-8, -54); ctx.lineTo(-1, -44);
      ctx.lineTo(6, -56); ctx.lineTo(13, -38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // HUD
      ctx.fillStyle = 'rgba(18, 59, 89, 0.78)';
      ctx.fillRect(14, 14, 240, 56);
      ctx.fillStyle = '#ffd17b';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText((state.user ? state.user.characterName : 'Chiến Binh'), 26, 36);
      ctx.fillStyle = '#fff';
      ctx.font = '13px sans-serif';
      ctx.fillText('Sức mạnh: ' + formatNumber(player.power), 26, 56);

      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);

    state.cleanupView = function () {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }

  function renderDownloads(searchParams) {
    var cfg = state.config;
    var selected = searchParams.get('platform') || '';
    document.title = 'Tải game ' + cfg.brand.name + ' | ' + cfg.brand.name;

    appRoot.innerHTML =
      '<div>' +
        '<h1 class="page-section-title">Tải game ' + escapeHtml(cfg.brand.name) + '</h1>' +
        '<div class="platform-grid">' +
          cfg.downloads.map(function (dl) {
            var highlight = selected === dl.id ? ' style="border-color:var(--ice-700);box-shadow:0 10px 28px rgba(8,127,174,0.16);"' : '';
            return (
              '<article class="surface-card platform-card"' + highlight + '>' +
                '<div class="platform-card-head">' +
                  '<div class="platform-icon-box"><i class="bi ' + escapeHtml(dl.icon) + '"></i></div>' +
                  '<div>' +
                    '<strong style="font-size:17px;">' + escapeHtml(dl.name) + '</strong>' +
                    '<div style="color:var(--muted);font-size:12.5px;">Phiên bản ' + escapeHtml(dl.version) + ' • ' + escapeHtml(dl.size) + ' • ' + escapeHtml(dl.updatedAt) + '</div>' +
                  '</div>' +
                '</div>' +
                '<p style="margin:4px 0;font-size:14px;">' + escapeHtml(dl.notes) + '</p>' +
                '<div style="color:var(--muted);font-size:12.5px;">Yêu cầu: ' + escapeHtml(dl.requirements) + '</div>' +
                '<div style="margin-top:auto;padding-top:8px;">' +
                  (dl.id === 'iphone'
                    ? '<a class="button button-primary" href="/iphone" data-nav><i class="bi bi-apple"></i> Xem hướng dẫn iPhone</a>'
                    : '<button type="button" class="button button-primary" data-dl-file="' + escapeHtml(dl.fileName) + '"><i class="bi bi-download"></i> Tải ' + escapeHtml(dl.fileName) + '</button>') +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>' +
      '</div>';

    appRoot.querySelectorAll('[data-dl-file]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        showToast('Đang chuẩn bị gói cài đặt mẫu: ' + btn.dataset.dlFile + ' (bạn có thể gắn link APK/ZIP thật trong config/site.config.json)', 'success');
      });
    });
  }

  function renderIphone() {
    var cfg = state.config;
    document.title = 'Cài đặt ' + cfg.brand.name + ' trên iPhone | ' + cfg.brand.name;

    appRoot.innerHTML =
      '<div>' +
        '<h1 class="page-section-title">Cài đặt ' + escapeHtml(cfg.brand.name) + ' trên iPhone</h1>' +
        '<article class="about-article">' +
          '<p style="margin:0 0 20px;">' +
            '<button type="button" class="button button-primary" id="dl-ipa-btn" style="min-height:50px;padding:12px 24px;font-size:16px;">' +
              '<i class="bi bi-apple"></i> Tải tệp cài đặt (.ipa)' +
            '</button>' +
          '</p>' +
          '<div class="post-rich-content">' +
            '<h3>Các bước cài đặt nhanh</h3>' +
            '<ol>' +
              '<li>Tải tệp cài đặt <strong>.ipa</strong> về iPhone hoặc máy tính.</li>' +
              '<li>Ký chứng chỉ bằng chứng chỉ cá nhân, ESign, Scarlet hoặc công cụ AltStore / Sideloadly.</li>' +
              '<li>Vào <strong>Cài đặt → Quyền riêng tư &amp; Bảo mật → Chế độ nhà phát triển</strong> và bật lên trước khi mở game.</li>' +
              '<li>Tin cậy nhà phát triển trong mục <strong>Quản lý VPN &amp; Thiết bị</strong> nếu được yêu cầu.</li>' +
            '</ol>' +
          '</div>' +
        '</article>' +
      '</div>';

    document.getElementById('dl-ipa-btn').addEventListener('click', function () {
      showToast('Đã sẵn sàng tải tệp NRO-Sky.ipa (gắn link IPA thật trong config/site.config.json)', 'success');
    });
  }

  function renderVps() {
    var cfg = state.config;
    document.title = 'VPS ' + cfg.brand.name + ' | ' + cfg.brand.name;

    appRoot.innerHTML =
      '<div>' +
        '<h1 class="page-section-title">VPS ' + escapeHtml(cfg.brand.name) + '</h1>' +
        '<article class="about-article">' +
          '<div class="post-rich-content">' +
            '<p>Bạn muốn nhân vật tiếp tục luyện quái, nhặt vật phẩm mà không cần mở máy tính liên tục? VPS treo game giúp duy trì môi trường chạy game 24/7 trên máy chủ từ xa ổn định và tiết kiệm điện.</p>' +
            '<h3>Công cụ ' + escapeHtml(cfg.brand.name) + ' Manager đi kèm</h3>' +
            '<ul>' +
              '<li><strong>Quản lý nhiều tài khoản</strong>: Theo dõi trạng thái tài khoản, nhân vật, hành tinh và khu vực đang hoạt động trên một bảng điều khiển.</li>' +
              '<li><strong>Mở hoặc đóng nhanh</strong>: Khởi động hàng loạt cửa sổ theo tab gọn nhẹ.</li>' +
              '<li><strong>Điều chỉnh cửa sổ</strong>: Tùy chỉnh kích thước màn hình và tốc độ khung hình tiết kiệm CPU.</li>' +
              '<li><strong>Thao tác hỗ trợ</strong>: Tự đăng nhập lại khi bảo trì xong, tự hồi sinh, di chuyển nhanh đến NPC hoặc khu vực săn Boss.</li>' +
            '</ul>' +
            '<p><em>Liên hệ Admin trong nhóm Zalo để được tư vấn cấu hình VPS phù hợp số lượng tài khoản của bạn.</em></p>' +
          '</div>' +
        '</article>' +
      '</div>';
  }

  // ---- Router ----
  async function renderRoute(fullUrl) {
    if (typeof state.cleanupView === 'function') {
      state.cleanupView();
      state.cleanupView = null;
    }

    var parsed = new URL(fullUrl, location.origin);
    var path = parsed.pathname.replace(/\/+$/, '') || '/';
    updateActiveNav(path, parsed.pathname + parsed.search);

    if (navMenu && navMenu.classList.contains('is-open')) {
      navMenu.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    }

    try {
      if (path === '/') await renderHome();
      else if (path === '/forum' || path === '/tin-tuc') await renderForum(parsed.searchParams);
      else if (path === '/gioi-thieu') await renderGuides();
      else if (path.indexOf('/bai-viet/') === 0) await renderArticleDetail(path.slice('/bai-viet/'.length));
      else if (path === '/giftcode') await renderGiftcodes();
      else if (path === '/bang-xep-hang') await renderRankings(parsed.searchParams);
      else if (path === '/users/feedback' || path === '/gop-y') await renderFeedback();
      else if (path === '/dang-nhap' || path === '/login' || path === '/tai-khoan') renderAuth();
      else if (path === '/choi-ngay' || path === '/game' || path === '/game/index') renderPlayWebGL();
      else if (path === '/tai-game') renderDownloads(parsed.searchParams);
      else if (path === '/iphone') renderIphone();
      else if (path === '/vps') renderVps();
      else {
        appRoot.innerHTML = '<div class="surface-card" style="padding:36px;text-align:center;"><h1>404 - Trang không tồn tại</h1><p><a class="button button-primary" href="/" data-nav>Về trang chủ</a></p></div>';
      }
    } catch (err) {
      appRoot.innerHTML = '<div class="surface-card" style="padding:32px;text-align:center;"><h2>Không tải được dữ liệu</h2><p style="color:var(--muted);">' + escapeHtml(err.message) + '</p></div>';
    }
  }

  function navigateTo(url) {
    if (isStaticMode()) {
      var targetHash = '#' + url;
      if (location.hash !== targetHash) {
        location.hash = targetHash;
      } else {
        renderRoute(url);
      }
    } else {
      if (location.pathname + location.search !== url) {
        window.history.pushState({}, '', url);
      }
      renderRoute(url);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[data-nav]');
    if (!link) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    var target = link.dataset.route || link.getAttribute('href').replace(/^#/, '');
    navigateTo(target);
  });

  window.addEventListener('popstate', function () {
    if (!isStaticMode()) renderRoute(currentRouteUrl());
  });
  window.addEventListener('hashchange', function () {
    if (isStaticMode()) renderRoute(currentRouteUrl());
  });

  if (navToggle && navMenu) {
    navToggle.addEventListener('click', function () {
      var open = !navMenu.classList.contains('is-open');
      navMenu.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  async function boot() {
    try {
      if (isStaticMode()) {
        document.querySelectorAll('a[data-nav]').forEach(function (a) {
          var raw = a.getAttribute('href');
          if (raw && raw.charAt(0) === '/') {
            a.dataset.route = raw;
            a.setAttribute('href', '#' + raw);
          }
        });
      }
      var results = await Promise.all([api('/api/config'), api('/api/auth/me')]);
      applyConfig(results[0]);
      state.user = results[1].user || null;
      renderAccountHeader();
      await renderRoute(currentRouteUrl());
    } catch (err) {
      appRoot.innerHTML = '<div class="surface-card" style="padding:32px;text-align:center;"><h2>Không thể khởi tạo trang</h2><p>' + escapeHtml(err.message) + '</p></div>';
    }
  }

  boot();
})();
