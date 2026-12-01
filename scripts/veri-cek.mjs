// Açık veri kaynaklarından hat ve hareket saatlerini çeker, data/ klasörüne yazar.
//   data/<sehir>.json  — o şehrin hatları (çekim başarısızsa önceki dosya korunur)
//   data/durum.json    — kaynak başına son durum
// Kullanım: node scripts/veri-cek.mjs [istanbul|izmir ...] [--sinir=20]
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { iettCek } from './kaynaklar/iett.mjs';
import { eshotCek } from './kaynaklar/eshot.mjs';

const VERI = new URL('../data/', import.meta.url);
mkdirSync(VERI, { recursive: true });
const oku = (ad, v) => (existsSync(new URL(ad, VERI)) ? JSON.parse(readFileSync(new URL(ad, VERI), 'utf8')) : v);
const yaz = (ad, v) => writeFileSync(new URL(ad, VERI), JSON.stringify(v) + '\n');

/** Türkiye saati "YYYY-MM-DDTHH:mm" */
const simdi = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 16);

const argumanlar = process.argv.slice(2);
const sinir = Number(argumanlar.find((a) => a.startsWith('--sinir='))?.split('=')[1]) || Infinity;
const secili = argumanlar.filter((a) => !a.startsWith('--'));

const KAYNAKLAR = {
  istanbul: { cek: () => iettCek({ sinir }), enAz: 300 },
  izmir: { cek: () => eshotCek({ bugun: simdi().slice(0, 10) }), enAz: 200 },
};

const durum = oku('durum.json', { kaynaklar: {} });
let hataVar = false;
for (const [sehir, k] of Object.entries(KAYNAKLAR)) {
  if (secili.length && !secili.includes(sehir)) continue;
  const t0 = Date.now();
  try {
    const sonuc = await k.cek();
    const dolu = sonuc.hatlar.filter((h) => Object.values(h.saatler).some((g) => g[0].length + g[1].length > 0));
    // Kaynak yarım döndüyse (ör. servis kısmen çöktü) eski veriyi ezme
    const onceki = oku(`${sehir}.json`, null);
    const yeterli = sinir !== Infinity || dolu.length >= k.enAz || !onceki;
    if (!yeterli) throw new Error(`yalnızca ${dolu.length} dolu hat geldi (en az ${k.enAz} beklenir); önceki veri korunuyor`);
    // Bu çekimde saati gelmeyen ama önceden olan hatları 14 gün koru (geçici servis hatası)
    const esik = new Date(Date.now() + 3 * 3600e3 - 14 * 86400e3).toISOString().slice(0, 10);
    const yeni = new Map(dolu.map((h) => [h.kod, { ...h, gorulme: simdi().slice(0, 10) }]));
    for (const h of onceki?.hatlar ?? []) {
      if (!yeni.has(h.kod) && (h.gorulme ?? '') >= esik && sinir === Infinity) yeni.set(h.kod, h);
    }
    const hatlar = [...yeni.values()].sort((a, b) => a.kod.localeCompare(b.kod, 'tr', { numeric: true }));
    yaz(`${sehir}.json`, { guncelleme: simdi(), kaynakTarihleri: sonuc.kaynakTarihleri ?? [], hatlar });
    durum.kaynaklar[sehir] = { basarili: true, zaman: simdi(), hat: hatlar.length, saatsiz: sonuc.hatlar.length - dolu.length, hata: sonuc.hatalar.slice(0, 5).join(' | ') };
    console.log(`✓ ${sehir}: ${hatlar.length} hat (${sonuc.hatlar.length - dolu.length} hatta saat yok, ${sonuc.hatalar.length} hata) — ${((Date.now() - t0) / 1000).toFixed(0)} sn`);
  } catch (e) {
    hataVar = true;
    durum.kaynaklar[sehir] = { ...(durum.kaynaklar[sehir] ?? {}), basarili: false, hataZamani: simdi(), hata: String(e.message).slice(0, 300) };
    console.log(`✗ ${sehir}: ${e.message}`);
  }
}
yaz('durum.json', { ...durum, guncelleme: simdi() });
if (hataVar && !existsSync(new URL('istanbul.json', VERI)) && !existsSync(new URL('izmir.json', VERI))) process.exit(1);
