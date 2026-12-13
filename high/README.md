# Boğaz Taksi

Ortaköy sahilinden Boğaz Köprüsü üzerinden Üsküdar İskelesi’ne yaklaşık 1,6 km’lik bir yolculuk. Oyun için kısaltılan rota ve taksimetre ücreti kurgusaldır. Üç boyutlu modeller, yüzeyler ve sesler yerel olarak kodla üretilir.

## Çalıştırma

Node.js 22.12 veya daha yeni bir 22.x sürümü ve WebGL 2 destekleyen bir tarayıcı kullanın. Proje klasöründe `npm run dev` komutunu çalıştırıp [oyunu açın](http://127.0.0.1:5187/). Bağımlılıklar silindiyse önce `npm ci` çalıştırın.

## Sürüş

- **W / ↑** gaz, **S / ↓** fren. Geri gitmek için durduktan sonra freni basılı tutun.
- **A / D** veya **← / →** ile direksiyonu yönlendirin. Taksi virajlarda yolu takip eder.
- **Boşluk** el freni, **H** korna, **M** ses, **Esc / P** duraklatma.
- Sarı varış alanında durun. Yolcu indikten sonra tekrar oynamak için **Enter** tuşuna veya ekrandaki düğmeye basın.

## Kontrol

`npm run build` ile üretim sürümü `dist` klasörüne yazılır. Geliştirme sunucusu açıkken ve bilgisayarda Chrome kuruluyken `npm test` komutu Playwright ile hızlandırılmış rota testini ve gerçek zamanlı sürüş kontrolünü çalıştırır. Ekran görüntüleri `qa` klasörüne kaydedilir.
