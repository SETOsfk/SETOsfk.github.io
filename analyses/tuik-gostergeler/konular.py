"""Konular ve grafikler. Her grafik bir TÜİK veri setinden (akis) filtreyle çıkarılır.

Grafik alanları:
  id, baslik (soru gibi, sade), alt (ne gösterdiği), tur (cizgi|cubuk|harita|piramit), birim,
  akis, baslangic (startPeriod), filtre {boyut: kod | [kodlar]}, ayir (serileri/kategorileri ayıran boyut),
  haric, adlar {kod: görünen ad}, sira, ilk (çubukta en çok kaç kategori), ozet (veri -> tek cümle; halk için).
Özet cümleleri veriden üretilir; rakam değişince cümle de değişir.
"""

AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]


def dn(p):
    """Dönem kodunu okunur yap: 2026-11 -> Kasım 2026, 2026-Q3 -> 2026'nın 3. çeyreği."""
    if len(p) == 7 and p[4] == "-" and p[5:].isdigit():
        return f"{AY[int(p[5:]) - 1]} {p[:4]}"
    if "-Q" in p:
        return f"{p[:4]} yılının {p[-1]}. çeyreği"
    return p


def tr(x, d=1):
    """Türkçe sayı biçimi: 1234567.8 -> 1.234.567,8"""
    s = f"{x:,.{d}f}".replace(",", "_").replace(".", ",").replace("_", ".")
    return s.replace("-", "−")


def buyuk(x):
    a = abs(x)
    if a >= 1e9:
        return f"{tr(x / 1e9)} milyar"
    if a >= 1e6:
        return f"{tr(x / 1e6)} milyon"
    if a >= 1e4:
        return tr(x, 0)
    return tr(x, 1 if x % 1 else 0)


def seri(v, ad=None):
    s = v["seriler"] if ad is None else [x for x in v["seriler"] if x["ad"] == ad]
    return s[0]["noktalar"]


def son(v, ad=None):
    return seri(v, ad)[-1]


def once(v, geri, ad=None):
    n = seri(v, ad)
    return n[-1 - geri] if len(n) > geri else n[0]


def yon(fark, art="arttı", az="azaldı", sabit="değişmedi"):
    return art if fark > 0 else az if fark < 0 else sabit


KONULAR = []


def oran(x):
    return "%" + tr(x)


def K(id, ad, renk, kategoriler, giris, grafikler, vitrin=None):
    KONULAR.append(dict(id=id, ad=ad, renk=renk, kategoriler=kategoriler, giris=giris, grafikler=grafikler, vitrin=vitrin))


# ---------------- Fiyatlar ----------------
def _enf(v):
    p, x = son(v); _, y = once(v, 12)
    return (f"{dn(p)} itibarıyla fiyatlar bir yıl öncesine göre <b>{oran(x)}</b> arttı. "
            f"Bir yıl önce bu oran {oran(y)} idi; yani fiyat artışı {'yavaşladı' if x < y else 'hızlandı'}.")


def _aylik(v):
    p, x = son(v); _, y = once(v, 1)
    return f"{dn(p)} ayında fiyatlar bir önceki aya göre <b>{oran(x)}</b> {'arttı' if x >= 0 else 'düştü'}. Bir önceki ay bu oran {oran(y)} idi."


def _grup(v):
    (a, x), (b, y) = v["kategoriler"][0], v["kategoriler"][-1]
    return f"Son bir yılda fiyatı en hızlı artan grup <b>{a.lower()}</b> oldu ({oran(x)}). En yavaş artan grup ise {b.lower()} ({oran(y)})."


def _katki(v):
    (a, x), = v["kategoriler"][:1]
    return f"Yıllık enflasyona en büyük katkıyı <b>{a.lower()}</b> yaptı: tek başına {tr(x)} puan."


def _sepet(v):
    (a, x), (b, y) = v["kategoriler"][:2]
    return f"Ortalama bir hanenin bütçesinde en büyük pay <b>{a.lower()}</b> harcamalarına gidiyor (%{tr(x)}). İkinci sırada {b.lower()} var (%{tr(y)})."


def _ufe(v):
    p, x = son(v)
    return f"Üreticilerin sattığı malların fiyatı {dn(p)} itibarıyla bir yılda <b>{oran(x)}</b> arttı. Üretici fiyatları, birkaç ay sonra raflara yansıyan maliyetleri gösterir."


def _insaat(v):
    p, x = son(v, "Toplam")
    return f"Bina yapmanın maliyeti {dn(p)} itibarıyla bir yılda <b>{oran(x)}</b> arttı."


