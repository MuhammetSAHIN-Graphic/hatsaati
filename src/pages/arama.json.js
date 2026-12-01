// Arama kutusu için küçük hat dizini: kod, ad, adres, şehir
import { tumHatlar } from '../lib/veri.js';

export function GET() {
  const liste = tumHatlar.map((h) => ({
    kod: h.kod,
    ad: h.ad,
    u: h.url,
    s: h.sehir,
    m: h.tur === 'Metrobüs' ? 1 : 0,
    k: h.kod,
    a: [h.ad, h.guzergah ?? '', ...(h.varyantlar ?? []), ...(h.ilceler ?? [])].join(' '),
  }));
  return new Response(JSON.stringify(liste), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
