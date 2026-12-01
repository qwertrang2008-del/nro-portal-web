const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = path.resolve(__dirname, '..');

function readJson(relPath) {
  const fullPath = path.join(ROOT_DIR, relPath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function normalizeText(input = '') {
  return String(input)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, originalHex] = String(stored || '').split(':');
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function createStore(options = {}) {
  const config = readJson('config/site.config.json');
  const articles = readJson('data/articles.json');
  const giftcodes = readJson('data/giftcodes.json');
  const rankings = readJson('data/rankings.json');
  const faq = readJson('data/faq.json');

  const persistPath = options.persistPath === undefined
    ? path.join(ROOT_DIR, 'data', 'runtime-store.json')
    : options.persistPath;

  const sessionSecret = options.sessionSecret || process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

  const defaultRuntime = {
    users: [
      {
        id: 1,
        username: 'chienbinh',
        passwordHash: hashPassword('123456'),
        characterName: 'DragonSky',
        planet: 'Trái Đất',
        avatar: '/images/avatars/traidat.svg',
        power: '2,450,000,000',
        goldBars: 500,
        gems: 12000,
        redeemedCodes: ['tanthu'],
        createdAt: '2026-11-01T10:00:00+07:00'
      },
      {
        id: 2,
        username: 'admin',
        passwordHash: hashPassword('admin123'),
        characterName: 'AdminSky',
        planet: 'Namếc',
        avatar: '/images/avatars/admin.svg',
        power: '999,999,999,999',
        goldBars: 999999,
        gems: 999999,
        redeemedCodes: [],
        role: 'admin',
        createdAt: '2026-10-01T08:00:00+07:00'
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
    articleComments: {},
    chatbotFeedbackCount: 0,
    nextIds: {
      user: 3,
      feedback: 3,
      comment: 200
    }
  };

  articles.forEach((a) => {
    defaultRuntime.articleComments[a.slug] = Array.isArray(a.comments) ? [...a.comments] : [];
  });

  let runtime = JSON.parse(JSON.stringify(defaultRuntime));

  if (persistPath && fs.existsSync(persistPath)) {
    try {
      const saved = JSON.parse(fs.readFileSync(persistPath, 'utf8'));
      if (saved && Array.isArray(saved.users)) {
        runtime = {
          ...defaultRuntime,
          ...saved,
          articleComments: {
            ...defaultRuntime.articleComments,
            ...(saved.articleComments || {})
          }
        };
      }
    } catch (_err) {
      // Fallback safely to seeded runtime state if file is unreadable
    }
  }

  function save() {
    if (!persistPath) return;
    try {
      fs.writeFileSync(persistPath, JSON.stringify(runtime, null, 2), 'utf8');
    } catch (_err) {
      // Ignore write failures in read-only test scenarios
    }
  }

  function signToken(username) {
    const payload = Buffer.from(JSON.stringify({ u: username, iat: Date.now() })).toString('base64url');
    const sig = crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifyToken(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expectedSig = crypto.createHmac('sha256', sessionSecret).update(payload).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      return parsed && parsed.u ? parsed.u : null;
    } catch (_err) {
      return null;
    }
  }

  function sanitizeUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      username: user.username,
      characterName: user.characterName,
      planet: user.planet,
      avatar: user.avatar,
      power: user.power,
      goldBars: user.goldBars,
      gems: user.gems,
      redeemedCodes: user.redeemedCodes || [],
      role: user.role || 'player',
      createdAt: user.createdAt
    };
  }

  function findUser(username) {
    const target = String(username || '').trim().toLowerCase();
    return runtime.users.find((u) => u.username === target) || null;
  }

  return {
    config,
    articles,
    giftcodes,
    rankings,
    faq,
    runtime,
    normalizeText,
    hashPassword,
    verifyPassword,
    signToken,
    verifyToken,
    sanitizeUser,
    findUser,
    save
  };
}

module.exports = {
  createStore,
  normalizeText
};
