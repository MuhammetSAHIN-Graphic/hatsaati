# HatSaati — otobüs saatleri sitesi: kurulum ve işleyiş

İstanbul İETT ve İzmir ESHOT hatlarının kalkış saatlerini hat sayfaları olarak yayımlayan statik site (Astro + Cloudflare). Kesinti Rehberi ve Nöbetçi Eczane ile aynı altyapı.

## Komutlar
| Komut | Ne yapar |
|---|---|
| `npm run veri` | İki şehrin verisini çeker, `data/` klasörüne yazar (İstanbul ~4 dk, İzmir ~10 sn) |
| `npm run veri -- izmir` | Yalnızca bir şehir |
| `npm run veri -- istanbul --sinir=20` | Deneme: ilk 20 İETT hattı (dosyayı bu 20 hatla değiştirir) |
| `npm test` | Saat sıralama ve çözücü testleri |
| `npm run build` | Siteyi `dist/` klasörüne üretir (~1.600 sayfa, ~10 sn) |
| `npm run preview` | http://localhost:4360 |

## Veri kaynakları (açık veri, ticari kullanım serbest, kaynak gösterilmeli)
- **İstanbul:** İBB Açık Veri — İETT SOAP servisleri (`api.ibb.gov.tr/iett/UlasimAnaVeri/`): `GetHat_json` (hat listesi), `GetPlanlananSeferSaati_json` (hat başına planlı saatler). Anahtar gerekmez.
  - Yön G = hat adındaki ilk uçtan kalkış, D = son uçtan kalkış. Gün tipi I/C/P.
  - Seferlerin çoğunun adı "ana" sayılır; farklı adlı seferler kısa/değişik güzergahlı olarak işaretlenir (`06:20*1`).
  - Birçok İETT hattında saatler **tek uçtan** planlanır; karşı uçta 1-2 kayıt varsa o yön gizlenir ve açıklama gösterilir (`src/lib/veri.js` → `planliDegil`).
  - İBB'nin GTFS dosyası (data.ibb.gov.tr, Mart 2026) eski ve `stop_times.csv` Excel sınırında (1.048.576 satır) kesik; bu yüzden durak bazlı sayfalar yok.
- **İzmir:** İzmir BB Açık Veri — ESHOT (`acikveriwapi.izmir.bel.tr/AcikVeriEshot/`): hatlar, tüm hareket saatleri (tek istek), duraklar (ilçe adları için), hat duyuruları CSV'si.
- Sefer saatleri gece yarısını geçebildiği için her liste "servis günü" sırasına dizilir (`src/lib/saat.js` → `servisSirasi`).

## Sayfalar
- `/istanbul/500t-otobus-saatleri/` — hat sayfası: sıradaki sefer panosu (tarayıcıda Türkiye saatiyle), gün sekmeleri, saat tabloları, SSS (FAQPage), benzer hatlar.
- `/istanbul/` — şehir: tüm hatlar, metrobüs, uç duraklara göre, (İzmir) ilçelere göre.
- `/istanbul/durak/kadikoy/` — uç durak: oradan kalkan hatlar + sıradaki kalkış.
- `/izmir/ilce/buca/` — İzmir ilçe sayfaları.
- `/istanbul/gece-otobusleri/` — 01:00–05:00 arası kalkışı olan hatlar.

## Yayına alma (bir kez)
1. Alan adı: **hatsaati.com.tr** (01.12.2026 Domainhizmetleri; kodda ayarlı). Cloudflare zone (Free) eklendi, ad sunucuları agustin/cora.ns.cloudflare.com yapıldı (01.12.2026), `wrangler.jsonc` routes ile bağlı.
2. GitHub açık depo: MuhammetSAHIN-Graphic/hatsaati. Secret: `CLOUDFLARE_ACCOUNT_ID` eklendi; `CLOUDFLARE_API_TOKEN` kullanıcı ekleyecek.
3. Actions her gün 04:17'de (Türkiye) veriyi çekip yayınlar.
4. Search Console + AdSense'e siteyi ekle; iletisim@ adresi için Cloudflare Email Routing.

## Genişletme fikirleri
- İzmir metro / İzdeniz vapur saatleri (açık veri var: `openapi.izmir.bel.tr/api/metro/sefersaatleri`, `/api/izdeniz/...`).
- Diğer büyükşehirlerin açık veri portalları (Kocaeli, Konya, Kayseri, Bursa...) araştırılmadı.
