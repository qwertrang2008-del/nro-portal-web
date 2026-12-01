const express = require('express');
const path = require('path');
const { createStore } = require('./store');
const { createApiRouter } = require('./routes/api');

const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

function createApp(options = {}) {
  const app = express();
  const store = createStore(options);

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/login.php', (_req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  app.use('/api', createApiRouter(store));
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ status: 'error', message: 'API endpoint not found' });
  });

  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

  const spaRoutes = [
    '/',
    '/forum',
    '/tin-tuc',
    '/bai-viet/:slug',
    '/giftcode',
    '/bang-xep-hang',
    '/gioi-thieu',
    '/users/feedback',
    '/gop-y',
    '/dang-nhap',
    '/login',
    '/api/login.php',
    '/tai-khoan',
    '/choi-ngay',
    '/game',
    '/game/index',
    '/tai-game',
    '/iphone',
    '/vps'
  ];

  app.get(spaRoutes, (_req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  app.get('/:slug', (req, res, next) => {
    const slug = String(req.params.slug || '');
    if (store.articles.some((a) => a.slug === slug)) {
      return res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
    }
    return next();
  });

  app.use((_req, res) => {
    res.status(404).sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  return { app, store };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const { app, store } = createApp();
  app.listen(port, () => {
    console.log(`[${store.config.brand.name}] Server running at http://localhost:${port}`);
  });
}

module.exports = { createApp };
