// İzmir — ESHOT açık veri (İzmir Büyükşehir Belediyesi Açık Veri Portalı, İBB Açık Veri Lisansı).
//   Hatlar:          AcikVeriEshot/Hatlar/HatlariGetir
//   Hareket saatleri AcikVeriEshot/Seferler/HareketSaatleriniGetir (tüm hatlar tek istekte)
//   Duraklar:        AcikVeriEshot/Duraklar/DuraklariGetir (yalnızca ilçe kimliği -> ilçe adı için)
//   Duyurular:       openfiles.izmir.bel.tr/.../eshot-otobus-hat-duyurulari.csv
// Yön: 1 = Gidiş (HatBaslangic -> HatBitis), 2 = Dönüş. Program: Haftaiçi / Cumartesi / Pazar.
import { getir, getirJson, bekle } from '../http.mjs';
import { baslikYap, slugYap } from '../../src/lib/metin.js';
import { servisSirasi } from '../../src/lib/saat.js';

const API = 'https://acikveriwapi.izmir.bel.tr/AcikVeriEshot/';
const DUYURU_CSV = 'https://openfiles.izmir.bel.tr/211488/docs/eshot-otobus-hat-duyurulari.csv';
const GUN = { Haftaiçi: 'hi', Cumartesi: 'ct', Pazar: 'pz' };

/** Kış/yaz tarifesinden bugüne uyanı (yalnızca biri varsa o) */
export function sezonSec(sezonlar, ay) {
  const s = [...new Set(sezonlar)];
  if (s.length <= 1) return s[0];
  const yaz = ay >= 6 && ay <= 9;
  return s.find((x) => (yaz ? /YAZ/i : /KIŞ|KIS/i).test(x)) ?? s[0];
}

export function seferleriDonustur(kayitlar, ay = new Date().getMonth() + 1) {
  const sezon = sezonSec(kayitlar.map((k) => k.SezonAdi), ay);
  const saatler = { hi: [[], []], ct: [[], []], pz: [[], []] };
  const sureler = [];
  const ozellik = { engelli: 0, bisiklet: 0, elektrikli: 0, toplam: 0 };
  const araclar = new Set();
  for (const k of kayitlar) {
    if (k.SezonAdi !== sezon) continue;
    const gun = GUN[k.ProgramAdi];
    const yon = k.Yon === 1 ? 0 : k.Yon === 2 ? 1 : -1;
    if (!gun || yon < 0 || !/^\d{1,2}:\d{2}/.test(k.Saat ?? '')) continue;
    saatler[gun][yon].push(k.Saat.padStart(5, '0').slice(0, 5));
    if (k.ServisSuresi > 0) sureler.push(k.ServisSuresi);
    ozellik.toplam++;
    if (k.Engelli) ozellik.engelli++;
    if (k.Bisikletli) ozellik.bisiklet++;
    if (k.Elektrikli) ozellik.elektrikli++;
    if (k.AracTipiAdi) araclar.add(baslikYap(k.AracTipiAdi));
  }
  for (const g of Object.values(saatler)) for (let y = 0; y < 2; y++) g[y] = servisSirasi(g[y]);
  sureler.sort((a, b) => a - b);
  return {
    saatler,
    sezon: sezon ? baslikYap(sezon) : '',
    sure: sureler.length ? sureler[Math.floor(sureler.length / 2)] : null,
    araclar: [...araclar],
    ozellik,
  };
}

/** "HAT_NO;BASLIK;BASLAMA_TARIHI;BITIS_TARIHI" CSV'sini hat no -> duyurular eşlemesine çevirir */
export function duyurulariAyristir(csv, bugun) {
  const harita = {};
  const satirlar = String(csv).replace(/^﻿/, '').split(/\r?\n/).filter(Boolean);
  for (const satir of satirlar.slice(1)) {
    const [no, baslik, bas, bit] = satir.split(';');
    if (!no || !baslik) continue;
    if (bit && bit.slice(0, 10) < bugun) continue; // süresi dolmuş
    (harita[no.trim()] ??= []).push({ baslik: baslik.trim(), bas: (bas ?? '').slice(0, 10), bit: (bit ?? '').slice(0, 10) });
  }
  return harita;
}

export async function eshotCek({ gunluk = console.log, bugun } = {}) {
  const hatlarYanit = await getirJson(API + 'Hatlar/HatlariGetir');
  await bekle(800);
  const saatYanit = await getirJson(API + 'Seferler/HareketSaatleriniGetir', { zamanAsimi: 180000 });
  await bekle(800);
  let ilceler = {};
  try {
    const d = await getirJson(API + 'Duraklar/DuraklariGetir', { zamanAsimi: 120000 });
    for (const x of d.Data ?? []) if (x.IlceId && x.IlceAdi) ilceler[x.IlceId] = baslikYap(x.IlceAdi);
  } catch (e) {
    gunluk(`  ESHOT duraklar alınamadı: ${e.message}`);
  }
  let duyurular = {};
  try {
    duyurular = duyurulariAyristir(await getir(DUYURU_CSV), bugun);
  } catch (e) {
    gunluk(`  ESHOT duyurular alınamadı: ${e.message}`);
  }

  const seferGrup = {};
  for (const k of saatYanit.Data ?? []) (seferGrup[String(k.HatNo)] ??= []).push(k);
  gunluk(`ESHOT: ${hatlarYanit.Data?.length ?? 0} hat, ${saatYanit.Data?.length ?? 0} sefer kaydı (kaynak tarihleri: ${(saatYanit.KaynakTarihleri ?? []).join(', ')})`);

  const hatlar = [];
  for (const h of hatlarYanit.Data ?? []) {
    if (h.InterneteAcik === 0 || h.KapanisTarihi) continue;
    const kod = String(h.HatNo).trim();
    const sefer = seferleriDonustur(seferGrup[kod] ?? []);
    const aciklama = [h.Aciklama, h.Duyuru].map((x) => String(x ?? '').trim()).filter(Boolean).map((x) => baslikCumle(x));
    hatlar.push({
      kod,
      slug: slugYap(kod),
      ad: baslikYap(h.HatAdi),
      bas: baslikYap(h.HatBaslangic),
      bit: baslikYap(h.HatBitis),
      tur: /KOOP/i.test(h.HizmetBirimi ?? '') ? 'Kooperatif otobüsü' : 'Otobüs',
      tarife: h.TarifeBilgisi ? baslikYap(h.TarifeBilgisi) : '',
      guzergah: h.GuzergahAciklama ? baslikYap(h.GuzergahAciklama) : '',
      ring: h.RingHatti === 1,
      baykus: h.Baykus === 1,
      ilceler: [...new Set([ilceler[h.GidisIlceId], ilceler[h.DonusIlceId]].filter(Boolean))],
      notlar: aciklama,
      duyurular: duyurular[kod] ?? [],
      ...sefer,
    });
  }
  return { hatlar, hatalar: [], kaynakTarihleri: saatYanit.KaynakTarihleri ?? [] };
}

/** "HATTIMIZ RİNG HAT OLUP..." -> "Hattımız ring hat olup..." */
export function baslikCumle(s) {
  const k = String(s).toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
  return k.replace(/^(\p{L})/u, (h) => h.toLocaleUpperCase('tr-TR')).replace(/([.!?]\s+)(\p{L})/gu, (_, a, h) => a + h.toLocaleUpperCase('tr-TR'));
}
