const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'шаблон');
const output = path.join(root, 'docs');
fs.mkdirSync(path.join(output, 'assets'), {recursive: true});
const publicFiles = ['index.html', 'services.html', 'service.html', 'works.html', 'contacts.html', 'styles.css', 'app.js', 'contact-validation.js', 'admin.css', 'assets/favicon.svg'];
const versionedAssets = ['app.js', 'contact-validation.js', 'config.js', 'styles.css'];
const assetVersions = Object.fromEntries(versionedAssets.map(file => [file, crypto.createHash('sha256').update(fs.readFileSync(path.join(source, file))).digest('hex').slice(0, 12)]));
for (const file of publicFiles) {
  if (file.endsWith('.html')) {
    let html = fs.readFileSync(path.join(source, file), 'utf8');
    for (const asset of versionedAssets) html = html.replace(`="${asset}"`, `="${asset}?v=${assetVersions[asset]}"`);
    fs.writeFileSync(path.join(output, file), html);
  } else fs.copyFileSync(path.join(source, file), path.join(output, file));
}
const context = {window: {}};
vm.runInNewContext(fs.readFileSync(path.join(source, 'config.js'), 'utf8'), context);
const settings = JSON.parse(JSON.stringify(context.window.SITE));
settings.demo = true;
settings.bookingEnabled = false; // GitHub Pages does not run the Telegram backend.
for (const field of ['heroPhoto', 'workshopPhoto']) settings[field] = '';
for (const work of settings.works || []) work.photo = '';
fs.writeFileSync(path.join(output, 'config.js'), 'window.SITE = ' + JSON.stringify(settings, null, 2).replace(/</g, '\\u003c') + ';\n');
fs.writeFileSync(path.join(output, 'admin.html'), `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#070a12"><title>Управление сайтом — демоверсия</title><link rel="icon" href="assets/favicon.svg"><link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="admin.css"></head>
<body class="admin-page"><main class="admin-start-help"><a class="admin-brand" href="index.html"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span><span>ТОЧКА<small>ПРИМЕР ВАШЕГО САЙТА</small></span></a><p class="admin-kicker" style="margin-top:42px">ДЕМОНСТРАЦИОННАЯ ВЕРСИЯ</p><h1>Ваш сайт.<br>Ваши настройки.</h1><p>В полной версии вы сможете менять тексты, фотографии, услуги и цены, указывать адрес на карте и получать заявки в Telegram.</p><p>После покупки мы адаптируем шаблон под ваш автосервис и передадим личный доступ к панели управления. Эта демонстрация не принимает заявки и не сохраняет изменения.</p><a class="button button-accent" href="index.html">Вернуться на сайт</a></main></body></html>\n`);
fs.mkdirSync(path.join(output, 'admin'), {recursive: true});
fs.writeFileSync(path.join(output, 'admin', 'index.html'), '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url=../admin.html"><title>Админ-панель демо</title></head><body><a href="../admin.html">Открыть описание админ-панели</a></body></html>\n');
fs.writeFileSync(path.join(output, '.nojekyll'), '');
for (const page of publicFiles.filter(file => file.endsWith('.html')).concat('admin.html')) {
  const html = fs.readFileSync(path.join(output, page), 'utf8');
  for (const [, href] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    if (!/^(https?:|data:|mailto:|tel:)/.test(href)) assert.ok(fs.existsSync(path.join(output, href.split(/[?#]/)[0])), page + ': missing ' + href);
  }
}
assert.equal(settings.demo, true);
assert.equal(settings.bookingEnabled, false);
for (const privateFile of ['data', 'server.cjs', 'admin.js', 'lib']) assert.ok(!fs.existsSync(path.join(output, privateFile)), 'Unexpected private file in demo: ' + privateFile);
console.log('PASS: GitHub Pages demo built in docs; links checked; live submissions disabled; server data excluded.');
