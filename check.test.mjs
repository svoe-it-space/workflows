// Запуск: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = join(dirname(fileURLToPath(import.meta.url)), 'check.mjs');
const page = (body = '', head = '<title>Олена</title><meta name="description" content="Шию сукні">') =>
  `<!doctype html><html lang="uk"><head>${head}</head><body>${body}</body></html>`;

// Створює тимчасовий сайт із файлів, запускає перевірку й повертає результат.
function check(files) {
  const root = mkdtempSync(join(tmpdir(), 'svoe-'));
  try {
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, name)), { recursive: true });
      writeFileSync(join(root, name), content);
    }
    const run = spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });
    return { ok: run.status === 0, out: run.stdout + run.stderr };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('звичайний сайт проходить без попереджень', () => {
  const { ok, out } = check({
    'site/index.html': page('<a href="about.html">Про мене</a><a href="https://example.com">e</a><a href="#top">t</a>'),
    'site/about.html': page('<a href="/">Головна</a>'),
  });
  assert.ok(ok, out);
  assert.doesNotMatch(out, /::warning::/);
});

test('без головної сторінки сайт не публікується', () => {
  const { ok, out } = check({ 'README.md': 'x' });
  assert.ok(!ok);
  assert.match(out, /немає файлу site\/index\.html/);
});

test('посилання на файл, якого немає, зупиняє публікацію', () => {
  const { ok, out } = check({ 'site/index.html': page('<img src="foto.jpg" alt="">') });
  assert.ok(!ok);
  assert.match(out, /foto\.jpg/);
});

test('сторінка потребує lang, title та опису', () => {
  const { ok, out } = check({ 'site/index.html': '<!doctype html><html><head></head><body></body></html>' });
  assert.ok(!ok);
  assert.match(out, /немає lang/);
  assert.match(out, /немає заголовка/);
  assert.match(out, /немає опису/);
});

test('ключі та токени зупиняють публікацію', () => {
  // Рядки зібрано з частин, щоб у самому файлі не було нічого схожого на ключ.
  for (const secret of ['-----BEGIN ' + 'PRIVATE KEY-----', 'ghp_' + 'a'.repeat(36), 'sk-' + 'b'.repeat(40)]) {
    const { ok, out } = check({ 'site/index.html': page(), 'notes.txt': secret });
    assert.ok(!ok, secret);
    assert.match(out, /notes\.txt/);
  }
});

test('вебналаштування Firebase дозволені', () => {
  const { ok, out } = check({ 'site/index.html': page(), 'site/js/c.js': `apiKey: '${'AIza' + 'c'.repeat(35)}'` });
  assert.ok(ok, out);
});

test('текст із заготовки дає попередження, але не зупиняє', () => {
  const { ok, out } = check({ 'site/index.html': page('<h1>Ваше імʼя</h1>') });
  assert.ok(ok, out);
  assert.match(out, /::warning::.*Ваше імʼя/);
});

test('фото понад 300 КБ дає попередження, файл понад 1 МБ зупиняє', () => {
  const big = check({ 'site/index.html': page(), 'site/a.jpg': Buffer.alloc(400_000) });
  assert.ok(big.ok, big.out);
  assert.match(big.out, /::warning::.*300 КБ/);
  const huge = check({ 'site/index.html': page(), 'site/a.jpg': Buffer.alloc(1_100_000) });
  assert.ok(!huge.ok);
});

test('файл підтвердження Google не перевіряється', () => {
  const { ok, out } = check({ 'site/index.html': page(), 'site/google0123abcd.html': 'google-site-verification' });
  assert.ok(ok, out);
});
