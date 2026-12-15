# TÜİK panosu tasarım sistemi

Bu belge panonun hangi ilkelere göre tasarlandığını ve hangi yapı taşlarını kullandığını anlatır. Yeni bir sayfa ya da grafik eklerken bu kurallara uyulur.

## 1. İlkeler

1. **Önce genel bakış, sonra süzme, istenince ayrıntı.** Ben Shneiderman'ın bilgi arama ilkesi. Ana sayfa genel bakışı verir, konu sayfaları ve arama süzmeyi sağlar, grafikteki tablo ve ipucu ayrıntıyı gösterir.
2. **Okur aramak zorunda kalmamalı.** Her sayfada ⌘K (ya da /) ile açılan bir arama vardır. Gündelik kelimeler TÜİK terimlerine çevrilir (ev → konut, araba → otomobil, zam → enflasyon).
3. **Başlık bulguyu söyler.** Her grafik bir soruyla etiketlenir ve hemen altında cevabı, yani ana bulgu yazar. Okur grafiği okumadan mesajı alır.
4. **Bir bakışta okunur, süs yoktur.** Stephen Few'un pano ilkeleri: Gereksiz çerçeve, gölge ve 3B efekt kullanılmaz. Izgara çizgileri silik, eksenler sadedir. Mürekkep veriye harcanır.
5. **Tek eksen kuralı.** İki eksenli grafik kullanılmaz. Birimleri farklı iki gösterge ortak bir başlangıca (=100) çekilir ya da serpme grafiğinde karşılaştırılır.
6. **Renk bir anlam taşır.** Her konunun kendi rengi vardır ve her yerde aynıdır. Erkek, Kadın ve Toplam her grafikte aynı renktedir. KPI kartlarında yeşil iyi yönde, kırmızı kötü yönde değişimi gösterir ve her zaman bir okla birlikte kullanılır. İlişki matrisinde turuncu aynı yönü, mavi ters yönü gösterir.
7. **Belirsizlik dürüstçe gösterilir.** Her ilişki için anlamlılık testi yapılır. Ortak zaman eğiliminden kaynaklanan yanıltıcı ilişkiler, dönemden döneme farklarla ayrıca sınanır. Çok sayıda karşılaştırmada p değerleri düzeltilir (Benjamini-Hochberg). Ön görüler “resmî tahmin değildir” notuyla verilir. İlişkinin nedensellik olmadığı her yorumda hatırlatılır.
8. **Her veri kaynağıyla birlikte gelir ve indirilebilir.** Her grafiğin altında TÜİK kaynağı ve akış kodu yazar. CSV, Excel ve PNG indirilebilir. Kullanıcının kendi oluşturduğu karşılaştırma ve panolar da CSV ve düzenlenebilir rapor (PDF, Word, HTML) olarak indirilebilir.
9. **Herkes kullanabilir.** Her grafiğin bir tablo görünümü vardır. Klavyeyle gezilebilir. Telefonda tek sütuna iner.

## 2. Yapı taşları

| Öğe | Değer |
|---|---|
| Yazı tipi | Sistem yazı tipi (Mac'te SF Pro), başlıklarda sıkı harf aralığı |
| Başlık ölçeği | Sayfa 34–56 px, bölüm 28 px, kart cevabı 17 px, gövde 15 px |
| Zemin ve yüzey | Açık: #f5f5f7 ve #ffffff. Koyu: #000000 ve #1c1c1e |
| Köşe | Kart 22 px, iç öğe 12–14 px, düğme tam yuvarlak |
| Gölge | Tek ve yumuşak: 0 8px 24px -12px rgba(0,0,0,.12) |
| Boşluk | 4 px tabanlı ölçek; kartlar arası 18 px |
| Vurgu rengi | Eylem: #0071e3. Konular: konular.py içindeki renk listesi |
| Çok serili grafik paleti | #257de0, #f47230, #00b894, #f2a600, #ee7fac, #008a17, #6a4ce2, #ec4647 (renk körlüğüne göre doğrulandı, sırası sabit) |

## 3. Bileşenler

- **KPI kartı:** konu etiketi, gösterge adı, son değer, bir yıllık değişim (ok ve renk), son 36 dönemin küçük çizgisi.
- **Grafik kartı:** soru, bulgu cümlesi, grafik, kaynak ve indirme düğmeleri, tablo görünümü.
- **Analiz kartı:** bulgu, ön görü kutusu, “Nasıl hesaplandı?” notu, grafik.
- **Grafik türleri:** çizgi (yumuşak eğri ve degrade alan), kapsül çubuk, il haritası (en yüksek ve en düşük 5 il listesiyle), nüfus piramidi, serpme grafiği (regresyon çizgisiyle), ilişki matrisi.
- **Arama penceresi:** konu, grafik ve analizleri birlikte arar; sonuçta son değer ve küçük çizgi görünür; “Karşılaştır” düğmesi göstergeyi karşılaştırma alanına taşır.
- **Oluştur sayfası:** iki gösterge karşılaştırma, toplu tarama ve liste, otomatik pano. Her biri düzenlenebilir rapora dönüşür.

## 4. İstatistik yöntemi

Göstergeler ortak dönemlere hizalanır. Frekansları farklıysa yalnızca tam yıllar için yıllık ortalama alınır. İlişki Pearson korelasyonu ile ölçülür; Spearman sıra korelasyonu ayrıca verilir. Anlamlılık iki yönlü t testiyle (serbestlik derecesi n − 2) ve %5 sınırıyla sınanır. Ön görüler son en fazla 8 dönemin doğrusal eğiliminin bir adım uzatılmasıdır.

## Kaynaklar

- Shneiderman, B. (1996). The Eyes Have It: A Task by Data Type Taxonomy for Information Visualizations.
- Few, S. (2006). Information Dashboard Design.
- Apple Human Interface Guidelines: Charts. https://developer.apple.com/design/human-interface-guidelines/charts
- Benjamini, Y. ve Hochberg, Y. (1995). Controlling the False Discovery Rate.
- Granger, C. W. J. ve Newbold, P. (1974). Spurious Regressions in Econometrics.
