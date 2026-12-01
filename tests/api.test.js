const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');

async function startTestServer() {
  const { app } = createApp({ persistPath: null, sessionSecret: 'test-secret-key' });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

test('API endpoints & 1:1 NRO Băng routes behave accurately', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.service, 'NRO Băng');

    const cfg = await (await fetch(`${baseUrl}/api/config`)).json();
    assert.equal(cfg.brand.name, 'NRO Băng');
    assert.equal(cfg.downloads.length, 4);

    // Rich pages /vps and /iphone
    const vpsPage = await (await fetch(`${baseUrl}/api/pages/vps`)).json();
    assert.equal(vpsPage.title, 'VPS NRO Băng');
    assert.match(vpsPage.contentHtml, /vps-manager-1\.png/);

    const iphonePage = await (await fetch(`${baseUrl}/api/pages/iphone`)).json();
    assert.equal(iphonePage.title, 'Cài đặt NRO Băng trên iPhone');
    assert.match(iphonePage.ipaUrl, /download\.php\?platform=iphone/);

    // Direct HTML SPA routes including /api/login.php and root /:slug
    for (const htmlRoute of ['/', '/forum', '/api/login.php', '/game/index', '/vps', '/iphone', '/su-kien-black-friday']) {
      const htmlRes = await fetch(`${baseUrl}${htmlRoute}`);
      assert.equal(htmlRes.status, 200, `Expected 200 for HTML route ${htmlRoute}`);
      const html = await htmlRes.text();
      assert.match(html, /id="app-root"/);
    }

    // News pagination (9 per page, 16 news total across 2 pages)
    const newsPage1 = await (await fetch(`${baseUrl}/api/articles?category=news&limit=9&page=1`)).json();
    assert.equal(newsPage1.items.length, 9);
    assert.equal(newsPage1.pagination.total, 16);
    assert.equal(newsPage1.pagination.totalPages, 2);
    assert.equal(newsPage1.items[0].slug, 'su-kien-black-friday');
    assert.equal(newsPage1.items[0].isNew, true);

    const newsPage2 = await (await fetch(`${baseUrl}/api/articles?category=news&limit=9&page=2`)).json();
    assert.equal(newsPage2.items.length, 7);

    // Guides
    const guides = await (await fetch(`${baseUrl}/api/articles?category=guide&limit=12`)).json();
    assert.equal(guides.items.length, 6);

    // Article detail
    const blackFriday = await (await fetch(`${baseUrl}/api/articles/su-kien-black-friday`)).json();
    assert.equal(blackFriday.title, 'Sự Kiện Black Friday');
    assert.equal(blackFriday.pinned, true);

    // Giftcodes & rankings
    const gifts = await (await fetch(`${baseUrl}/api/giftcodes`)).json();
    assert.equal(gifts.items.length, 8);
    assert.equal(gifts.items[0].code, 'nangcap');

    const rankings = await (await fetch(`${baseUrl}/api/rankings`)).json();
    assert.equal(rankings.boards.length, 2);
    assert.equal(rankings.boards[0].title, 'TOP TRI ÂN');
    assert.equal(rankings.boards[0].entries.length, 10);
    assert.equal(rankings.boards[1].title, 'ĐUA TOP SENI');
    assert.equal(rankings.boards[1].entries.length, 10);

    // Chatbot numeric FAQ IDs
    const hello = await (await fetch(`${baseUrl}/api/chatbot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'hello' })
    })).json();
    assert.equal(hello.success, true);
    assert.ok(hello.goi_y.some((g) => g.id === 1006));

    const picked = await (await fetch(`${baseUrl}/api/chatbot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'pick', id: 1007 })
    })).json();
    assert.equal(picked.loai, 'qa');
    assert.match(picked.tra_loi, /zalo\.me/i);

    const asked = await (await fetch(`${baseUrl}/api/chatbot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ask', question: 'giftcode tan thu' })
    })).json();
    assert.equal(asked.loai, 'qa');

    // Login & session cookie flow
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'chienbinh', password: '123456' })
    });
    assert.equal(loginRes.status, 200);
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];
    const loginData = await loginRes.json();
    assert.equal(loginData.user.characterName, 'DragonBang');
    assert.equal(loginData.user.avatar, '/images/avatar/traidat.png');

    // Authenticated giftcode redeem & duplicate check
    const redeemRes = await fetch(`${baseUrl}/api/giftcodes/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ code: 'nangcap' })
    });
    assert.equal(redeemRes.status, 200);

    const dupRes = await fetch(`${baseUrl}/api/giftcodes/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ code: 'nangcap' })
    });
    assert.equal(dupRes.status, 409);

    // Post article comment
    const commentRes = await fetch(`${baseUrl}/api/articles/su-kien-black-friday/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ content: 'Sự kiện quá xịn luôn admin!' })
    });
    assert.equal(commentRes.status, 201);

    // Register & feedback
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'newplayer1', password: 'secret123', characterName: 'GoHan', planet: 'Xayda' })
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.equal(regData.user.avatar, '/images/avatar/xayda.png');

    const fbRes = await fetch(`${baseUrl}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ category: 'Sự kiện & Giftcode', title: 'Thêm giftcode tuần mới', content: 'Mong Admin cập nhật thêm nhiều giftcode sự kiện cuối tuần.' })
    });
    assert.equal(fbRes.status, 201);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
