// Bu bilgisayarda çalışır (Windows Görev Zamanlayıcı: "HatSaati yayın").
// İETT servisi GitHub'ın sunucularından açılmadığı için veri çekme + derleme + Cloudflare yayını burada yapılır.
// Son başarılı yayından 20 saat geçmediyse hemen çıkar. Proje klasöründe çalışır.
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const KLASOR = path.dirname(fileURLToPath(import.meta.url));
const PROJE = path.dirname(KLASOR);
const DAMGA = path.join(KLASOR, 'son-yayin.txt');
const GUNLUK = path.join(KLASOR, 'gunluk.txt');
const GIT = existsSync('C:/Program Files/Git/cmd/git.exe') ? 'C:/Program Files/Git/cmd/git.exe' : 'git';
const NODE = process.execPath;
const SAAT = 20;

const yaz = (s) => {
  console.log(s);
  if (existsSync(GUNLUK) && statSync(GUNLUK).size > 300_000) rmSync(GUNLUK);
  appendFileSync(GUNLUK, `${new Date().toLocaleString('tr-TR')}  ${s}\n`, 'utf8');
};
const kos = (komut, args) =>
  execFileSync(komut, args, { cwd: PROJE, encoding: 'utf8', windowsHide: true, timeout: 20 * 60e3, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' }, stdio: ['ignore', 'pipe', 'pipe'] });
const git = (...a) => kos(GIT, a);
const npmBin = (ad) => path.join(PROJE, 'node_modules', ...ad.split('/'));

try {
  const son = existsSync(DAMGA) ? Number(readFileSync(DAMGA, 'utf8')) : 0;
  if (!process.argv.includes('--simdi') && Date.now() - son < SAAT * 3600e3) process.exit(0);

  try { git('pull', '-q', '--rebase', '--autostash', 'origin', 'main'); } catch (e) { yaz('uyarı: git pull olmadı'); }
  const veri = kos(NODE, ['scripts/veri-cek.mjs']);
  yaz(veri.trim().split(/\r?\n/).filter((x) => /^[✓✗]/.test(x)).join(' | '));
  kos(NODE, [npmBin('vitest/vitest.mjs'), 'run']);
  kos(NODE, [npmBin('astro/bin/astro.mjs'), 'build']);
  const yayin = kos(NODE, [npmBin('wrangler/bin/wrangler.js'), 'deploy']);
  if (!/hatsaati\.com\.tr/.test(yayin)) throw new Error('wrangler çıktısı beklenmedik: ' + yayin.slice(-300));
  git('add', 'data/');
  try {
    git('commit', '-q', '-m', 'Veri güncellemesi (bilgisayar)');
    git('push', '-q', 'origin', 'HEAD:main');
  } catch (e) { /* değişiklik yok ya da gönderilemedi; yayın yine de yapıldı */ }
  writeFileSync(DAMGA, String(Date.now()));
  yaz('yayınlandı');
} catch (e) {
  yaz('HATA: ' + String(e.stderr || e.stdout || e.message).trim().slice(0, 600));
  process.exit(1);
}
