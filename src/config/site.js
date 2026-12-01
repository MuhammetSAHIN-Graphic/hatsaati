// Site ayarları (astro.config.mjs de aynı url'yi okur). Alan adı henüz alınmadı: hatsaati.com / .com.tr boştu (01.12.2026).
export const SITE = {
  ad: 'HatSaati',
  alan: 'hatsaati.com',
  url: 'https://hatsaati.com',
  aciklama: 'İstanbul İETT ve İzmir ESHOT otobüs hareket saatleri: hafta içi, cumartesi ve pazar kalkış saatleri, sıradaki sefer ve ilk-son otobüs. Belediyelerin açık verisinden her gün güncellenir.',
  // AdSense yayıncı kimliği (diğer sitelerle aynı hesap). Site AdSense'te ayrıca eklenip onaylanmalı.
  adsenseKimlik: 'ca-pub-3688258370493835',
};

// Şehirler ve kaynakları
export const SEHIRLER = [
  {
    slug: 'istanbul',
    ad: 'İstanbul',
    isletme: 'İETT',
    isletmeUzun: 'İETT (İstanbul Elektrik Tramvay ve Tünel İşletmeleri)',
    kaynak: 'İBB Açık Veri Portalı — İETT planlanan sefer saatleri servisi',
    kaynakUrl: 'https://data.ibb.gov.tr/',
    lisans: 'İBB Açık Veri Lisansı',
    resmi: 'https://iett.istanbul/',
  },
  {
    slug: 'izmir',
    ad: 'İzmir',
    isletme: 'ESHOT',
    isletmeUzun: 'ESHOT Genel Müdürlüğü',
    kaynak: 'İzmir Büyükşehir Belediyesi Açık Veri Portalı — ESHOT otobüs hareket saatleri',
    kaynakUrl: 'https://acikveri.bizizmir.com/',
    lisans: 'İzmir Büyükşehir Belediyesi Açık Veri Lisansı',
    resmi: 'https://www.eshot.gov.tr/',
  },
];
