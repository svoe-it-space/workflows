// Запускається з кореня репозиторію сайту: node check.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const problems = [];
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (['.git', '.svoe', 'node_modules'].includes(e.name)) return [];
    const path = join(dir, e.name);
    return e.isDirectory() ? walk(path) : [path];
  });

// apiKey із вебналаштувань firebaseConfig публічний за задумом, тому його тут немає.
const secrets = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'приватний ключ'],
  [/\bsk-[A-Za-z0-9_-]{32,}/, 'секретний API-ключ'],
  [/\b(ghp|gho|github_pat)_[A-Za-z0-9_]{30,}/, 'токен GitHub'],
];

for (const file of walk('.')) {
  if (statSync(file).size > 1_000_000) {
    if (file.startsWith('site')) problems.push(`${file}: файл більший за 1 МБ, стисніть його`);
    continue;
  }
  const text = readFileSync(file, 'utf8');
  for (const [pattern, label] of secrets) {
    if (pattern.test(text)) problems.push(`${file}: знайдено ${label}. Видаліть і замініть його.`);
  }
}

if (!existsSync('site/index.html')) problems.push('немає файлу site/index.html');

for (const file of existsSync('site') ? walk('site').filter((f) => f.endsWith('.html') && !/google[0-9a-f]+\.html$/.test(f)) : []) {
  const html = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  if (!/<html[^>]*\slang=/i.test(html)) problems.push(`${file}: немає lang у тегу <html>`);
  if (!/<title>\s*[^<\s]/i.test(html)) problems.push(`${file}: немає заголовка <title>`);
  if (!/<meta[^>]*name=["']description["'][^>]*content=["'][^"']+/i.test(html)) {
    problems.push(`${file}: немає опису (meta description)`);
  }
  for (const [, link] of html.matchAll(/\s(?:href|src)=["']([^"']*)["']/gi)) {
    if (!link || /^(__SITE_URL__|#|\/\/|[a-z][a-z0-9+.-]*:)/i.test(link)) continue;
    const clean = decodeURI(link.split(/[?#]/)[0]);
    if (!clean) continue;
    let target = clean.startsWith('/') ? join('site', clean) : resolve(dirname(file), clean);
    if (existsSync(target) && statSync(target).isDirectory()) target = join(target, 'index.html');
    if (!existsSync(target)) problems.push(`${file}: посилання "${link}" веде на файл, якого немає`);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Перевірку пройдено.');
