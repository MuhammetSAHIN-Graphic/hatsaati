// Sefer saati yardımcıları (veri betikleri, sayfalar ve testler ortak kullanır).

/** "06:20" -> 380 */
export const dakika = (s) => {
  const [h, m] = String(s).slice(0, 5).split(':').map(Number);
  return h * 60 + m;
};

/** 380 -> "06:20" (24 saati aşanları sarar) */
export const saatYaz = (dk) => {
  const d = ((dk % 1440) + 1440) % 1440;
  return `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
};

/**
 * Bir günün kalkış saatlerini servis gününe göre sıralar: gece yarısından sonraki seferler
 * (ör. 00:30, 01:15) listenin sonuna gelir. Servis günü, saatler arasındaki en büyük boşluğun
 * bittiği yerde başlar; böylece 24 saat çalışan hatlar da doğru sıralanır.
 * Girdi: "HH:MM" ya da "HH:MM*2" (varyant işaretli) dizgeleri. Çıktı: aynı dizgeler, tekrarsız.
 */
export function servisSirasi(saatler) {
  const tekil = [...new Set(saatler)].sort((a, b) => dakika(a) - dakika(b) || a.localeCompare(b));
  if (tekil.length < 2) return tekil;
  // Önce sabah 03:30–08:00 arasında, öncesinde en az 60 dk boşluk olan bir başlangıç aranır
  // (ör. 15F: 21:30 · 01:00 · 04:00 → gün 04:00'te başlar, 01:00 gece seferi olarak sona gider).
  const bosluklar = tekil.map((s, i) => (dakika(s) - dakika(tekil[(i - 1 + tekil.length) % tekil.length]) + 1440) % 1440 || 1440);
  let enBuyuk = -1;
  let basla = 0;
  for (const sabah of [true, false]) {
    for (let i = 0; i < tekil.length; i++) {
      const d = dakika(tekil[i]);
      if (sabah && (bosluklar[i] < 60 || d < 210 || d > 480)) continue;
      if (bosluklar[i] > enBuyuk) {
        enBuyuk = bosluklar[i];
        basla = i;
      }
    }
    if (enBuyuk >= 0) break;
  }
  // Boşluk gece yarısından önce başlıyorsa (ör. 23:00 -> 05:30) normal sıra kalsın
  const sira = [...tekil.slice(basla), ...tekil.slice(0, basla)];
  return sira;
}

/** Servis sırasındaki saatleri "servis dakikası"na çevirir (gece yarısını geçenler +1440). */
export function servisDakikalari(sirali) {
  const sonuc = [];
  let ek = 0;
  let onceki = -1;
  for (const s of sirali) {
    let d = dakika(s) + ek;
    if (d < onceki) {
      ek += 1440;
      d += 1440;
    }
    sonuc.push(d);
    onceki = d;
  }
  return sonuc;
}

/** Yoğun saatlerdeki (07:00–20:00) tipik sefer aralığı, dakika. Yeterli sefer yoksa null. */
export function tipikAralik(sirali) {
  const d = servisDakikalari(sirali.map((s) => s.slice(0, 5))).filter((x) => x >= 420 && x <= 1200);
  if (d.length < 3) return null;
  const farklar = [];
  for (let i = 1; i < d.length; i++) if (d[i] > d[i - 1]) farklar.push(d[i] - d[i - 1]);
  if (!farklar.length) return null;
  farklar.sort((a, b) => a - b);
  return farklar[Math.floor(farklar.length / 2)];
}

/** Saatleri saat başlığına göre gruplar: [["06", ["06:00","06:20*1"]], ...] (servis sırasıyla) */
export function saateGore(sirali) {
  const gruplar = [];
  for (const s of sirali) {
    const h = s.slice(0, 2);
    const son = gruplar[gruplar.length - 1];
    if (son && son[0] === h) son[1].push(s);
    else gruplar.push([h, [s]]);
  }
  return gruplar;
}

export const GUN_TIPLERI = [
  { kod: 'hi', ad: 'Hafta içi', uzun: 'Hafta içi (Pazartesi–Cuma)' },
  { kod: 'ct', ad: 'Cumartesi', uzun: 'Cumartesi' },
  { kod: 'pz', ad: 'Pazar', uzun: 'Pazar' },
];
