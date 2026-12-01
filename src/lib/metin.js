// Türkçe metin yardımcıları. Hem veri çekme betikleri (Node) hem Astro sayfaları kullanır,
// bu yüzden düz JavaScript.

const TR_HARF = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

export function kucukHarf(s) {
  return String(s ?? '').toLocaleLowerCase('tr-TR');
}

/** "AKÇAABAT" -> "Akçaabat", "ORHAN GAZİ" -> "Orhan Gazi", "15 NOLU KATIRLI" -> "15 Nolu Katırlı" */
export function baslikYap(s) {
  return kucukHarf(s)
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    // Ulaşımdaki kısaltmalar büyük kalsın
    .map((k) => (/^(avm|sgk|tem|iett|i̇ett|eshot|izban|i̇zban|tcdd|itü|i̇tü|ytü|odtü|deü|tsm|kyk|toki|ptt|tır|e-5|d-100|o-1|o-2|bp|ii|iii|iv)$/u.test(k) ? k.toLocaleUpperCase('tr-TR') : k.replace(/^(\p{L})/u, (h) => h.toLocaleUpperCase('tr-TR'))))
    .join(' ')
    // Tire ve parantezden sonra gelen harfi de büyüt: "Merkez-fatih" -> "Merkez-Fatih"
    .replace(/([-(/.])(\p{L})/gu, (_, a, h) => a + h.toLocaleUpperCase('tr-TR'));
}

/** URL parçası: "Gaziosmanpaşa" -> "gaziosmanpasa", "15 Nolu Katırlı" -> "15-nolu-katirli" */
export function slugYap(s) {
  return kucukHarf(s)
    .replace(/[çğıöşüâîû]/g, (h) => TR_HARF[h])
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** "YEŞİLYURT Mah." / "DERELER MH." / "ÇATAK MAH." / "OSMANGAZİ MAHALLESİ" -> "Yeşilyurt" vb. */
// Mahalle/köy olmayan tesis adları (trafo, baz istasyonu, maden ocağı, şirket vb.)
const TESIS = /(^|\s)(ÖTR|OTR|TR|TM|DM|İNŞ\.?|LTD\.?|ŞTİ\.?|A\.Ş\.?|MADENCİLİK|SULAMA|OCAĞI|İSTASYONU|TRAFOSU?|KUYUSU?|TESİSİ?|FABRİKASI?|SANTRALİ?|GES|HES|RES|DEPOSU?|POMPA)(\s|$|\.)/u;

export function mahalleTemizle(s) {
  let t = String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleUpperCase('tr-TR');
  // "BAYIRLI KÖYÜ MERKEZ MEVKİİ" / "KOÇSIRTI KÖYÜ KÜÇÜK MEZRA" -> "BAYIRLI"
  // Not: \b Türkçe harflerde (Ü, İ...) çalışmadığı için sınırlar (?=\s|$) ile yazıldı.
  t = t.replace(/^(.+?)\s+KÖYÜ(?=\s|$).*$/u, '$1');
  t = t
    .replace(/\s+(BİR KISMI|TAMAMI|KISMEN)$/u, '')
    .replace(/\s+(MAHALLESİ|MAHALLESI|MAHALLE|MAH\.?|MH\.?|KY\.?|KÖYÜ|KÖY)\s*$/u, '')
    .replace(/\s+(MAHALLESİ|MAHALLESI|MAH\.?|MH\.?|KY\.?)\s*$/u, '')
    .trim();
  if (!t || TESIS.test(t) || /ÖTR|OTR|MEVKİİ?$|MEZRASI?$|İLÇESİ|OLACAKTIR|DOĞALGAZ|BARINAĞI|İŞLETME|İŞ YER/u.test(t)) return '';
  return baslikYap(t);
}

/** "ERZİNCAN MERKEZ" (il ERZİNCAN) -> "Merkez"; "MERKEZ-FATİH" gibi ekler korunur. */
export function ilceTemizle(ilce, il) {
  let t = String(ilce ?? '').replace(/\s+/g, ' ').trim();
  const ilB = String(il ?? '').trim();
  if (ilB && kucukHarf(t).startsWith(kucukHarf(ilB) + ' ')) t = t.slice(ilB.length + 1);
  return baslikYap(t);
}

/** Bir dizi mahalle adını temizler, boşları ve tekrarları atar. */
export function mahalleListesi(adlar) {
  const gorulen = new Set();
  const sonuc = [];
  for (const a of adlar) {
    const m = mahalleTemizle(a);
    const k = slugYap(m);
    if (!m || !k || gorulen.has(k)) continue;
    gorulen.add(k);
    sonuc.push(m);
  }
  return sonuc;
}

/** Metin içinden "XXX MAH." kalıplarını yakalar (Kayseri, Aras, BEDAŞ tipi serbest metinler için). */
export function metindenMahalleler(metin) {
  const sonuc = [];
  const re = /([0-9A-ZÇĞİÖŞÜ][0-9A-ZÇĞİÖŞÜ.'’ ]{1,40}?)\s+(?:MAH\.?|MH\.?|MAHALLESİ)(?=[\s,/;)]|$)/gu;
  for (const m of String(metin ?? '').toLocaleUpperCase('tr-TR').matchAll(re)) {
    // "MERKEZ-FATİH" gibi önekleri ve baştaki "VE", "/" vb. parçaları at
    let ad = m[1].replace(/^.*\s(?:VE|İLE|\/)\s+/u, '').replace(/^.*-/, '').trim();
    ad = ad.replace(/^(?:ETKİLENECEK BÖLGELER|BÖLGELER)\s*;?\s*/u, '');
    if (ad.length >= 2) sonuc.push(ad);
  }
  return mahalleListesi(sonuc);
}

/** Saat dilimi bilgisi olmadan Türkiye saatiyle "YYYY-MM-DDTHH:mm" üretir. */
export function yerelZaman(yil, ay, gun, saat = 0, dakika = 0) {
  const p = (n) => String(n).padStart(2, '0');
  return `${yil}-${p(ay)}-${p(gun)}T${p(saat)}:${p(dakika)}`;
}

/** ISO (UTC ya da ofsetli) zamanı Türkiye saatine (UTC+3) çevirir. */
export function isodanYerel(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime()) || d.getUTCFullYear() < 2000) return null;
  const t = new Date(d.getTime() + 3 * 3600 * 1000);
  return yerelZaman(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate(), t.getUTCHours(), t.getUTCMinutes());
}

/** "03.12.2026" + "09:00" -> "2026-12-03T09:00" */
export function noktaliTarih(tarih, saat = '00:00') {
  const m = String(tarih ?? '').match(/(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  if (!m) return null;
  const s = String(saat ?? '').match(/(\d{1,2}):(\d{2})/);
  return yerelZaman(+m[3], +m[2], +m[1], s ? +s[1] : 0, s ? +s[2] : 0);
}

export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

/** "2026-12-03T09:00" -> "3 Aralık 2026 Perşembe" */
export function tarihYazi(yerel, { gun = true, yil = true } = {}) {
  const [y, a, g] = yerel.slice(0, 10).split('-').map(Number);
  const hafta = GUNLER[new Date(Date.UTC(y, a - 1, g)).getUTCDay()];
  return `${g} ${AYLAR[a - 1]}${yil ? ' ' + y : ''}${gun ? ' ' + hafta : ''}`;
}

/** Bulunma eki: "Bursa" -> "Bursa'da", "Kars" -> "Kars'ta", "Rize" -> "Rize'de", "Sanayi" -> "Sanayi'de" */
export function de(ad) {
  const k = kucukHarf(String(ad).replace(/\s*\(.*\)\s*$/, '').trim());
  const unluler = k.match(/[aeıioöuü]/g) ?? ['a'];
  const son = unluler[unluler.length - 1];
  const unlu = 'aıou'.includes(son) ? 'a' : 'e';
  const sert = /[çfhkpsşt]$/.test(k) || /\d$/.test(k);
  return `${ad}'${sert ? 't' : 'd'}${unlu}`;
}

/** Kısa, kararlı özet (kimlik üretmek için; güvenlik amaçlı değil). */
export function kisaOzet(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return (h >>> 0).toString(36);
}

export function saatYazi(yerel) {
  return yerel ? yerel.slice(11, 16) : '';
}
