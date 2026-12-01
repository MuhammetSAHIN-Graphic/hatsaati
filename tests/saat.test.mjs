import { describe, it, expect } from 'vitest';
import { servisSirasi, servisDakikalari, tipikAralik, saateGore } from '../src/lib/saat.js';
import { seferleriDonustur as iett, hatAdiCoz, soapJson } from '../scripts/kaynaklar/iett.mjs';
import { seferleriDonustur as eshot, duyurulariAyristir, sezonSec } from '../scripts/kaynaklar/eshot.mjs';
import { baslikYap } from '../src/lib/metin.js';

describe('servis sırası', () => {
  it('gece yarısından sonraki seferleri sona alır', () => {
    expect(servisSirasi(['00:30', '06:00', '23:00', '12:00'])).toEqual(['06:00', '12:00', '23:00', '00:30']);
  });
  it('sabah başlangıcını tercih eder (15F: 01:00 gece seferi)', () => {
    expect(servisSirasi(['01:00', '04:00', '05:10', '20:20', '21:30'])).toEqual(['04:00', '05:10', '20:20', '21:30', '01:00']);
  });
  it('24 saat çalışan hatta en büyük boşluktan başlar', () => {
    const s = servisSirasi(['00:00', '01:00', '02:00', '03:00', '05:30', '06:00', '12:00', '18:00', '23:00']);
    expect(s[0]).toBe('05:30');
    expect(s.at(-1)).toBe('03:00');
  });
  it('varyant işaretli saatleri korur ve tekrarları atar', () => {
    expect(servisSirasi(['06:00', '06:00', '06:10*1'])).toEqual(['06:00', '06:10*1']);
  });
  it('servis dakikaları gece yarısında 1440 ekler', () => {
    expect(servisDakikalari(['23:30', '00:15'])).toEqual([1410, 1455]);
  });
  it('tipik aralık gündüz medyanıdır', () => {
    expect(tipikAralik(['06:00', '07:00', '07:10', '07:20', '07:30', '07:45', '22:00'])).toBe(10);
    expect(tipikAralik(['08:00'])).toBeNull();
  });
  it('saate göre gruplar', () => {
    expect(saateGore(['06:00', '06:30', '07:00'])).toEqual([['06', ['06:00', '06:30']], ['07', ['07:00']]]);
  });
});

describe('İETT', () => {
  it('hat adını uçlara böler', () => {
    expect(hatAdiCoz('BEYKOZ - KADIKÖY')).toEqual({ ad: 'Beykoz - Kadıköy', bas: 'Beykoz', bit: 'Kadıköy' });
  });
  it('çoğunluk adını ana sayar, farklı adlıları varyant işaretler', () => {
    const r = iett([
      { SGUNTIPI: 'I', SYON: 'G', DT: '06:00', HATADI: 'A - B' },
      { SGUNTIPI: 'I', SYON: 'G', DT: '06:10', HATADI: 'A - B' },
      { SGUNTIPI: 'C', SYON: 'D', DT: '07:00', HATADI: 'C - B' },
      { SGUNTIPI: 'X', SYON: 'G', DT: '08:00', HATADI: 'A - B' },
    ], 'A - Z');
    expect(r.saatler.hi[0]).toEqual(['06:00', '06:10']);
    expect(r.saatler.ct[1]).toEqual(['07:00*1']);
    expect(r.varyantlar).toEqual(['C - B']);
  });
  it('SOAP yanıtından JSON çıkarır', () => {
    const xml = '<a><GetX_jsonResult>[{"a":1}]</GetX_jsonResult></a>';
    expect(soapJson(xml, 'GetX_json')).toEqual([{ a: 1 }]);
    expect(soapJson('<GetX_jsonResult></GetX_jsonResult>', 'GetX_json')).toEqual([]);
  });
});

describe('ESHOT', () => {
  it('yön ve gün tipini dönüştürür', () => {
    const r = eshot([
      { SezonAdi: 'KIŞ', ProgramAdi: 'Haftaiçi', Yon: 1, Saat: '06:00', ServisSuresi: 40, Engelli: true },
      { SezonAdi: 'KIŞ', ProgramAdi: 'Pazar', Yon: 2, Saat: '7:05', ServisSuresi: 50 },
    ], 12);
    expect(r.saatler.hi[0]).toEqual(['06:00']);
    expect(r.saatler.pz[1]).toEqual(['07:05']);
    expect(r.ozellik.engelli).toBe(1);
  });
  it('mevsime göre tarife seçer', () => {
    expect(sezonSec(['KIŞ', 'YAZ'], 7)).toBe('YAZ');
    expect(sezonSec(['KIŞ', 'YAZ'], 12)).toBe('KIŞ');
    expect(sezonSec(['KIŞ'], 7)).toBe('KIŞ');
  });
  it('süresi dolmuş duyuruları atar', () => {
    const csv = 'HAT_NO;BASLIK;BASLAMA_TARIHI;BITIS_TARIHI\n34;ESKİ;2026-01-01 00:00:00;2026-02-01 00:00:00\n34;YENİ;2026-11-30 00:00:00;2026-12-14 00:00:00\n';
    expect(duyurulariAyristir(csv, '2026-12-01')).toEqual({ 34: [{ baslik: 'YENİ', bas: '2026-11-30', bit: '2026-12-14' }] });
  });
});

describe('metin', () => {
  it('ulaşım kısaltmalarını büyük bırakır', () => {
    expect(baslikYap('İETT GARAJI - TEM YOLU')).toBe('İETT Garajı - TEM Yolu');
    expect(baslikYap('4.LEVENT METRO')).toBe('4.Levent Metro');
  });
});
