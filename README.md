# Boğaz Taksi — GPT-6.3 Astra karşılaştırması

Aynı oyun isteğinin Medium ve High düşünme seviyeleriyle üretilen ilk sürümleri. Sonraki Sarı Bela geliştirmeleri bu kayda dahil değildir.

| Sürüm | Klasör | Geliştirme portu |
| --- | --- | --- |
| Medium | `medium/` | 5186 |
| High | `high/` | 5187 |

Her sürümün klasöründe `npm ci` ve ardından `npm run dev` çalıştırılır.
Üretim derlemesi için ilgili klasörde `npm run build` kullanılır.

Medium sürümünün `medium/Bogaz-Taksi.html` dosyası doğrudan tarayıcıda açılabilir.
High sürümünün kaynakları ve üretilmiş `high/dist/` çıktısı bulunur. High çıktısı HTTP sunucusuyla servis edilmelidir.

Medium önizlemesi `medium/onizleme.jpg`, High test görüntüleri `high/qa/` altındadır.

Kontroller ve sürüme özgü ayrıntılar oyun arayüzlerinde bulunur. High sürümünün ek açıklamaları `high/README.md` dosyasındadır.

Bu depo iki üretimin karşılaştırma kaydıdır. Tek deneme, modellerin veya düşünme seviyelerinin genel performansını kanıtlamaz.
