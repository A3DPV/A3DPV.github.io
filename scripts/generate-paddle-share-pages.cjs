const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const assetRoot = process.argv[2] ? path.resolve(process.argv[2]) : root;
const origin = 'https://a3dpv.github.io/';
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/catalog.js'), 'utf8'), { window });

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

for (const [id, paddle] of Object.entries(window.PADDLE_LAB_CATALOG)) {
  const imagePath = paddle.thumbnail;
  if (!/^[a-z0-9-]+$/.test(id) || !/^images\/[a-z0-9-]+\.webp$/.test(imagePath) ||
      !fs.existsSync(path.join(assetRoot, imagePath))) {
    throw new Error('Missing or invalid preview image for ' + id);
  }
  const url = origin + 'paddles/' + id + '/';
  const image = origin + imagePath;
  const viewer = '../../#viewer/' + id;
  const name = escapeHtml(paddle.name);
  const description = 'Inspect the ' + name + ' in 3D or compare it with another paddle.';
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} | 3D Paddle Lab</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="3D Paddle Lab">
<meta property="og:title" content="${name}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/webp">
<meta property="og:image:alt" content="Front view of the ${name}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${name}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${image}">
<link rel="canonical" href="${url}">
<script>location.replace(${JSON.stringify(viewer)});</script>
</head>
<body><a href="${viewer}">Open ${name} in 3D Paddle Lab</a></body>
</html>
`;
  const directory = path.join(root, 'paddles', id);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'index.html'), html);
}
console.log('Generated share previews for ' + Object.keys(window.PADDLE_LAB_CATALOG).length + ' paddles.');
