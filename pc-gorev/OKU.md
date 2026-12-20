# Bilgisayardan güncelleme ve yayın

İETT servisi GitHub'ın sunucularından açılmıyor; bu yüzden veri çekme, derleme ve Cloudflare yayını bu bilgisayardan yapılır.

- Görev adı: **HatSaati yayın** (Windows Görev Zamanlayıcı) — saatte bir uyanır, son yayından 20 saat geçtiyse çalışır.
- Ne yaptığı: `gunluk.txt`
- Hemen çalıştırmak için: `node pc-gorev/guncelle.mjs --simdi`
- Yayın, bu bilgisayardaki `wrangler login` oturumuyla yapılır (GitHub'da anahtar gerekmez).
- Bu klasör taşınırsa görev yeniden kurulmalıdır.
