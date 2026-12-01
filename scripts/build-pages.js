const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DOCS_DIR = path.join(ROOT, 'docs');
const STATIC_DATA_DIR = path.join(DOCS_DIR, 'static-data');

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, dstPath);
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

fs.rmSync(DOCS_DIR, { recursive: true, force: true });
copyDir(PUBLIC_DIR, DOCS_DIR);
fs.mkdirSync(STATIC_DATA_DIR, { recursive: true });

fs.copyFileSync(path.join(ROOT, 'config', 'site.config.json'), path.join(STATIC_DATA_DIR, 'config.json'));
for (const file of ['articles.json', 'giftcodes.json', 'rankings.json', 'faq.json', 'pages.json']) {
  fs.copyFileSync(path.join(ROOT, 'data', file), path.join(STATIC_DATA_DIR, file));
}

const indexPath = path.join(DOCS_DIR, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
html = html
  .replace('<meta name="nro-static" content="false">', '<meta name="nro-static" content="true">')
  .replace(/(href|src)="\/(Assets|images)\//g, '$1="./$2/');

fs.writeFileSync(indexPath, html, 'utf8');

const redirect404 = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <title>Đang chuyển hướng...</title>
  <script>
    (function () {
      var parts = location.pathname.split('/').filter(Boolean);
      var base = parts.length > 0 ? '/' + parts[0] : '';
      var route = '/' + parts.slice(1).join('/');
      location.replace(location.origin + base + '/#' + route + location.search);
    })();
  </script>
</head>
<body></body>
</html>
`;
fs.writeFileSync(path.join(DOCS_DIR, '404.html'), redirect404, 'utf8');
fs.writeFileSync(path.join(DOCS_DIR, '.nojekyll'), '', 'utf8');

console.log('Built static GitHub Pages bundle in docs/');
