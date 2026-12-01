(function () {
  var appRoot = document.getElementById('app-root');
  var accountEl = document.getElementById('site-account');
  var navLinks = Array.from(document.querySelectorAll('#site-navigation a[data-nav]'));
  var toastContainer = document.getElementById('toast-container');

  var state = {
    config: null,
    user: null,
    cleanupView: null,
    activeNavOverride: ''
  };

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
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
      toast.style.opacity = '0';
      toast.style.transition = 'opacity .25s ease';
      setTimeout(function () { toast.remove(); }, 260);
    }, 3200);
  }

  function isStaticMode() {
    return !!(window.NroEnv && window.NroEnv.isStatic);
  }

  function asset(p) {
    if (!p) return '';
    return window.NroEnv ? window.NroEnv.assetUrl(p) : p;
  }

  function navHref(route) {
    if (!route) return isStaticMode() ? '#/' : '/';
    if (isStaticMode() && route.charAt(0) === '/') {
      return '#' + route;
    }
    return route;
  }

  function rewriteContentAssets(html) {
    return String(html || '')
      .replace(/(src|href)=(["'])\/images\//gi, function (_m, attr, q) {
        return attr + '=' + q + escapeHtml(asset('/images/'));
      })
      .replace(/<a\b([^>]*?)href=(["'])https?:\/\/nrobang\.xyz(\/[^"']*)\2([^>]*)>/gi, function (full, before, q, routePath, after) {
        if (routePath.indexOf('/download.php') === 0) {
          return '<a' + before + 'href=' + q + 'https://nrobang.xyz' + routePath + q + ' target="_blank" rel="noopener noreferrer"' + after + '>';
        }
        return '<a' + before + 'href=' + q + escapeHtml(navHref(routePath)) + q + ' data-nav data-route="' + escapeHtml(routePath) + '"' + after + '>';
      });
  }

  async function api(url, opts) {
    return window.NroEnv.apiFetch(url, opts);
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString('en-US');
  }

  function applyConfig(cfg) {
    state.config = cfg;
    if (cfg.theme) {
      var r = document.documentElement.style;
      if (cfg.theme.accentDark) r.setProperty('--purple-800', cfg.theme.accentDark);
      if (cfg.theme.accentPrimary) r.setProperty('--purple-700', cfg.theme.accentPrimary);
      if (cfg.theme.gold) r.setProperty('--gold', cfg.theme.gold);
    }

    var ageEl = document.getElementById('age-notice-text');
    if (ageEl && cfg.brand && cfg.brand.ageNotice) ageEl.textContent = cfg.brand.ageNotice;
    var brandImg = document.getElementById('brand-logo-img');
    if (brandImg && cfg.brand && cfg.brand.logo) {
      brandImg.src = asset(cfg.brand.logo);
      brandImg.alt = cfg.brand.name;
    }
    var footerImg = document.getElementById('footer-logo-img');
    if (footerImg && cfg.brand && cfg.brand.logo) {
      footerImg.src = asset(cfg.brand.logo);
      footerImg.alt = cfg.brand.name;
    }
    var footerDesc = document.getElementById('footer-desc');
    if (footerDesc && cfg.brand && cfg.brand.tagline) footerDesc.textContent = cfg.brand.tagline;
    var footerZalo = document.getElementById('footer-zalo-link');
    if (footerZalo && cfg.links && cfg.links.zalo) footerZalo.href = cfg.links.zalo;
    var footerCopy = document.getElementById('footer-copyright');
    if (footerCopy && cfg.brand && cfg.brand.copyright) footerCopy.textContent = cfg.brand.copyright;
    var footerQuote = document.getElementById('footer-quote');
    if (footerQuote && cfg.brand && cfg.brand.quote) footerQuote.textContent = cfg.brand.quote;

    var chatRoot = document.getElementById('nro-chatbot');
    if (chatRoot && cfg.links && cfg.links.zalo) chatRoot.dataset.zalo = cfg.links.zalo;
    window.dispatchEvent(new CustomEvent('nro:config', { detail: cfg }));
  }

  function renderAccountHeader() {
    if (!state.user) {
      accountEl.innerHTML =
        '<a class="button button-outline account-login" href="' + navHref('/api/login.php') + '" data-nav data-route="/api/login.php">' +
          '<i class="bi bi-box-arrow-in-right" aria-hidden="true"></i> Đăng nhập' +
        '</a>';
      return;
    }
    var u = state.user;
    accountEl.innerHTML =
      '<div class="account-pill">' +
        '<a href="' + navHref('/api/login.php') + '" data-nav data-route="/api/login.php" style="display:flex;align-items:center;gap:8px;color:#fff!important;">' +
          '<img src="' + escapeHtml(asset(u.avatar || '/images/avatar/traidat.png')) + '" alt="' + escapeHtml(u.characterName) + '">' +
          '<span style="font-size:13px;font-weight:700;">' + escapeHtml(u.characterName) + '</span>' +
        '</a>' +
        '<button type="button" id="header-logout-btn" aria-label="Đăng xuất">Thoát</button>' +
      '</div>';

    var logoutBtn = document.getElementById('header-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async function () {
        try {
          await api('/api/auth/logout', { method: 'POST' });
          state.user = null;
          renderAccountHeader();
          showToast('Đã đăng xuất khỏi tài khoản.', 'success');
          if (currentRouteUrl().indexOf('/api/login.php') === 0 || currentRouteUrl().indexOf('/tai-khoan') === 0 || currentRouteUrl().indexOf('/giftcode') === 0) {
            renderRoute(currentRouteUrl());
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  function currentRouteUrl() {
    if (isStaticMode()) {
      var h = (location.hash || '#/').replace(/^#/, '');
      return h.charAt(0) === '/' ? h : '/' + h;
    }
    return (location.pathname || '/') + (location.search || '');
  }

  function updateActiveNav(pathname, overrideTarget) {
    var effective = overrideTarget || pathname;
    navLinks.forEach(function (a) {
      var href = a.dataset.route || a.getAttribute('href').replace(/^#/, '');
      var active =
        effective === href ||
        (href === '/forum' && (effective === '/tin-tuc' || effective.indexOf('/bai-viet/') === 0)) ||
        (href === '/users/feedback' && effective === '/gop-y');
      a.classList.toggle('is-active', active);
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('.quick-links a[data-nav]').forEach(function (a) {
      var raw = a.dataset.route || a.getAttribute('href').replace(/^#/, '');
      var active =
        (raw === '/game/index' && (pathname === '/game/index' || pathname === '/game' || pathname === '/choi-ngay')) ||
        (raw === '/iphone' && pathname === '/iphone') ||
        (raw === '/vps' && pathname === '/vps') ||
        (raw.indexOf('/tai-game') === 0 && pathname === '/tai-game' && currentRouteUrl() === raw);
      a.classList.toggle('is-active', active);
    });
  }

  function articleCardHtml(item) {
    var slugUrl = '/' + item.slug;
    var badgeNew = item.isNew
      ? '<img class="article-card-new" src="' + escapeHtml(asset('/images/gif/new.gif')) + '" alt="Bài mới ghim" width="23" height="12">'
      : '';
    return (
      '<article class="article-card">' +
        '<a class="article-card-image" href="' + navHref(slugUrl) + '" data-nav data-route="' + escapeHtml(slugUrl) + '">' +
          '<img src="' + escapeHtml(asset(item.image)) + '" alt="' + escapeHtml(item.title) + '" width="1000" height="585" loading="lazy">' +
        '</a>' +
        '<div class="article-card-body">' +
          '<p class="article-card-meta">' +
            '<strong>' + escapeHtml(item.author) + '</strong>' +
            '<span>• ' + escapeHtml(item.relativeTime) + '</span>' +
            '<span>• ' + escapeHtml(item.dateDisplay) + '</span>' +
          '</p>' +
          '<h3 class="article-card-title">' +
            '<a href="' + navHref(slugUrl) + '" data-nav data-route="' + escapeHtml(slugUrl) + '">' + escapeHtml(item.title) + '</a>' +
            badgeNew +
          '</h3>' +
          '<p class="article-card-excerpt">' + escapeHtml(item.excerpt) + '</p>' +
          '<a class="article-card-read" href="' + navHref(slugUrl) + '" data-nav data-route="' + escapeHtml(slugUrl) + '">Đọc bài viết</a>' +
        '</div>' +
      '</article>'
    );
  }

  async function renderHome() {
    var cfg = state.config;
    document.title = cfg.brand.name + ' - Ngọc Rồng Online';

    var resNews = await api('/api/articles?category=news&limit=3');
    var resGuides = await api('/api/articles?category=guide&limit=3');

    appRoot.innerHTML =
      '<div class="home-page">' +
        '<section class="home-hero">' +
          '<img class="home-hero-image" src="' + escapeHtml(asset('/images/banner_2.png')) + '" alt="Thế giới Ngọc Rồng Online" width="1152" height="574" fetchpriority="high">' +
          '<div class="home-hero-shade"></div>' +
          '<div class="home-hero-content">' +
            '<span class="eyebrow"><i class="bi bi-stars" aria-hidden="true"></i> Chào mừng chiến binh</span>' +
            '<h1>Hành trình mới<br><span>bắt đầu tại đây</span></h1>' +
            '<p>Gia nhập vũ trụ NRO Băng, gặp gỡ bạn bè và viết nên hành trình của riêng mình.</p>' +
            '<div class="home-hero-actions">' +
              '<a class="button button-primary" href="' + navHref('/game/index') + '" data-nav data-route="/game/index"><i class="bi bi-controller" aria-hidden="true"></i> Chơi ngay</a>' +
              '<a class="button button-zalo" href="' + escapeHtml(cfg.links.zalo) + '" target="_blank" rel="noopener noreferrer"><i class="bi bi-people" aria-hidden="true"></i> Nhóm Zalo</a>' +
            '</div>' +
            '<div class="home-hero-note"><i class="bi bi-info-circle" aria-hidden="true"></i> Chơi vui, an toàn và bảo vệ thông tin tài khoản của bạn.</div>' +
          '</div>' +
        '</section>' +
        '<div class="home-article-sections">' +
          '<section class="home-article-section" aria-labelledby="home-news-title">' +
            '<div class="home-article-heading">' +
              '<div>' +
                '<span class="eyebrow">Cập nhật mới nhất</span>' +
                '<h2 id="home-news-title">Tin tức mới</h2>' +
              '</div>' +
              '<a class="home-section-link" href="' + navHref('/forum') + '" data-nav data-route="/forum">Xem tất cả <i class="bi bi-arrow-right" aria-hidden="true"></i></a>' +
            '</div>' +
            '<div class="article-grid">' + resNews.items.map(articleCardHtml).join('') + '</div>' +
          '</section>' +
          '<section class="home-article-section" aria-labelledby="home-intro-title">' +
            '<div class="home-article-heading">' +
              '<div>' +
                '<span class="eyebrow">Khám phá máy chủ</span>' +
                '<h2 id="home-intro-title">Giới thiệu</h2>' +
              '</div>' +
              '<a class="home-section-link" href="' + navHref('/gioi-thieu') + '" data-nav data-route="/gioi-thieu">Xem tất cả <i class="bi bi-arrow-right" aria-hidden="true"></i></a>' +
            '</div>' +
            '<div class="article-grid">' + resGuides.items.map(articleCardHtml).join('') + '</div>' +
          '</section>' +
        '</div>' +
        '<section class="community-banner">' +
          '<div>' +
            '<span class="eyebrow">Cùng nhau phiêu lưu</span>' +
            '<h2>Sẵn sàng trở thành chiến binh?</h2>' +
            '<p>Tham gia nhóm Zalo chia sẻ trải nghiệm của bạn.</p>' +
          '</div>' +
          '<a class="button button-primary" href="' + escapeHtml(cfg.links.zalo) + '" target="_blank" rel="noopener noreferrer">Tham gia ngay <i class="bi bi-arrow-right" aria-hidden="true"></i></a>' +
        '</section>' +
      '</div>';
  }

  async function renderForum(searchParams) {
    var cfg = state.config;
    document.title = 'Tin tức | ' + cfg.brand.name;

    var pageParam = 1;
    if (searchParams.has('p')) {
      pageParam = Math.max(1, (parseInt(searchParams.get('p'), 10) || 0) + 1);
    } else if (searchParams.has('page')) {
      pageParam = Math.max(1, parseInt(searchParams.get('page'), 10) || 1);
    }

    var data = await api('/api/articles?category=news&limit=9&page=' + pageParam);
    var p = data.pagination;

    function pageRoute(oneIndexed) {
      return oneIndexed <= 1 ? '/forum' : '/forum?p=' + (oneIndexed - 1);
    }

    var pagesHtml = '';
    if (p.totalPages > 1) {
      if (p.page > 1) {
        var prevUrl = pageRoute(p.page - 1);
        pagesHtml += '<a class="pagination-link" href="' + navHref(prevUrl) + '" data-nav data-route="' + prevUrl + '" aria-label="Trang trước">&laquo;</a>';
      }
      for (var i = 1; i <= p.totalPages; i++) {
        if (i === p.page) {
          pagesHtml += '<span class="pagination-link pagination-current" aria-current="page">' + i + '</span>';
        } else {
          var pUrl = pageRoute(i);
          pagesHtml += '<a class="pagination-link" href="' + navHref(pUrl) + '" data-nav data-route="' + pUrl + '">' + i + '</a>';
        }
      }
      if (p.page < p.totalPages) {
        var nextUrl = pageRoute(p.page + 1);
        pagesHtml += '<a class="pagination-link" href="' + navHref(nextUrl) + '" data-nav data-route="' + nextUrl + '" aria-label="Trang sau">&raquo;</a>';
      }
    }

    appRoot.innerHTML =
      '<section class="forum-layout">' +
        '<h1 class="page-section-title">Tin tức</h1>' +
        '<p class="forum-welcome" role="note">Chào mừng các cư dân đến với ' + escapeHtml(cfg.brand.name) + '</p>' +
        '<div class="forum-feature-links">' +
          '<a href="' + navHref('/giftcode') + '" data-nav data-route="/giftcode">' +
            '<img src="' + escapeHtml(asset('/images/avatar/6101.gif')) + '" alt="Giftcode" width="48" height="48">' +
            '<span><strong>Giftcode</strong><small>Tổng hợp Giftcode mới nhất</small></span>' +
          '</a>' +
          '<a href="' + navHref('/bang-xep-hang') + '" data-nav data-route="/bang-xep-hang">' +
            '<img src="' + escapeHtml(asset('/images/avatar/6101.gif')) + '" alt="Bảng Xếp Hạng" width="48" height="48">' +
            '<span><strong>Bảng Xếp Hạng</strong><small>Bảng Xếp Hạng Các Sự Kiện Đua Top</small></span>' +
          '</a>' +
        '</div>' +
        (data.items.length
          ? '<div class="article-grid">' + data.items.map(articleCardHtml).join('') + '</div>'
          : '<p class="home-article-empty">Chưa có bài viết nào.</p>') +
        (p.totalPages > 1 ? '<nav class="forum-pagination-bar" aria-label="Phân trang tin tức"><div class="pagination">' + pagesHtml + '</div></nav>' : '') +
      '</section>';
  }

  async function renderGuides() {
    var cfg = state.config;
    document.title = 'Giới thiệu | ' + cfg.brand.name;
    var data = await api('/api/articles?category=guide&limit=12');

    appRoot.innerHTML =
      '<section class="forum-layout">' +
        '<h1 class="page-section-title">Giới thiệu</h1>' +
        '<div class="article-grid">' + data.items.map(articleCardHtml).join('') + '</div>' +
      '</section>';
  }

  async function renderArticleDetail(slug) {
    var cfg = state.config;
    var article;
    try {
      article = await api('/api/articles/' + encodeURIComponent(slug));
    } catch (_err) {
      renderNotFound();
      return;
    }

    document.title = article.title + ' | ' + cfg.brand.name;
    var backHref = article.category === 'guide' ? '/gioi-thieu' : '/forum';
    var backLabel = article.category === 'guide' ? 'Quay lại Giới thiệu' : 'Quay lại Tin tức';
    updateActiveNav('/' + slug, backHref);

    var emojis = ['😀', '😂', '🥰', '😎', '🔥', '❄️', '🐉', '💎', '⭐', '🎉', '👍', '❤️', '🙏', '💪', '🎮', '⚡'];

    function renderCommentItem(c) {
      return (
        '<div class="post-comment">' +
          '<img class="post-comment-avatar" src="' + escapeHtml(asset(c.avatar || '/images/avatar/traidat.png')) + '" alt="' + escapeHtml(c.author) + '" width="40" height="40">' +
          '<div class="post-comment-main">' +
            '<div class="post-comment-header">' +
              '<span class="post-comment-author">' + escapeHtml(c.author) + '</span>' +
              '<span class="post-comment-time">' + escapeHtml(c.time) + '</span>' +
            '</div>' +
            '<div class="post-comment-content">' + escapeHtml(c.content) + '</div>' +
          '</div>' +
        '</div>'
      );
    }

    appRoot.innerHTML =
      '<section class="post-page">' +
        '<div class="return-bar">' +
          '<a class="home-section-link" href="' + navHref(backHref) + '" data-nav data-route="' + backHref + '">' +
            '<i class="bi bi-arrow-left" aria-hidden="true"></i> ' + escapeHtml(backLabel) +
          '</a>' +
        '</div>' +
        '<article class="about-article">' +
          '<header class="about-article-heading">' +
            '<img class="about-article-author-avatar" src="' + escapeHtml(asset(article.authorAvatar || '/images/avatar/6101.gif')) + '" alt="' + escapeHtml(article.author) + '" width="44" height="44">' +
            '<div>' +
              '<p class="article-card-meta"><strong>' + escapeHtml(article.author) + '</strong><span>• ' + escapeHtml(article.relativeTime) + '</span><span>• ' + escapeHtml(article.dateDisplay) + '</span></p>' +
              '<h1>' + escapeHtml(article.title) + '</h1>' +
            '</div>' +
          '</header>' +
          '<div class="post-rich-content">' + rewriteContentAssets(article.contentHtml) + '</div>' +
          '<hr style="border:0;border-top:1px solid var(--line);margin:24px 0 18px;">' +
          '<section class="post-comments" aria-label="Bình luận bài viết">' +
            '<h2>Bình luận (<span id="comment-count">' + article.comments.length + '</span>)</h2>' +
            '<div class="post-comment-list" id="comment-list">' +
              (article.comments.length
                ? article.comments.map(renderCommentItem).join('')
                : '<p class="comment-login-note" id="empty-comments-note">Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ!</p>') +
            '</div>' +
            '<div class="box_comment_new">' +
              (state.user
                ? '<div class="comment-error" id="comment-error"></div>' +
                  '<form class="comment-composer" id="comment-form">' +
                    '<div class="emoji-picker" id="emoji-picker" role="listbox" aria-label="Chọn emoji">' +
                      emojis.map(function (em) { return '<span role="button" tabindex="0" data-emoji="' + em + '">' + em + '</span>'; }).join('') +
                    '</div>' +
                    '<button type="button" class="emoji-button" id="emoji-toggle" aria-label="Chèn emoji">😊</button>' +
                    '<textarea class="comment-input" id="comment-content" rows="2" maxlength="400" placeholder="Viết bình luận của bạn (2 - 400 ký tự)..."></textarea>' +
                    '<button type="submit" class="button button-primary">Gửi</button>' +
                  '</form>'
                : '<p class="comment-login-note">Bạn cần <a href="' + navHref('/api/login.php') + '" data-nav data-route="/api/login.php">Đăng nhập</a> để gửi bình luận.</p>') +
            '</div>' +
          '</section>' +
        '</article>' +
      '</section>';

    var form = document.getElementById('comment-form');
    if (form) {
      var input = document.getElementById('comment-content');
      var errEl = document.getElementById('comment-error');
      var emojiBtn = document.getElementById('emoji-toggle');
      var emojiPicker = document.getElementById('emoji-picker');

      emojiBtn.addEventListener('click', function () {
        emojiPicker.classList.toggle('is-open');
      });

      emojiPicker.querySelectorAll('[data-emoji]').forEach(function (span) {
        span.addEventListener('click', function () {
          var em = span.dataset.emoji;
          var start = input.selectionStart || input.value.length;
          var end = input.selectionEnd || start;
          input.value = input.value.slice(0, start) + em + input.value.slice(end);
          input.focus();
          input.selectionStart = input.selectionEnd = start + em.length;
          emojiPicker.classList.remove('is-open');
        });
      });

      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        errEl.textContent = '';
        var content = input.value.trim();
        if (content.length < 2) {
          errEl.textContent = 'Bình luận cần tối thiểu 2 ký tự.';
          return;
        }
        try {
          var res = await api('/api/articles/' + encodeURIComponent(article.slug) + '/comments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: content })
          });
          var emptyNote = document.getElementById('empty-comments-note');
          if (emptyNote) emptyNote.remove();
          document.getElementById('comment-list').insertAdjacentHTML('afterbegin', renderCommentItem(res.comment));
          var countEl = document.getElementById('comment-count');
          countEl.textContent = String((parseInt(countEl.textContent, 10) || 0) + 1);
          input.value = '';
          showToast('Đã đăng bình luận!', 'success');
        } catch (err) {
          errEl.textContent = err.message;
        }
      });
    }
  }

  async function renderGiftcodes() {
    var cfg = state.config;
    document.title = 'Giftcode | ' + cfg.brand.name;
    var data = await api('/api/giftcodes');

    appRoot.innerHTML =
      '<section class="giftcode-page">' +
        '<h1 class="page-section-title">Giftcode</h1>' +
        '<div class="giftcode-redeem-box">' +
          '<div style="flex:1 1 240px;">' +
            '<strong style="color:var(--ink);">Nhập mã Giftcode tại web</strong>' +
            '<div style="color:var(--muted);font-size:13px;">' +
              (state.user
                ? 'Nhân vật nhận thưởng: <strong>' + escapeHtml(state.user.characterName) + '</strong> • Bấm vào mã bên dưới để sao chép'
                : 'Bấm vào mã để sao chép hoặc <a href="' + navHref('/api/login.php') + '" data-nav data-route="/api/login.php" style="color:var(--purple-700);font-weight:700;">Đăng nhập</a> để nhận quà ngay') +
            '</div>' +
          '</div>' +
          '<form class="giftcode-redeem-form" id="redeem-form">' +
            '<input type="text" id="redeem-input" placeholder="Nhập mã giftcode..." autocomplete="off">' +
            '<button class="button button-primary" type="submit">Nhận quà</button>' +
          '</form>' +
        '</div>' +
        '<div class="giftcode-panel">' +
          data.items.map(function (g) {
            return (
              '<article class="giftcode-post">' +
                '<div class="giftcode-post-header">' +
                  '<img class="giftcode-avatar" src="' + escapeHtml(asset(g.authorAvatar || '/images/avatar/6101.gif')) + '" alt="' + escapeHtml(g.author) + '" width="44" height="44">' +
                  '<div class="giftcode-author-info">' +
                    '<span class="giftcode-author">' + escapeHtml(g.author) + '</span>' +
                    '<div class="giftcode-meta"><span>' + escapeHtml(g.timeAgo) + '</span></div>' +
                  '</div>' +
                  (g.redeemed ? '<span class="giftcode-status-pill">Đã nhận</span>' : '') +
                  '<button type="button" class="giftcode-code" data-copy="' + escapeHtml(g.code) + '" title="Bấm để sao chép và điền mã">' + escapeHtml(g.code) + '</button>' +
                '</div>' +
                '<div class="giftcode-post-content">' +
                  '<div class="giftcode-item-list">' +
                    g.items.map(function (item) {
                      return (
                        '<div class="giftcode-item">' +
                          '<img class="giftcode-item-icon" src="' + escapeHtml(asset(item.icon)) + '" alt="' + escapeHtml(item.name) + '" width="24" height="24" loading="lazy">' +
                          '<span>' + escapeHtml(item.name) + (item.qty ? ' ' + escapeHtml(item.qty) : '') + '</span>' +
                        '</div>'
                      );
                    }).join('') +
                  '</div>' +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>' +
      '</section>';

    appRoot.querySelectorAll('[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var code = btn.dataset.copy;
        document.getElementById('redeem-input').value = code;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).catch(function () {});
        }
        showToast('Đã sao chép mã "' + code + '".', 'success');
      });
    });

    document.getElementById('redeem-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var code = document.getElementById('redeem-input').value.trim();
      try {
        var res = await api('/api/giftcodes/redeem', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: code })
        });
        if (res.user) {
          state.user = res.user;
          renderAccountHeader();
        }
        showToast(res.message, 'success');
        await renderGiftcodes();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  async function renderRankings() {
    var cfg = state.config;
    document.title = 'Bảng Xếp Hạng | ' + cfg.brand.name;
    var data = await api('/api/rankings');

    appRoot.innerHTML =
      '<section class="bxh-page">' +
        '<div class="ranking-heading">' +
          '<h1 class="page-section-title">Bảng Xếp Hạng</h1>' +
        '</div>' +
        '<div class="bxh-grid">' +
          data.boards.map(function (board) {
            return (
              '<article class="bxh-box" id="' + escapeHtml(board.id) + '">' +
                '<h2>' + escapeHtml(board.title) + '</h2>' +
                (board.note ? '<p class="ranking-note">' + escapeHtml(board.note) + '</p>' : '') +
                '<div class="ranking-table-wrap">' +
                  '<table class="ranking-table ranking-contribution-table ranking-score-table">' +
                    '<thead>' +
                      '<tr>' +
                        '<th>Top</th>' +
                        '<th>Avatar</th>' +
                        '<th><span class="ranking-th-day-du">Tên nhân vật</span><span class="ranking-th-gon">Tên</span></th>' +
                        '<th><span class="ranking-th-day-du">' + escapeHtml(board.scoreLabel || 'Số điểm') + '</span><span class="ranking-th-gon">' + escapeHtml(board.scoreShort || 'Điểm') + '</span></th>' +
                        '<th>Phần thưởng</th>' +
                      '</tr>' +
                    '</thead>' +
                    '<tbody>' +
                      board.entries.map(function (row) {
                        var rewardsHtml = (row.rewards && row.rewards.length)
                          ? '<div class="ranking-reward-grid" style="--cot:' + (row.cols || 4) + '">' +
                              row.rewards.map(function (rw) {
                                return (
                                  '<span class="ranking-reward-item" title="' + escapeHtml(rw.name) + '">' +
                                    '<img class="ranking-reward-icon" src="' + escapeHtml(asset(rw.icon)) + '" alt="' + escapeHtml(rw.name) + '" width="32" height="32">' +
                                    '<span>' + escapeHtml(rw.qty || rw.name) + '</span>' +
                                  '</span>'
                                );
                              }).join('') +
                            '</div>'
                          : '<span class="ranking-reward-empty">-</span>';

                        return (
                          '<tr>' +
                            '<td class="ranking-position' + (row.rank <= 3 ? ' ranking-position-' + row.rank : '') + '">' + row.rank + '</td>' +
                            '<td class="ranking-avatar"><img src="' + escapeHtml(asset(row.avatar)) + '" alt="' + escapeHtml(row.name) + '" width="40" height="40" loading="lazy"></td>' +
                            '<td class="ranking-character-name">' + escapeHtml(row.name) + '</td>' +
                            '<td class="ranking-score">' + escapeHtml(row.score) + '</td>' +
                            '<td class="ranking-reward-cell">' + rewardsHtml + '</td>' +
                          '</tr>'
                        );
                      }).join('') +
                    '</tbody>' +
                  '</table>' +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>' +
      '</section>';
  }

  async function renderFeedback() {
    var cfg = state.config;
    document.title = 'Góp ý | ' + cfg.brand.name;
    var data = await api('/api/feedback');

    appRoot.innerHTML =
      '<section class="feedback-page">' +
        '<h1 class="page-section-title">Góp ý & Báo lỗi</h1>' +
        '<div class="feedback-layout">' +
          '<article class="feedback-card">' +
            '<h2 style="font-size:18px;margin:0 0 12px;">Gửi góp ý tới Admin</h2>' +
            '<form id="feedback-form">' +
              (state.user
                ? '<p style="margin:0 0 12px;color:var(--muted);font-size:13px;">Đang gửi với tên nhân vật: <strong>' + escapeHtml(state.user.characterName) + '</strong></p>'
                : '<label class="form-field"><span>Tên nhân vật (không bắt buộc)</span><input type="text" id="fb-author" maxlength="25" placeholder="Chiến binh ẩn danh"></label>') +
              '<label class="form-field">' +
                '<span>Chủ đề</span>' +
                '<select id="fb-category">' +
                  '<option value="Đề xuất tính năng">Đề xuất tính năng</option>' +
                  '<option value="Báo lỗi game / web">Báo lỗi game / web</option>' +
                  '<option value="Cân bằng sức mạnh & Boss">Cân bằng sức mạnh & Boss</option>' +
                  '<option value="Sự kiện & Giftcode">Sự kiện & Giftcode</option>' +
                '</select>' +
              '</label>' +
              '<label class="form-field"><span>Tiêu đề</span><input type="text" id="fb-title" minlength="4" maxlength="100" placeholder="Tóm tắt ngắn gọn ý kiến..." required></label>' +
              '<label class="form-field"><span>Nội dung chi tiết</span><textarea id="fb-content" rows="4" minlength="10" maxlength="1000" placeholder="Mô tả chi tiết góp ý hoặc lỗi gặp phải..." style="width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--line);border-radius:10px;background:#fcfeff;font:inherit;" required></textarea></label>' +
              '<button class="button button-primary" type="submit"><i class="bi bi-send-fill" aria-hidden="true"></i> Gửi góp ý</button>' +
            '</form>' +
          '</article>' +
          '<div class="feedback-list" id="feedback-list">' +
            data.items.map(function (fb) {
              var done = fb.status === 'Đã phản hồi';
              return (
                '<article class="feedback-item">' +
                  '<div class="feedback-item-head">' +
                    '<strong>' + escapeHtml(fb.title) + '</strong>' +
                    '<span class="feedback-badge' + (done ? ' is-done' : '') + '">' + escapeHtml(fb.status) + '</span>' +
                  '</div>' +
                  '<div style="color:var(--muted);font-size:12px;margin-bottom:6px;"><strong>' + escapeHtml(fb.author) + '</strong> • ' + escapeHtml(fb.category) + '</div>' +
                  '<p style="margin:0;color:#405f70;">' + escapeHtml(fb.content) + '</p>' +
                  (fb.reply ? '<div class="feedback-reply"><strong>Admin:</strong> ' + escapeHtml(fb.reply) + '</div>' : '') +
                '</article>'
              );
            }).join('') +
          '</div>' +
        '</div>' +
      '</section>';

    document.getElementById('feedback-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var payload = {
        author: document.getElementById('fb-author') ? document.getElementById('fb-author').value.trim() : '',
        category: document.getElementById('fb-category').value,
        title: document.getElementById('fb-title').value.trim(),
        content: document.getElementById('fb-content').value.trim()
      };
      try {
        var res = await api('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        showToast(res.message, 'success');
        await renderFeedback();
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
        '<section class="auth-container" style="max-width:540px;">' +
          '<div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">' +
            '<img src="' + escapeHtml(asset(u.avatar || '/images/avatar/traidat.png')) + '" alt="' + escapeHtml(u.characterName) + '" width="56" height="56" style="border-radius:50%;border:2px solid var(--line);object-fit:cover;">' +
            '<div>' +
              '<span class="eyebrow">Hồ sơ chiến binh</span>' +
              '<h1 style="margin:2px 0;">' + escapeHtml(u.characterName) + '</h1>' +
            '</div>' +
          '</div>' +
          '<div class="account-overview-grid">' +
            '<div class="stat-tile"><small>Tài khoản</small><strong>' + escapeHtml(u.username) + '</strong></div>' +
            '<div class="stat-tile"><small>Hành tinh</small><strong>' + escapeHtml(u.planet) + '</strong></div>' +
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
          '<p class="auth-description">' + (mode === 'login' ? 'Đăng nhập để quản lý tài khoản, nhận Giftcode và gửi bình luận.' : 'Tạo tài khoản và chọn hành tinh khởi đầu của bạn.') + '</p>' +
          '<form id="auth-form">' +
            '<label class="form-field"><span>Tài khoản</span><input type="text" id="auth-username" minlength="4" maxlength="25" placeholder="vd: chienbinh" required></label>' +
            (mode === 'register'
              ? '<label class="form-field"><span>Tên nhân vật</span><input type="text" id="auth-char" maxlength="20" placeholder="Tên hiển thị trong game" required></label>' +
                '<label class="form-field"><span>Hành tinh khởi đầu</span><select id="auth-planet"><option value="Trái Đất">Trái Đất</option><option value="Namếc">Namếc</option><option value="Xayda">Xayda</option></select></label>'
              : '') +
            '<label class="form-field"><span>Mật khẩu</span>' +
              '<span class="password-field">' +
                '<input type="password" id="auth-password" minlength="6" required>' +
                '<button type="button" class="toggle-password" id="toggle-pw" aria-label="Hiện mật khẩu">' +
                  '<svg class="eye-icon eye-icon-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>' +
                  '<svg class="eye-icon eye-icon-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.7A11 11 0 0 1 22 12s-1.5 2.8-4.2 4.6"/><path d="M6.4 6.4C3.5 8.4 2 12 2 12s3.5 6.5 10 6.5a10.4 10.4 0 0 0 4.5-1"/></svg>' +
                '</button>' +
              '</span>' +
            '</label>' +
            '<button class="button button-primary" type="submit">' + (mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản') + '</button>' +
          '</form>' +
          (mode === 'login'
            ? '<div class="demo-login-box">' +
                '<div style="font-size:12.5px;color:var(--muted);">Tài khoản thử nghiệm: <strong>chienbinh</strong> / <strong>123456</strong></div>' +
                '<button type="button" class="button button-secondary" id="quick-demo-login">Điền nhanh</button>' +
              '</div>'
            : '') +
        '</section>';

      appRoot.querySelectorAll('.auth-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
          mode = tab.dataset.mode;
          drawAuthForm();
        });
      });

      var pwInput = document.getElementById('auth-password');
      var pwBtn = document.getElementById('toggle-pw');
      pwBtn.addEventListener('click', function () {
        var isHidden = pwInput.type === 'password';
        pwInput.type = isHidden ? 'text' : 'password';
        pwBtn.classList.toggle('is-visible', isHidden);
      });

      var quickBtn = document.getElementById('quick-demo-login');
      if (quickBtn) {
        quickBtn.addEventListener('click', function () {
          document.getElementById('auth-username').value = 'chienbinh';
          document.getElementById('auth-password').value = '123456';
        });
      }

      document.getElementById('auth-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        var endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
        var body = {
          username: document.getElementById('auth-username').value.trim(),
          password: document.getElementById('auth-password').value
        };
        if (mode === 'register') {
          body.characterName = document.getElementById('auth-char').value.trim();
          body.planet = document.getElementById('auth-planet').value;
        }
        try {
          var res = await api(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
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
    document.title = 'Chơi ngay | ' + cfg.brand.name;

    appRoot.innerHTML =
      '<section class="game-page">' +
        '<div class="game-card" id="game-card">' +
          '<div id="unity-container" class="unity-desktop">' +
            '<canvas id="unity-canvas" width="1024" height="600" tabindex="-1"></canvas>' +
            '<div id="unity-loading-bar">' +
              '<div id="unity-logo"></div>' +
              '<p id="unity-loading-text">Đang tải thế giới NRO Băng... 0%</p>' +
              '<div id="unity-progress-bar-empty"><div id="unity-progress-bar-full"></div></div>' +
            '</div>' +
            '<div class="vpad-bar" id="vpad-bar" hidden>' +
              '<div class="vpad-group">' +
                '<button type="button" class="vpad-btn" data-vkey="ArrowLeft">◀</button>' +
                '<button type="button" class="vpad-btn" data-vkey="ArrowUp">▲</button>' +
                '<button type="button" class="vpad-btn" data-vkey="ArrowRight">▶</button>' +
              '</div>' +
              '<div class="vpad-group">' +
                '<button type="button" class="vpad-btn" data-vkey="Space">Chưởng</button>' +
              '</div>' +
            '</div>' +
            '<button type="button" id="mobile-keyboard-button" aria-label="Bàn phím ảo">⌨</button>' +
            '<div id="unity-footer">' +
              '<div id="unity-webgl-logo"></div>' +
              '<div id="unity-build-title">' + escapeHtml(cfg.brand.name) + '</div>' +
              '<button type="button" id="mobile-keyboard-footer-button" aria-label="Bàn phím ảo">⌨</button>' +
              '<button type="button" id="unity-fullscreen-button">Toàn màn hình</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<p class="game-note">Trải nghiệm tốt nhất trên Google Chrome • Di chuyển: A / D / W hoặc Phím mũi tên • Chưởng Ki: Space / J</p>' +
      '</section>';

    var container = document.getElementById('unity-container');
    var canvas = document.getElementById('unity-canvas');
    var loadingBar = document.getElementById('unity-loading-bar');
    var loadingText = document.getElementById('unity-loading-text');
    var progressFull = document.getElementById('unity-progress-bar-full');
    var vpadBar = document.getElementById('vpad-bar');
    var ctx = canvas.getContext('2d');
    var rafId = 0;
    var loadTimer = 0;
    var keys = {};
    var blasts = [];
    var orbs = [];
    var tick = 0;
    var player = { x: 220, y: 470, vx: 0, vy: 0, dir: 1, power: 1500000 };

    var stars = Array.from({ length: 7 }, function (_, i) {
      return {
        x: 110 + i * 130,
        y: 120 + (i % 3) * 85,
        star: i + 1,
        bob: i * 0.9
      };
    });

    function spawnBlast() {
      blasts.push({ x: player.x + player.dir * 26, y: player.y - 20, vx: player.dir * 9, life: 48 });
      orbs.push({ x: player.x, y: player.y - 48, life: 22, txt: 'Kame!' });
    }

    function onKeyDown(e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) !== -1) {
        e.preventDefault();
      }
      keys[e.code] = true;
      if (e.code === 'Space' || e.code === 'KeyJ') spawnBlast();
    }

    function onKeyUp(e) {
      keys[e.code] = false;
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function toggleVpad() {
      vpadBar.hidden = !vpadBar.hidden;
    }

    document.getElementById('mobile-keyboard-button').addEventListener('click', toggleVpad);
    document.getElementById('mobile-keyboard-footer-button').addEventListener('click', toggleVpad);

    vpadBar.querySelectorAll('[data-vkey]').forEach(function (b) {
      var k = b.dataset.vkey;
      b.addEventListener('mousedown', function () {
        if (k === 'Space') spawnBlast();
        else keys[k] = true;
      });
      b.addEventListener('mouseup', function () { keys[k] = false; });
      b.addEventListener('mouseleave', function () { keys[k] = false; });
      b.addEventListener('touchstart', function (ev) {
        ev.preventDefault();
        if (k === 'Space') spawnBlast();
        else keys[k] = true;
      }, { passive: false });
      b.addEventListener('touchend', function () { keys[k] = false; });
    });

    document.getElementById('unity-fullscreen-button').addEventListener('click', function () {
      if (container.requestFullscreen) {
        container.requestFullscreen().catch(function () {});
      }
    });

    function frame() {
      tick += 0.04;
      if (keys.ArrowLeft || keys.KeyA) { player.vx = -4.6; player.dir = -1; }
      else if (keys.ArrowRight || keys.KeyD) { player.vx = 4.6; player.dir = 1; }
      else { player.vx *= 0.82; }

      if (keys.ArrowUp || keys.KeyW) { player.vy = -4.2; }
      else { player.vy = Math.min(player.vy + 0.25, 5.5); }

      player.x = Math.max(30, Math.min(canvas.width - 30, player.x + player.vx));
      player.y = Math.max(60, Math.min(485, player.y + player.vy));

      var sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
      sky.addColorStop(0, '#0f4c75');
      sky.addColorStop(0.58, '#4db5e6');
      sky.addColorStop(1, '#dcf3fc');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#8ccbe8';
      ctx.beginPath();
      ctx.moveTo(0, 485); ctx.lineTo(190, 290); ctx.lineTo(390, 485);
      ctx.lineTo(575, 240); ctx.lineTo(780, 485); ctx.lineTo(940, 305); ctx.lineTo(1024, 485);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (var c = 0; c < 4; c++) {
        var cx = ((c * 280 + tick * 18) % 1140) - 60;
        var cy = 78 + (c % 2) * 48;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.arc(cx + 24, cy - 6, 28, 0, Math.PI * 2);
        ctx.arc(cx + 48, cy, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 485, canvas.width, 115);
      ctx.fillStyle = '#bfe6f7';
      ctx.fillRect(0, 485, canvas.width, 10);

      [95, 465, 860].forEach(function (tx) {
        ctx.fillStyle = '#1b6f93';
        ctx.beginPath();
        ctx.moveTo(tx, 415); ctx.lineTo(tx - 26, 485); ctx.lineTo(tx + 26, 485);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#eaf8ff';
        ctx.beginPath();
        ctx.moveTo(tx, 415); ctx.lineTo(tx - 12, 446); ctx.lineTo(tx + 12, 446);
        ctx.closePath();
        ctx.fill();
      });

      stars.forEach(function (s) {
        var sy = s.y + Math.sin(tick + s.bob) * 7;
        var dx = player.x - s.x;
        var dy = (player.y - 18) - sy;
        if (dx * dx + dy * dy < 34 * 34) {
          player.power += 250000;
          s.x = 80 + Math.random() * 860;
          s.y = 95 + Math.random() * 340;
          orbs.push({ x: player.x, y: player.y - 32, life: 28, txt: '+250K SM' });
        }
        ctx.beginPath();
        ctx.arc(s.x, sy, 15, 0, Math.PI * 2);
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

      blasts = blasts.filter(function (b) { return b.life > 0; });
      blasts.forEach(function (b) {
        b.x += b.vx;
        b.life -= 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 11, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(130, 235, 255, 0.92)';
        ctx.fill();
      });

      orbs = orbs.filter(function (o) { return o.life > 0; });
      orbs.forEach(function (o) {
        o.y -= 1;
        o.life -= 1;
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(o.txt, o.x, o.y);
      });

      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.scale(player.dir, 1);
      ctx.beginPath();
      ctx.arc(0, -18, 28 + Math.sin(tick * 3) * 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(72, 202, 228, 0.25)';
      ctx.fill();
      ctx.fillStyle = '#155f86';
      ctx.fillRect(-10, -24, 20, 24);
      ctx.beginPath();
      ctx.arc(0, -34, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe0bd';
      ctx.fill();
      ctx.fillStyle = '#3bc9db';
      ctx.beginPath();
      ctx.moveTo(-14, -36); ctx.lineTo(-8, -54); ctx.lineTo(-1, -44);
      ctx.lineTo(6, -56); ctx.lineTo(13, -38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(18, 59, 89, 0.78)';
      ctx.fillRect(16, 16, 250, 58);
      ctx.fillStyle = '#ffd17b';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText((state.user ? state.user.characterName : 'Chiến Binh'), 28, 38);
      ctx.fillStyle = '#fff';
      ctx.font = '13px sans-serif';
      ctx.fillText('Sức mạnh: ' + formatNumber(player.power), 28, 58);

      rafId = requestAnimationFrame(frame);
    }

    var pct = 0;
    loadTimer = setInterval(function () {
      pct = Math.min(100, pct + 20);
      progressFull.style.width = pct + '%';
      loadingText.textContent = 'Đang tải thế giới NRO Băng... ' + pct + '%';
      if (pct >= 100) {
        clearInterval(loadTimer);
        setTimeout(function () {
          if (loadingBar && loadingBar.parentNode) loadingBar.style.display = 'none';
          rafId = requestAnimationFrame(frame);
        }, 120);
      }
    }, 90);

    state.cleanupView = function () {
      clearInterval(loadTimer);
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
              '<article class="platform-card"' + highlight + '>' +
                '<div class="platform-card-head">' +
                  '<div class="platform-icon-box"><i class="bi ' + escapeHtml(dl.icon) + '"></i></div>' +
                  '<div>' +
                    '<strong style="font-size:17px;">' + escapeHtml(dl.name) + '</strong>' +
                    '<div style="color:var(--muted);font-size:12.5px;">Phiên bản ' + escapeHtml(dl.version) + ' • ' + escapeHtml(dl.size) + ' • ' + escapeHtml(dl.updatedAt) + '</div>' +
                  '</div>' +
                '</div>' +
                '<p style="margin:4px 0;font-size:14px;">' + escapeHtml(dl.notes) + '</p>' +
                '<div style="color:var(--muted);font-size:12.5px;">Yêu cầu: ' + escapeHtml(dl.requirements) + '</div>' +
                '<div style="margin-top:auto;padding-top:8px;display:flex;gap:8px;flex-wrap:wrap;">' +
                  '<a class="button button-primary" href="' + escapeHtml(dl.url) + '" target="_blank" rel="noopener noreferrer"><i class="bi bi-download"></i> Tải ' + escapeHtml(dl.fileName) + '</a>' +
                  (dl.id === 'iphone'
                    ? '<a class="button button-secondary" href="' + navHref('/iphone') + '" data-nav data-route="/iphone"><i class="bi bi-apple"></i> Hướng dẫn iPhone</a>'
                    : '') +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</div>' +
      '</div>';
  }

  async function renderIphone() {
    var cfg = state.config;
    var page = await api('/api/pages/iphone');
    document.title = page.title + ' | ' + cfg.brand.name;

    appRoot.innerHTML =
      '<section class="post-page iphone-page">' +
        '<article class="about-article">' +
          '<h1 class="page-section-title">' + escapeHtml(page.title) + '</h1>' +
          '<div class="post-rich-content">' + rewriteContentAssets(page.contentHtml) + '</div>' +
          '<div class="iphone-download">' +
            '<a class="button button-primary" href="' + escapeHtml(page.ipaUrl) + '" target="_blank" rel="noopener noreferrer"><i class="bi bi-download" aria-hidden="true"></i> ' + escapeHtml(page.ipaLabel || 'Tải tệp cài đặt (.ipa)') + '</a>' +
          '</div>' +
        '</article>' +
      '</section>';
  }

  async function renderVps() {
    var cfg = state.config;
    var page = await api('/api/pages/vps');
    document.title = page.title + ' | ' + cfg.brand.name;

    appRoot.innerHTML =
      '<section class="post-page vps-page">' +
        '<article class="about-article">' +
          '<h1 class="page-section-title">' + escapeHtml(page.title) + '</h1>' +
          '<div class="post-rich-content">' + rewriteContentAssets(page.contentHtml) + '</div>' +
        '</article>' +
      '</section>';
  }

  function renderNotFound() {
    var cfg = state.config;
    document.title = 'Không tìm thấy trang | ' + cfg.brand.name;
    appRoot.innerHTML =
      '<section class="not-found">' +
        '<h1>404</h1>' +
        '<p>Không tìm thấy trang bạn yêu cầu.</p>' +
        '<a class="button button-primary" href="' + navHref('/') + '" data-nav data-route="/">Về trang chủ</a>' +
      '</section>';
  }

  async function renderRoute(fullUrl) {
    if (typeof state.cleanupView === 'function') {
      state.cleanupView();
      state.cleanupView = null;
    }

    var parsed = new URL(fullUrl, window.location.origin);
    var path = parsed.pathname.replace(/\/+$/, '') || '/';
    updateActiveNav(path);

    try {
      if (path === '/') await renderHome();
      else if (path === '/forum' || path === '/tin-tuc') await renderForum(parsed.searchParams);
      else if (path === '/giftcode') await renderGiftcodes();
      else if (path === '/bang-xep-hang') await renderRankings();
      else if (path === '/gioi-thieu') await renderGuides();
      else if (path === '/users/feedback' || path === '/gop-y') await renderFeedback();
      else if (path === '/api/login.php' || path === '/tai-khoan' || path === '/login' || path === '/dang-nhap') renderAuth();
      else if (path === '/game/index' || path === '/game' || path === '/choi-ngay') renderPlayWebGL();
      else if (path === '/tai-game') renderDownloads(parsed.searchParams);
      else if (path === '/iphone') await renderIphone();
      else if (path === '/vps') await renderVps();
      else if (path.indexOf('/bai-viet/') === 0) await renderArticleDetail(path.slice('/bai-viet/'.length));
      else await renderArticleDetail(path.slice(1));
    } catch (err) {
      appRoot.innerHTML =
        '<div class="about-article" style="padding:28px;text-align:center;">' +
          '<h2>Đã xảy ra lỗi</h2>' +
          '<p>' + escapeHtml(err.message) + '</p>' +
          '<a class="button button-primary" href="' + navHref('/') + '" data-nav data-route="/">Về trang chủ</a>' +
        '</div>';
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
      appRoot.innerHTML = '<div class="about-article" style="padding:32px;text-align:center;"><h2>Không thể khởi tạo trang</h2><p>' + escapeHtml(err.message) + '</p></div>';
    }
  }

  boot();
})();