K("fiyatlar", "Fiyatlar ve enflasyon", "#b42318", ["6"],
  "Market, kira, ulaşım: fiyatlar ne kadar ve nerede artıyor? TÜİK'in tüketici ve üretici fiyat endeksleri.",
  [
      dict(id="enflasyon-yillik", baslik="Fiyatlar bir yılda ne kadar arttı?", alt="Tüketici fiyat endeksi (TÜFE), bir önceki yılın aynı ayına göre değişim.",
           tur="cizgi", birim="%", akis="DF_TUFE_SDMX_2003", baslangic="2005-01", filtre={"DEGISIM": "4"}, ozet=_enf,
           devam=dict(akis="DF_TUFE_SDMX_TT10", baslangic="2026-01", filtre={"DEGISIM": "4"})),
      dict(id="enflasyon-aylik", baslik="Bu ay fiyatlar ne kadar arttı?", alt="TÜFE, bir önceki aya göre değişim. 2023'ten bu yana.",
           tur="cizgi", birim="%", akis="DF_TUFE_SDMX_2003", baslangic="2023-01", filtre={"DEGISIM": "2"}, ozet=_aylik, sifirdan=False,
           devam=dict(akis="DF_TUFE_SDMX_TT10", baslangic="2026-01", filtre={"DEGISIM": "2"})),
      dict(id="gruplar", baslik="Hangi harcamaların fiyatı daha hızlı arttı?", alt="Ana harcama gruplarına göre yıllık fiyat değişimi, son ay.",
           tur="cubuk", birim="%", akis="DF_TUFE_SDMX_TT03", baslangic="2025-01", filtre={"DEGISIM": "4", "FREQ": "M", "SINIFLAMA_DUZEYI": "2", "INDICATOR": "F_TFE"},
           ayir="COICOP_2018", ozet=_grup),
      dict(id="katki", baslik="Enflasyon en çok nereden geliyor?", alt="Ana harcama gruplarının yıllık enflasyona katkısı (yüzde puan). Hem fiyat artışını hem bütçedeki payı hesaba katar.",
           tur="cubuk", birim="puan", akis="DF_TUFE_SDMX_TT03", baslangic="2025-01", filtre={"DEGISIM": "25", "FREQ": "M", "SINIFLAMA_DUZEYI": "2"},
           ayir="COICOP_2018", ozet=_katki),
      dict(id="sepet", baslik="Ortalama bir hane parasını nereye harcıyor?", alt="TÜFE sepetinde ana harcama gruplarının ağırlığı (%). Bu yılın sepeti.",
           tur="cubuk", birim="%", akis="DF_TUFE_SDMX_TT03", baslangic="2025-01", filtre={"DEGISIM": "10", "FREQ": "A", "SINIFLAMA_DUZEYI": "2"},
           ayir="COICOP_2018", ozet=_sepet),
      dict(id="ufe", baslik="Üreticiler için fiyatlar ne kadar arttı?", alt="Yurt içi üretici fiyat endeksi (Yİ-ÜFE), yıllık değişim.",
           tur="cizgi", birim="%", akis="DF_YIUFE_EDO_V1", baslangic="2018-01", filtre={"DEGISIM": "4", "FAAL_GRUP": "_T"}, ozet=_ufe),
      dict(id="insaat-maliyet", baslik="Bina yapmak ne kadar pahalandı?", alt="İnşaat maliyet endeksi, yıllık değişim. Malzeme ve işçilik ayrı ayrı.",
           tur="cizgi", birim="%", akis="DF_UFE_INSAAT_V1", baslangic="2020-01", filtre={"DEGISIM": "4", "FAALIYET_CPA_2_1": "F"},
           ayir="MALIYET_GRUP", adlar={"_T": "Toplam", "1": "Malzeme", "2": "İşçilik"}, sira=["Toplam", "Malzeme", "İşçilik"], ozet=_insaat),
  ], vitrin="enflasyon-yillik")


# ---------------- İş ve kazanç ----------------
def _issiz(v):
    p, x = son(v, "Toplam"); _, k = son(v, "Kadın"); _, e = son(v, "Erkek")
    return f"{dn(p)} itibarıyla işsizlik oranı <b>{oran(x)}</b>. Kadınlarda {oran(k)}, erkeklerde {oran(e)}."


def _genc(v):
    p, x = son(v, "15-24 yaş"); _, y = son(v, "15 yaş ve üstü")
    return f"Gençlerde (15-24 yaş) işsizlik <b>{oran(x)}</b>; genel oranın yaklaşık {tr(x / y)} katı."


