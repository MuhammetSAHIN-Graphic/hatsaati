// Derleme sırasında data/*.json dosyalarını okuyup sayfalar için dizinler kurar.
import istanbulHam from '../../data/istanbul.json';
import izmirHam from '../../data/izmir.json';
import { SEHIRLER } from '../config/site.js';
import { slugYap } from './metin.js';
import { tipikAralik, servisDakikalari, servisSirasi, dakika } from './saat.js';

const HAM = { istanbul: istanbulHam, izmir: izmirHam };

/** Hat sayfasının adresi: /istanbul/15f-otobus-saatleri/ */
export const hatUrl = (sehir, h) => `/${sehir}/${h.slug}-${h.tur === 'Metrobüs' ? 'metrobus' : 'otobus'}-saatleri/`;

/** Türü sözcük olarak: "otobüs", "metrobüs" */
export const turKelime = (h) => (h.tur === 'Metrobüs' ? 'metrobüs' : 'otobüs');

function zenginlestir(sehir, ham) {
  // Sıralama kuralı değişirse eski veri dosyaları da doğru sıralansın diye derlemede yeniden sıralanır
  const h = { ...ham, saatler: Object.fromEntries(Object.entries(ham.saatler).map(([g, yonler]) => [g, yonler.map((l) => servisSirasi(l))])) };
  const hi = h.saatler.hi ?? [[], []];
  const tum = ['hi', 'ct', 'pz'].flatMap((g) => h.saatler[g] ?? [[], []]).flat();
  const geceSeferi = tum.some((s) => {
    const d = dakika(s);
    return d >= 60 && d < 300; // 01:00–05:00 arası kalkış
  });
  // Tek uçtan planlanan hatlar: bir yönde öbürünün %15'inden az kalkış varsa o yön "planlı değil" sayılır
  // (İETT'de araçlar çoğu hatta karşı uca varınca döner; o uçtaki 1-2 kayıt yanıltıcı olur).
  const yonToplam = [0, 1].map((y) => ['hi', 'ct', 'pz'].reduce((t, g) => t + (h.saatler[g]?.[y]?.length ?? 0), 0));
  let planliDegil = null;
  for (const y of [0, 1]) if (yonToplam[1 - y] >= 10 && yonToplam[y] < yonToplam[1 - y] * 0.15) planliDegil = y;
  if (yonToplam[0] === 0 && yonToplam[1] > 0) planliDegil = 0;
  if (yonToplam[1] === 0 && yonToplam[0] > 0) planliDegil = 1;
  return {
    ...h,
    planliDegil,
    sehir,
    url: hatUrl(sehir, h),
    seferSayisi: Object.fromEntries(['hi', 'ct', 'pz'].map((g) => [g, (h.saatler[g]?.[0].length ?? 0) + (h.saatler[g]?.[1].length ?? 0)])),
    aralik: [tipikAralik(hi[0]), tipikAralik(hi[1])],
    gece: geceSeferi || !!h.baykus,
    yonler: [`${h.bas} → ${h.bit}`, `${h.bit} → ${h.bas}`],
    kalkis: [h.bas, h.bit],
  };
}

export const sehirler = SEHIRLER.map((s) => {
  const ham = HAM[s.slug] ?? { hatlar: [] };
  return { ...s, guncelleme: ham.guncelleme, kaynakTarihleri: ham.kaynakTarihleri ?? [], hatlar: ham.hatlar.map((h) => zenginlestir(s.slug, h)) };
});

export const sehirBul = (slug) => sehirler.find((s) => s.slug === slug);

/** Sitenin son güncellemesi (en yeni şehir verisi) */
export const GUNCELLEME = sehirler.map((s) => s.guncelleme).filter(Boolean).sort().pop() ?? '2026-12-01T00:00';

export const tumHatlar = sehirler.flatMap((s) => s.hatlar);

/** İlk ve son sefer (servis sırasına göre) */
export function ilkSon(liste) {
  if (!liste?.length) return null;
  return { ilk: liste[0].slice(0, 5), son: liste[liste.length - 1].slice(0, 5) };
}

/** Benzer hatlar: aynı uç durağı paylaşanlar, sonra kodu benzeyenler */
export function benzerHatlar(h, adet = 12) {
  const s = sehirBul(h.sehir);
  const uclar = new Set([slugYap(h.bas), slugYap(h.bit)]);
  const ayniUc = s.hatlar.filter((x) => x.kod !== h.kod && (uclar.has(slugYap(x.bas)) || uclar.has(slugYap(x.bit))));
  const onEk = h.kod.match(/^\d+/)?.[0];
  const benzerKod = s.hatlar.filter((x) => x.kod !== h.kod && onEk && x.kod.match(/^\d+/)?.[0] === onEk);
  const sonuc = [];
  for (const x of [...ayniUc, ...benzerKod]) if (!sonuc.includes(x) && sonuc.length < adet) sonuc.push(x);
  return sonuc;
}

/** Uç durak / semt adları (şehir sayfasında "durağa göre hatlar") */
export function ucDuraklar(sehirSlug) {
  const s = sehirBul(sehirSlug);
  const harita = new Map();
  for (const h of s.hatlar) {
    for (const ad of [h.bas, h.bit]) {
      const k = slugYap(ad);
      if (!k) continue;
      if (!harita.has(k)) harita.set(k, { slug: k, ad, hatlar: [] });
      if (!harita.get(k).hatlar.includes(h)) harita.get(k).hatlar.push(h);
    }
  }
  return [...harita.values()].sort((a, b) => b.hatlar.length - a.hatlar.length || a.ad.localeCompare(b.ad, 'tr'));
}

/** İzmir ilçeleri (hattın geçtiği ilçeler) */
export function ilceler(sehirSlug) {
  const s = sehirBul(sehirSlug);
  const harita = new Map();
  for (const h of s.hatlar) {
    for (const ad of h.ilceler ?? []) {
      const k = slugYap(ad);
      if (!harita.has(k)) harita.set(k, { slug: k, ad, hatlar: [] });
      harita.get(k).hatlar.push(h);
    }
  }
  return [...harita.values()].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
}

/** Hattın kodunu sıralamak için: "15F" < "15KÇ" < "16" */
export const kodSirala = (a, b) => a.kod.localeCompare(b.kod, 'tr', { numeric: true });

export { servisDakikalari };
