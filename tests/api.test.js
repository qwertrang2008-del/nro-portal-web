const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');

async function startTestServer() {
  const { app } = createApp({ persistPath: null, sessionSecret: 'test-secret-key' });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { server, baseUrl };
}

test('SPA routes and static assets respond 200', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    for (const route of ['/', '/forum', '/giftcode', '/bang-xep-hang', '/gioi-thieu', '/users/feedback', '/dang-nhap', '/choi-ngay', '/iphone', '/vps']) {
      const res = await fetch(`${baseUrl}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}`);
      const html = await res.text();
      assert.match(html, /NRO Sky/);
    }
    const imgRes = await fetch(`${baseUrl}/images/logo.png`);
    assert.equal(imgRes.status, 200);
  } finally {
    server.close();
  }
});

test('Config, articles filtering, and article detail APIs work', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const cfg = await (await fetch(`${baseUrl}/api/config`)).json();
    assert.equal(cfg.brand.name, 'NRO Sky');

    const news = await (await fetch(`${baseUrl}/api/articles?category=news&limit=3`)).json();
    assert.equal(news.items.length, 3);
    assert.ok(news.pagination.total >= 3);

    const guides = await (await fetch(`${baseUrl}/api/articles?category=guide`)).json();
    assert.ok(guides.items.every((i) => i.category === 'guide'));

    const detail = await (await fetch(`${baseUrl}/api/articles/su-kien-black-friday-2026`)).json();
    assert.equal(detail.slug, 'su-kien-black-friday-2026');
    assert.ok(Array.isArray(detail.comments));
  } finally {
    server.close();
  }
});

test('Auth, comments, and giftcode redemption enforce rules properly', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    // Unauthenticated giftcode redeem should fail 401
    const unauthRedeem = await fetch(`${baseUrl}/api/giftcodes/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'nangcap' })
    });
    assert.equal(unauthRedeem.status, 401);

    // Login with seeded demo user
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'chienbinh', password: '123456' })
    });
    assert.equal(loginRes.status, 200);
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];

    // Redeem code 'nangcap' once -> 200
    const redeem1 = await fetch(`${baseUrl}/api/giftcodes/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ code: 'nangcap' })
    });
    assert.equal(redeem1.status, 200);
    const redeemData = await redeem1.json();
    assert.equal(redeemData.status, 'success');
    assert.ok(redeemData.user.redeemedCodes.includes('nangcap'));

    // Redeem duplicate code -> 409
    const redeem2 = await fetch(`${baseUrl}/api/giftcodes/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ code: 'nangcap' })
    });
    assert.equal(redeem2.status, 409);

    // Post article comment
    const commentRes = await fetch(`${baseUrl}/api/articles/su-kien-black-friday-2026/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ content: 'Bài viết hướng dẫn rất chi tiết!' })
    });
    assert.equal(commentRes.status, 201);
  } finally {
    server.close();
  }
});

test('Rankings search, feedback submission, and chatbot responses work', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const rankRes = await (await fetch(`${baseUrl}/api/rankings?q=vegeta`)).json();
    assert.equal(rankRes.boards[1].entries.length, 1);
    assert.equal(rankRes.boards[1].entries[0].name, 'vegeta');

    const fbPost = await fetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: 'Đề xuất tính năng',
        author: 'TestPlayer',
        title: 'Thêm tính năng bang hội',
        content: 'Mong Admin bổ sung bảng xếp hạng bang hội hàng tuần.'
      })
    });
    assert.equal(fbPost.status, 201);

    const chatHello = await (await fetch(`${baseUrl}/api/chatbot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'hello' })
    })).json();
    assert.equal(chatHello.success, true);
    assert.ok(chatHello.goi_y.length >= 3);

    const chatAsk = await (await fetch(`${baseUrl}/api/chatbot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ask', question: 'tải game trên iphone' })
    })).json();
    assert.equal(chatAsk.success, true);
    assert.equal(chatAsk.loai, 'qa');
    assert.match(chatAsk.tra_loi, /\.ipa/);
  } finally {
    server.close();
  }
});
