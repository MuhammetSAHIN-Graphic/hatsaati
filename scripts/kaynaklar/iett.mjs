// İstanbul — İETT açık veri servisleri (İBB Açık Veri Portalı, İBB Açık Veri Lisansı).
//   Hat listesi:     HatDurakGuzergah.asmx  GetHat_json
//   Planlı saatler:  PlanlananSeferSaati.asmx GetPlanlananSeferSaati_json (hat başına)
// Yön: G = hat adındaki ilk duraktan son durağa, D = tersi. Gün tipi: I hafta içi, C cumartesi, P pazar.
// Seferlerin çoğunun HATADI'sı "ana" kabul edilir; ondan farklı adlı seferler (ör. "Ümraniye Tepeüstü - Kadıköy")
// kısa/değişik güzergahlı sefer olarak işaretlenir ("06:20*1"). Aynı adlı güzergah kodu farkları işaretlenmez.
import { getir, bekle } from '../http.mjs';
import { baslikYap, slugYap } from '../../src/lib/metin.js';
import { servisSirasi } from '../../src/lib/saat.js';

const KOK = 'https://api.ibb.gov.tr/iett/UlasimAnaVeri/';

async function soap(servis, islem, govde) {
  const xml = await getir(KOK + servis, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: `"http://tempuri.org/${islem}"` },
    body: `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><${islem} xmlns="http://tempuri.org/">${govde}</${islem}></soap:Body></soap:Envelope>`,
  });
  return soapJson(xml, islem);
}

export function soapJson(xml, islem) {
  const m = xml.match(new RegExp(`<${islem}Result>([\\s\\S]*?)</${islem}Result>`));
  if (!m) throw new Error(`${islem}: beklenmeyen yanıt (${xml.slice(0, 120)})`);
  const ham = m[1].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  return ham.trim() ? JSON.parse(ham) : [];
}

/** "KADIKÖY - KİRAZLITEPE" -> { ad, bas, bit } */
export function hatAdiCoz(ham) {
  const ad = baslikYap(String(ham ?? '').replace(/\s*-\s*/g, ' - '));
  const parca = ad.split(' - ').map((x) => x.trim()).filter(Boolean);
  return { ad, bas: parca[0] ?? ad, bit: parca[parca.length - 1] ?? ad };
}

const GUN = { I: 'hi', C: 'ct', P: 'pz' };

/** Bir hattın ham sefer listesini { saatler, varyantlar } yapısına çevirir. */
export function seferleriDonustur(seferler, resmiAd = '') {
  const sayac = new Map();
  for (const s of seferler) {
    const a = hatAdiCoz(s.HATADI || resmiAd).ad;
    sayac.set(a, (sayac.get(a) ?? 0) + 1);
  }
  const resmi = [...sayac].sort((a, b) => b[1] - a[1])[0]?.[0] ?? hatAdiCoz(resmiAd).ad;
  const varyantlar = [];
  const saatler = { hi: [[], []], ct: [[], []], pz: [[], []] };
  for (const s of seferler) {
    const gun = GUN[s.SGUNTIPI];
    const yon = s.SYON === 'G' ? 0 : s.SYON === 'D' ? 1 : -1;
    if (!gun || yon < 0 || !/^\d{1,2}:\d{2}/.test(s.DT ?? '')) continue;
    let saat = s.DT.padStart(5, '0').slice(0, 5);
    const vAd = hatAdiCoz(s.HATADI || resmiAd).ad;
    if (resmi && vAd !== resmi) {
      let i = varyantlar.indexOf(vAd);
      if (i < 0) i = varyantlar.push(vAd) - 1;
      saat += `*${i + 1}`;
    }
    saatler[gun][yon].push(saat);
  }
  for (const g of Object.values(saatler)) for (let y = 0; y < 2; y++) g[y] = servisSirasi(g[y]);
  return { saatler, varyantlar };
}

export async function iettCek({ sinir = Infinity, gunluk = console.log } = {}) {
  const liste = await soap('HatDurakGuzergah.asmx', 'GetHat_json', '<HatKodu></HatKodu>');
  gunluk(`İETT: ${liste.length} hat listelendi`);
  const hatlar = [];
  const hatalar = [];
  let i = 0;
  for (const h of liste.slice(0, sinir)) {
    i++;
    const kod = String(h.SHATKODU).trim();
    try {
      const seferler = await soap('PlanlananSeferSaati.asmx', 'GetPlanlananSeferSaati_json', `<HatKodu>${kod.replace(/[<&>]/g, '')}</HatKodu>`);
      const { saatler, varyantlar } = seferleriDonustur(seferler, h.SHATADI);
      const { ad, bas, bit } = hatAdiCoz(h.SHATADI);
      hatlar.push({
        kod,
        slug: slugYap(kod),
        ad, bas, bit,
        tur: /^34[A-ZÇĞİÖŞÜ]*$/u.test(kod) ? 'Metrobüs' : 'Otobüs',
        tarife: h.TARIFE ? baslikYap(h.TARIFE) : '',
        uzunluk: h.HAT_UZUNLUGU ? Math.round(h.HAT_UZUNLUGU * 10) / 10 : null,
        // Bazı hatlarda değer gidiş-dönüş toplamı gibi duruyor; 150 dk üstü güvenilmez sayılır
        sure: h.SEFER_SURESI > 0 && h.SEFER_SURESI <= 150 ? Math.round(h.SEFER_SURESI) : null,
        servisTipi: [...new Set(seferler.map((s) => s.SSERVISTIPI).filter(Boolean))],
        saatler,
        varyantlar,
      });
    } catch (e) {
      hatalar.push(`${kod}: ${e.message}`);
    }
    if (i % 100 === 0) gunluk(`  İETT ${i}/${Math.min(liste.length, sinir)}`);
    await bekle(150);
  }
  return { hatlar, hatalar };
}
