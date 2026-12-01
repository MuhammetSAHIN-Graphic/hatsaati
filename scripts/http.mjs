// Ortak HTTP yardımcısı. Kaynaklar belediyelerin açık veri servisleri; yine de kibar davranırız:
// istekler arasında bekleriz, kendimizi tarayıcı gibi göstermeyiz.

export const KULLANICI_AJANI = 'Mozilla/5.0 (compatible; HatSaatiBot/0.1; +acik veri derleyici)';

export const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

export async function getir(url, { method = 'GET', body, headers = {}, zamanAsimi = 60000, deneme = 3 } = {}) {
  let sonHata;
  for (let i = 0; i < deneme; i++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), zamanAsimi);
    try {
      const res = await fetch(url, {
        method,
        body,
        headers: { 'User-Agent': KULLANICI_AJANI, 'Accept-Language': 'tr-TR,tr;q=0.9', ...headers },
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(`${method} ${url} -> HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      sonHata = e;
      await bekle(1500 * (i + 1));
    } finally {
      clearTimeout(t);
    }
  }
  throw sonHata;
}

export async function getirJson(url, secenek) {
  return JSON.parse(await getir(url, secenek));
}
