# Sarı Bela

Ortaköy’den Üsküdar’a gün batımında taksi sür. Köprünün iki yönü ve iki kıyıdaki U dönüşleri tek bir tur oluşturur. Rota, duraklar ve ücretler oyun için kurgulanmıştır.

## Oyna

[Geliştirme sürümünü aç](http://127.0.0.1:5187/). Sunucu kapalıysa bu klasörde Node.js 22.12 veya daha yeni bir 22.x sürümü ile `npm run dev` çalıştır. Bağımlılıklar silindiyse önce `npm ci` kullan. WebGL 2 gereklidir.

| Tuş | İşlev |
| --- | --- |
| Enter | Sürüşe başla veya duraklatmadan devam et |
| W / ↑ | Gaz |
| S / ↓ | Fren, durduktan sonra basılı tutunca geri vites |
| A D / ← → | Direksiyon |
| Boşluk | El freni |
| E / R | Kart açıkken kabul et veya reddet |
| H / M | Korna veya sesi açıp kapatma |
| P / Esc | Duraklat veya devam et |

İlk yolcu yaklaşık 27 m ileride, sağ kaldırımda. Yeşil alana yanaş ve tam dur. Yolcu kartının üstündeki uzaklık bekleyen kişiye aittir. Tahmini yolculuk mesafesi ise taksinin durduğu yerden varış durağına kadar yol boyunca ölçülür. Seçim sırasında araç sabit kalır. Yolcu bindikten sonra tekrar gaz ver. Yolcuyu sarı alanda durarak indir.

Virajlarda ve U dönüşlerinde yol takibi otomatik, şerit ve gaz kontrolü sende. Durağı biraz geçersen S ile geri gel. Devam edersen aynı durağa bir sonraki turda ulaşabilirsin. Yolculuk biterken araç yerinde kalır. Aynı durakta başka yolcu varsa sonuç bildiriminden sonra yeni teklif alabilirsin.

## Kazanç ve itibar

- Ücret, 24 ₺ açılış ve kilometre başına 85 ₺ üzerinden hesaplanır. Teklif tam metreye ve kuruşa yuvarlanır. Bekleme veya fazladan tur atma ücreti artırmaz.
- İtibar 50 ile başlar ve 0–100 aralığında kalır. En fazla 245 m olan kısa yolculukları bitirmek +3, kısa mesafeyi reddetmek −2, diğer yolculukları bitirmek +1 itibar getirir. Diğer retler puanı değiştirmez. 246–830 m orta, daha üzeri uzun mesafedir.
- Düşük itibarda da 14 noktada müşteri bulunabilir. İtibar arttıkça 8 ek durak kademeli olarak açılır. Kullanılan bir durakta yeni yolcu için bekleme 70 saniyeden 35 saniyeye iner. Ayrıca taksinin oradan en az 65 m uzaklaşması gerekir.
- Kazanç, tamamlanan yolculuklar ve itibar kesintisiz oyun içinde korunur. Yeniden başlatma veya sayfa yenileme yeni oyun açar.

## Kontrol ve dağıtım

`npm run build` ile `dist` yenilenir. Geliştirme sunucusu ve Chrome hazırken `npm test` komutu aşağıdaki testleri çalıştırır.

- `qa/trip.mjs` rota, teklif, ödeme, ret, itibar, kontrol ve çarpışma testleri için tarayıcıda oyun zamanını hızlandırır. Mesafeyi katetmek için sürüş tuşlarını kullanır.
- `qa/live.mjs` Chrome'da gerçek zamanlı sürüşü, kare hızını, motor ve korna ses sinyallerini ve sessiz modu kontrol eder.
- `qa/release.mjs` derlenmiş dosyaları ayrı bir tarayıcı oturumunda çalıştırır. Oyun kodunu değiştirmeden, kontrollü kare zamanları ve klavye girdileriyle kısa yolculuk ve ret akışlarını sınar.
