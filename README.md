# Boğaz Taksi — GPT-6.3 Astra karşılaştırması

Aynı oyun isteğinin Medium ve High düşünme seviyeleriyle üretilen ilk sürümleri. `sari-bela/` klasörü, High sürümünün ikinci mesajdan sonraki hâlidir.

**Tarayıcıda oyna:** https://mcaninci.github.io/gpt-6-3-taxi-comparison/

| Sürüm | Klasör | Geliştirme portu |
| --- | --- | --- |
| Medium | `medium/` | 5186 |
| High | `high/` | 5187 |
| Sarı Bela (son hâli) | `sari-bela/` | 5187 |

`docs/` klasörü yayındaki sayfadır. High ve Sarı Bela aynı portu kullanır, aynı anda çalıştırma.

Her sürümün klasöründe `npm ci` ve ardından `npm run dev` çalıştırılır.
Üretim derlemesi için ilgili klasörde `npm run build` kullanılır.

Medium sürümünün `medium/Bogaz-Taksi.html` dosyası doğrudan tarayıcıda açılabilir.
High sürümünün kaynakları ve üretilmiş `high/dist/` çıktısı bulunur. High çıktısı HTTP sunucusuyla servis edilmelidir.

Medium önizlemesi `medium/onizleme.jpg`, High test görüntüleri `high/qa/` altındadır.

Kontroller ve sürüme özgü ayrıntılar oyun arayüzlerinde bulunur. High sürümünün ek açıklamaları `high/README.md` dosyasındadır.

Bu depo iki üretimin karşılaştırma kaydıdır. Tek deneme, modellerin veya düşünme seviyelerinin genel performansını kanıtlamaz.