def _katilim(v):
    p, k = son(v, "Kadın"); _, e = son(v, "Erkek")
    return f"Kadınlarda işgücüne katılım oranı <b>{oran(k)}</b>. Erkeklerde bu oran {oran(e)}; yani kadınların çoğu ne çalışıyor ne de iş arıyor."


def _atil(v):
    p, a = son(v, "Atıl işgücü oranı"); _, i = son(v, "İşsizlik oranı")
    return f"İş arayan ama bulamayanların yanında, çalışmak isteyip iş aramayanlar ve daha çok çalışmak isteyenler de sayılınca oran <b>{oran(a)}</b> oluyor. Resmi işsizlik oranı ise {oran(i)}."


def _meslek(v):
    (a, x) = v["kategoriler"][0]
    return f"En yüksek ortalama brüt aylık kazanç <b>{a}</b> mesleğinde: {tr(x, 0)} TL ({v['donem']})."


K("isgucu", "İş ve kazanç", "#2f5597", ["8"],
  "Kaç kişi çalışıyor, kaç kişi iş arıyor, kim ne kazanıyor? TÜİK'in işgücü ve kazanç istatistikleri.",
  [
      dict(id="issizlik", baslik="İşsizlik ne durumda?", alt="İşsizlik oranı (15 yaş ve üstü, mevsim etkisinden arındırılmış), cinsiyete göre.",
           tur="cizgi", birim="%", akis="DF_ISGUCU_AYLIK_TEMEL_ISGUCU_C", baslangic="2014-01",
           filtre={"ISGUCU_GOSTERGE": "8", "TEMEL_YAS": "Y_GE15", "SEASONAL_ADJUST": "S"}, ayir="SEX",
           adlar={"_T": "Toplam", "1": "Erkek", "2": "Kadın"}, sira=["Kadın", "Toplam", "Erkek"], sifirdan=False, ozet=_issiz),
      dict(id="genc-issizlik", baslik="Gençler iş bulabiliyor mu?", alt="İşsizlik oranı: 15-24 yaş ve 15 yaş üstü (mevsim etkisinden arındırılmış).",
           tur="cizgi", birim="%", akis="DF_ISGUCU_AYLIK_TEMEL_ISGUCU_C", baslangic="2014-01",
           filtre={"ISGUCU_GOSTERGE": "8", "SEX": "_T", "SEASONAL_ADJUST": "S"}, ayir="TEMEL_YAS",
           adlar={"Y_GE15": "15 yaş ve üstü", "Y15T24": "15-24 yaş"}, sira=["15-24 yaş", "15 yaş ve üstü"], ozet=_genc),
      dict(id="katilim", baslik="Kadınlar ne kadar çalışıyor?", alt="İşgücüne katılım oranı (15 yaş ve üstü, mevsim etkisinden arındırılmış).",
           tur="cizgi", birim="%", akis="DF_ISGUCU_AYLIK_TEMEL_ISGUCU_C", baslangic="2014-01",
           filtre={"ISGUCU_GOSTERGE": "6", "TEMEL_YAS": "Y_GE15", "SEASONAL_ADJUST": "S"}, ayir="SEX",
           adlar={"_T": "Toplam", "1": "Erkek", "2": "Kadın"}, sira=["Erkek", "Toplam", "Kadın"], ozet=_katilim),
      dict(id="atil-isgucu", baslik="Gerçek işsizlik ne kadar?", alt="Resmi işsizlik oranı ile daha geniş tanımlı ölçüler (mevsim etkisinden arındırılmış).",
           tur="cizgi", birim="%", akis="DF_ISGUCU_AYLIK_TAMAMLAYICI_GOSTERGE_C", baslangic="2014-01",
           filtre={"SEX": "_T", "SEASONAL_ADJUST": "Y"}, ayir="ISGUCU_GOSTERGE",
           adlar={"8": "İşsizlik oranı", "9": "Eksik istihdam + işsiz", "10": "İşsiz + potansiyel işgücü", "11": "Atıl işgücü oranı"},
           sira=["Atıl işgücü oranı", "Eksik istihdam + işsiz", "İşsiz + potansiyel işgücü", "İşsizlik oranı"], ozet=_atil),
      dict(id="meslek-kazanc", baslik="Hangi meslek ne kadar kazanıyor?", alt="Mesleklere göre ortalama brüt aylık kazanç (TL). En yüksek 15 meslek.",
           tur="cubuk", birim="TL", akis="DF_KAZANC_BILGI_SISTEMI", ayir="MESLEK_GRUBU", ilk=15, ozet=_meslek, genis=True),
  ], vitrin="issizlik")
