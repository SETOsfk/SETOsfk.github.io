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



def kucuk(s):
    """Türkçe küçük harf: İ -> i, I -> ı."""
    return s.replace("I", "ı").replace("İ", "i").lower()


def harita_ozet(ne, fmt=lambda x: tr(x)):
    def f(v):
        (k, a, x), (k2, a2, x2) = v["iller"][0], v["iller"][-1]
        return f"{ne} en yüksek olduğu il <b>{a}</b> ({fmt(x)}), en düşük olduğu il {a2} ({fmt(x2)})."
    return f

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


K("fiyatlar", "Fiyatlar ve enflasyon", "var(--accent)", ["6"],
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
    return f"İş arayan ama bulamayanların yanında, çalışmak isteyip iş aramayanlar ve daha çok çalışmak isteyenler de sayılınca oran <b>{oran(a)}</b> oluyor. Resmî işsizlik oranı ise {oran(i)}."


def _meslek(v):
    (a, x) = v["kategoriler"][0]
    return f"En yüksek ortalama brüt aylık kazanç <b>{a}</b> mesleğinde: {tr(x, 0)} TL ({v['donem']})."


K("isgucu", "İş ve kazanç", "var(--accent)", ["8"],
  "Kaç kişi çalışıyor, kaç kişi iş arıyor, kim ne kazanıyor? TÜİK'in işgücü ve kazanç istatistikleri.",
  [
      dict(id="issizlik", baslik="İşsizlik ne durumda?", alt="İşsizlik oranı (15 yaş ve üstü, mevsim etkisinden arındırılmış), cinsiyete göre.",
           tur="cizgi", birim="%", akis="DF_ISGUCU_AYLIK_TEMEL_ISGUCU_C", baslangic="2014-01",
           filtre={"ISGUCU_GOSTERGE": "8", "TEMEL_YAS": "Y_GE15", "SEASONAL_ADJUST": "S"}, ayir="SEX",
           adlar={"_T": "Toplam", "1": "Erkek", "2": "Kadın"}, sira=["Kadın", "Toplam", "Erkek"], vurgu="Toplam", sifirdan=False, ozet=_issiz),
      dict(id="genc-issizlik", baslik="Gençler iş bulabiliyor mu?", alt="İşsizlik oranı: 15-24 yaş ve 15 yaş üstü (mevsim etkisinden arındırılmış).",
           tur="cizgi", birim="%", akis="DF_ISGUCU_AYLIK_TEMEL_ISGUCU_C", baslangic="2014-01",
           filtre={"ISGUCU_GOSTERGE": "8", "SEX": "_T", "SEASONAL_ADJUST": "S"}, ayir="TEMEL_YAS",
           adlar={"Y_GE15": "15 yaş ve üstü", "Y15T24": "15-24 yaş"}, sira=["15-24 yaş", "15 yaş ve üstü"], ozet=_genc),
      dict(id="katilim", baslik="Kadınlar ne kadar çalışıyor?", alt="İşgücüne katılım oranı (15 yaş ve üstü, mevsim etkisinden arındırılmış).",
           tur="cizgi", birim="%", akis="DF_ISGUCU_AYLIK_TEMEL_ISGUCU_C", baslangic="2014-01",
           filtre={"ISGUCU_GOSTERGE": "6", "TEMEL_YAS": "Y_GE15", "SEASONAL_ADJUST": "S"}, ayir="SEX",
           adlar={"_T": "Toplam", "1": "Erkek", "2": "Kadın"}, sira=["Erkek", "Toplam", "Kadın"], ozet=_katilim),
      dict(id="atil-isgucu", baslik="Gerçek işsizlik ne kadar?", alt="Resmî işsizlik oranı ile daha geniş tanımlı ölçüler (mevsim etkisinden arındırılmış).",
           tur="cizgi", birim="%", akis="DF_ISGUCU_AYLIK_TAMAMLAYICI_GOSTERGE_C", baslangic="2014-01",
           filtre={"SEX": "_T", "SEASONAL_ADJUST": "Y"}, ayir="ISGUCU_GOSTERGE",
           adlar={"8": "İşsizlik oranı", "9": "Eksik istihdam + işsiz", "10": "İşsiz + potansiyel işgücü", "11": "Atıl işgücü oranı"},
           sira=["Atıl işgücü oranı", "Eksik istihdam + işsiz", "İşsiz + potansiyel işgücü", "İşsizlik oranı"], ozet=_atil),
      dict(id="meslek-kazanc", baslik="Hangi meslek ne kadar kazanıyor?", alt="Mesleklere göre ortalama brüt aylık kazanç (TL). En yüksek 15 meslek.",
           tur="cubuk", birim="TL", akis="DF_KAZANC_BILGI_SISTEMI", ayir="MESLEK_GRUBU", ilk=15, ozet=_meslek, genis=True),
      dict(id="kayit-disi", baslik="Çalışanların ne kadarı kayıt dışı?", alt="Sosyal güvenlik kurumuna kayıtlı olmadan çalışanların oranı (%).",
           tur="cizgi", birim="%", akis="DF_ISGUCU_CEYREK_SGK_KAYIT_C", baslangic="2014-Q1", filtre={"SGK_KAYIT": "3", "SEX": "_T"}, ayir="TARIM_TARIMDISI",
           adlar={"_T": "Toplam", "1": "Tarım", "2": "Tarım dışı"}, sira=["Tarım", "Toplam", "Tarım dışı"], vurgu="Toplam",
           ozet=lambda v: f"Çalışanların <b>{oran(son(v, 'Toplam')[1])}</b> kadarı kayıt dışı ({dn(son(v, 'Toplam')[0])}). Tarımda bu oran {oran(son(v, 'Tarım')[1])}."),
  ], vitrin="issizlik")


# ---------------- Nüfus ve aile ----------------
def _nufus(v):
    p, x = son(v); p0, x0 = seri(v)[0]
    return f"Türkiye'nin nüfusu {p} yılında <b>{buyuk(x)}</b> kişi. İlk sayım yılı olan {p0}'de nüfus {buyuk(x0)} idi."


def _il(v):
    (k, a, x), (k2, a2, x2) = v["iller"][0], v["iller"][-1]
    return f"En kalabalık il <b>{a}</b> ({buyuk(x)} kişi). En az nüfuslu il {a2} ({buyuk(x2)} kişi)."


def _yaslanma(v):
    p, x = son(v, "65 yaş ve üstü"); _, c = son(v, "0-14 yaş")
    x0 = seri(v, "65 yaş ve üstü")[0]
    return f"65 yaş ve üstündekilerin nüfustaki payı <b>{oran(x)}</b> ({p}). Bu pay {x0[0]} yılında {oran(x0[1])} idi."


def _tdh(v):
    p, x = son(v)
    return f"{p} yılında bir kadın ortalama <b>{tr(x, 2)}</b> çocuk doğurdu. Nüfusun kendini yenilemesi için bu sayının 2,1 olması gerekir."


def _dogum(v):
    p, x = son(v); p0, x0 = seri(v)[0]
    return f"{p} yılında <b>{buyuk(x)}</b> bebek doğdu. {p0} yılında bu sayı {buyuk(x0)} idi."


def _evlenme(v):
    p, k = son(v, "Kadın"); _, e = son(v, "Erkek")
    return f"Kadınlar ilk kez ortalama <b>{tr(k)}</b>, erkekler {tr(e)} yaşında evleniyor ({p})."


def _olum(v):
    (a, x), (b, y) = v["kategoriler"][:2]
    return f"En sık ölüm nedeni <b>{kucuk(a)}</b> ({buyuk(x)} kişi). İkinci sırada {kucuk(b)} var."


K("nufus", "Nüfus ve aile", "var(--accent)", ["11"],
  "Kaç kişiyiz, nerede yaşıyoruz, kaç çocuk doğuyor, kaç yaşında evleniyoruz? TÜİK'in nüfus ve hayati istatistikleri.",
  [
      dict(id="nufus", baslik="Türkiye'nin nüfusu nasıl değişti?", alt="Toplam nüfus. 2007 öncesi genel nüfus sayımları, sonrası Adrese Dayalı Nüfus Kayıt Sistemi.",
           tur="cizgi", birim="kişi", akis="DF_ADNKS_T26", filtre={"ADNKS_GOSTERGE": "NUFUS", "SEX": "_T", "YERLESIM_YERI_TUR": "_T"}, ozet=_nufus),
      dict(id="il-nufus", baslik="Hangi ilde kaç kişi yaşıyor?", alt="İllere göre nüfus, son yıl.",
           tur="harita", birim="kişi", akis="DF_ADNKS_T30", baslangic="2020", ayir="IKAMET_YERI", haric=["_T", "TR"], ozet=_il),
      dict(id="yaslanma", baslik="Türkiye yaşlanıyor mu?", alt="Geniş yaş gruplarının nüfus içindeki payı (%).",
           tur="cizgi", birim="%", akis="DF_ADNKS_T27", filtre={"ADNKS_GOSTERGE": "NUFUS_ORAN", "SEX": "_T"}, ayir="YAS_GRUBU", haric=["_T"],
           adlar={"Y_LT14": "0-14 yaş", "Y15T64": "15-64 yaş", "Y_GE65": "65 yaş ve üstü"}, sira=["15-64 yaş", "0-14 yaş", "65 yaş ve üstü"], ozet=_yaslanma),
      dict(id="dogurganlik", baslik="Bir kadın ortalama kaç çocuk doğuruyor?", alt="Toplam doğurganlık hızı. Kesikli çizgi: nüfusun kendini yenileme düzeyi (2,1).",
           tur="cizgi", birim="çocuk", akis="DF_TEMEL_DOGUM_OLUM_C", filtre={"INDICATOR": "NG_TDH"}, esik=2.1, esik_adi="yenilenme düzeyi 2,1", sifirdan=False, ozet=_tdh),
      dict(id="dogum-sayisi", baslik="Her yıl kaç bebek doğuyor?", alt="Canlı doğum sayısı.",
           tur="cizgi", birim="bebek", akis="DF_TEMEL_DOGUM_OLUM_C", filtre={"INDICATOR": "NG_DS"}, sifirdan=False, ozet=_dogum),
      dict(id="il-dogurganlik", baslik="Hangi ilde daha çok çocuk doğuyor?", alt="İllere göre toplam doğurganlık hızı (kadın başına çocuk), son yıl.",
           tur="harita", birim="çocuk", akis="DF_DOGUM_IL_TDH_C", baslangic="2020", ayir="REF_AREA", haric=["TR"], ozet=harita_ozet("Doğurganlığın", lambda x: f"{tr(x, 2)} çocuk")),
      dict(id="ilk-evlenme", baslik="Kaç yaşında evleniyoruz?", alt="Ortalama ilk evlenme yaşı, Türkiye.",
           tur="cizgi", birim="yaş", akis="DF_EVLENME_ORT_ILK_EVL_YAS", filtre={"REF_AREA": "TR"}, ayir="SEX", adlar={"1": "Erkek", "2": "Kadın"}, sifirdan=False, ozet=_evlenme),
      dict(id="evlenme-hizi", baslik="Hangi ilde daha çok evlilik oluyor?", alt="Kaba evlenme hızı (bin kişi başına evlenme), son yıl.",
           tur="harita", birim="‰", akis="DF_KABA_EVLENME_HIZI", baslangic="2020", ayir="REF_AREA", haric=["TR"], ozet=harita_ozet("Evlenme hızının", lambda x: f"binde {tr(x)}")),
      dict(id="bosanma-hizi", baslik="Hangi ilde daha çok boşanma oluyor?", alt="Kaba boşanma hızı (bin kişi başına boşanma), son yıl.",
           tur="harita", birim="‰", akis="DF_KABA_BOSANMA_HIZI", baslangic="2020", ayir="REF_AREA", haric=["TR"], ozet=harita_ozet("Boşanma hızının", lambda x: f"binde {tr(x)}")),
      dict(id="olum-nedeni", baslik="İnsanlar en çok neden ölüyor?", alt="Ana ölüm nedeni gruplarına göre ölüm sayısı, son yıl.",
           tur="cubuk", birim="kişi", akis="DF_OLUM_90_NEDEN_CINS_C", baslangic="2023", filtre={"SEX": "_T"}, ayir="OLUM_NEDEN",
           sadece_ust=True, haric=["_T", "_U"], ozet=_olum),
  ], vitrin="nufus")


# ---------------- Ekonominin nabzı ----------------
def _guven(v):
    p, x = son(v)
    return f"Ekonomik güven endeksi {dn(p)} itibarıyla <b>{tr(x)}</b>. 100'ün altı, ekonomiye bakışın kötümser olduğunu gösterir."


def _tuketici(v):
    p, x = son(v)
    return f"Tüketici güven endeksi <b>{tr(x)}</b> ({dn(p)}). Hanelerin çoğu geleceğe {'iyimser' if x >= 100 else 'karamsar'} bakıyor."


def _konut(v):
    p, x = son(v); _, y = once(v, 12)
    return f"{dn(p)} ayında <b>{buyuk(x)}</b> konut satıldı. Bir yıl önceki aynı ayda {buyuk(y)} konut satılmıştı."


def _getiri(v):
    (a, x), (b, y) = v["kategoriler"][0], v["kategoriler"][-1]
    return f"Son 12 ayda enflasyondan arındırılmış en yüksek getiriyi <b>{a}</b> sağladı ({oran(x)}). En kötü sonuç {b} oldu ({oran(y)})."


K("ekonomi", "Ekonominin nabzı", "var(--accent)", ["9"],
  "Güven, konut satışları, üretim ve yatırım getirileri: ekonominin bu ayki halini gösteren kısa dönemli göstergeler.",
  [
      dict(id="ekonomik-guven", baslik="Ekonomiye güven nasıl?", alt="Ekonomik güven endeksi. Kesikli çizgi 100: iyimserlik ve kötümserlik sınırı.",
           tur="cizgi", birim="", akis="DF_EKONOMIK_GUVEN_SDMX_C", baslangic="2012-01", filtre={"ENDEKS_DEGISIM": "1"}, esik=100, esik_adi="100", sifirdan=False, ozet=_guven),
      dict(id="tuketici-guven", baslik="Haneler geleceğe nasıl bakıyor?", alt="Tüketici güven endeksi (mevsim etkisinden arındırılmış).",
           tur="cizgi", birim="", akis="DF_TUKETICI_EGILIM_SDMX", baslangic="2012-01", filtre={"ENDEKS_DEGISIM": "1", "SEASONAL_ADJUST": "S", "EKONOMIK_GUVEN_GRUP": "2"},
           esik=100, esik_adi="100", sifirdan=False, ozet=_tuketici),
      dict(id="konut-satis", baslik="Ayda kaç konut satılıyor?", alt="Aylık konut satış sayısı, ilk el ve ikinci el.",
           tur="cizgi", birim="konut", akis="DF_SATIS_SEKLI_SATIS_DURUMU_V3", baslangic="2013-01",
           filtre={"INDICATOR": "MII_KSS", "FREQ": "M", "SATIS_ADET_PAY": "1", "KONUT_ISYERI_GSTERGE": "3", "SATIS_TURU": ["_T", "2", "3"]}, ayir="SATIS_TURU",
           adlar={"_T": "Toplam", "2": "İlk el", "3": "İkinci el"}, sira=["Toplam", "İkinci el", "İlk el"], ozet=_konut),
      dict(id="yabanciya-satis", baslik="Yabancılara kaç konut satılıyor?", alt="Yabancılara yapılan aylık konut satışı.",
           tur="cizgi", birim="konut", akis="DF_YABANCILARA_SATIS_V3", baslangic="2013-01", filtre={"INDICATOR": "MII_KSS", "FREQ": "M", "SATIS_ADET_PAY": "1"},
           ozet=lambda v: f"{dn(son(v)[0])} ayında yabancılara <b>{buyuk(son(v)[1])}</b> konut satıldı."),
      dict(id="reel-getiri", baslik="Son 12 ayda hangi yatırım enflasyonu yendi?", alt="Finansal yatırım araçlarının son 12 aylık reel getirisi (TÜFE ile arındırılmış). Sıfırın altı: paranın değeri eridi.",
           tur="cubuk", birim="%", akis="DF_FINANSAL_YATIRIM_ARAC_REEL_GETIRI", baslangic="2024-01", filtre={"DONEM": "A", "GETIRI": "3"}, ayir="INDICATOR", ozet=_getiri),
      dict(id="insaat-uretim", baslik="İnşaat faaliyeti ne durumda?", alt="İnşaat üretim endeksi (mevsim ve takvim etkilerinden arındırılmış, 2021=100).",
           tur="cizgi", birim="", akis="DF_INSAAT_URETIM_ENDEKS_C", baslangic="2015-01",
           filtre={"ACTIVITY_NACE_REV2": "F", "SEASONAL_ADJUST": "Y", "DEGISIM_TUR": "1"}, sifirdan=False,
           ozet=lambda v: f"İnşaat üretim endeksi {dn(son(v)[0])} ayında <b>{tr(son(v)[1])}</b>. Bir yıl önce {tr(once(v, 12)[1])} idi; inşaat faaliyeti {yon(son(v)[1] - once(v, 12)[1], 'hızlandı', 'yavaşladı')}."),
  ], vitrin="ekonomik-guven")


# ---------------- Ulusal hesaplar ----------------
def _kbgsyh(v):
    (k, a, x), (k2, a2, x2) = v["iller"][0], v["iller"][-1]
    return f"Kişi başına gelirin en yüksek olduğu il <b>{a}</b> ({tr(x, 0)} dolar). En düşük il {a2} ({tr(x2, 0)} dolar); arada yaklaşık {tr(x / x2)} kat fark var."


def _kbtr(v):
    p, x = son(v)
    return f"Türkiye'de kişi başına gelir {p} yılında <b>{tr(x, 0)} dolar</b>."


K("milli-gelir", "Milli gelir", "var(--accent)", ["16"],
  "Türkiye ne kadar üretiyor, gelir illere nasıl dağılıyor? TÜİK'in ulusal ve bölgesel hesapları.",
  [
      dict(id="kisi-basi-tr", baslik="Kişi başına gelir ne kadar?", alt="Kişi başına gayrisafi yurt içi hasıla, ABD doları.",
           tur="cizgi", birim="$", akis="DF_UH_BH_KISI_BASI", baslangic="2004", filtre={"REF_AREA": "TR", "UNIT_MEASURE": "USD"}, ozet=_kbtr),
      dict(id="kisi-basi-il", baslik="Hangi ilde kişi başına gelir daha yüksek?", alt="İllere göre kişi başına GSYH (ABD doları), son yıl.",
           tur="harita", birim="$", akis="DF_UH_BH_KISI_BASI", baslangic="2004", filtre={"DUZEY_SEVIYE": "3", "UNIT_MEASURE": "USD"}, ayir="REF_AREA", ozet=_kbgsyh),
      dict(id="buyume-katki", baslik="Büyümeye en çok hangi iller katkı verdi?", alt="İllerin Türkiye GSYH büyümesine katkısı (yüzde puan), son yıl. İlk 15 il.",
           tur="cubuk", birim="puan", akis="DF_UH_BH_KATKI", baslangic="2004", filtre={"DUZEY_SEVIYE": "3"}, ayir="REF_AREA", ilk=15,
           ozet=lambda v: f"Türkiye'nin büyümesine en çok <b>{v['kategoriler'][0][0]}</b> katkı verdi ({tr(v['kategoriler'][0][1], 2)} puan, {v['donem']})."),
      dict(id="sektor-pay", baslik="Ekonomide hangi sektör ne kadar yer tutuyor?", alt="Sektörlerin gayrisafi katma değer içindeki payı (%), Türkiye, son yıl.",
           tur="cubuk", birim="%", akis="DF_UH_BH_PAY_SEKTOREL", baslangic="2004", filtre={"REF_AREA": "TR", "KIRILIM_SEVIYE": "A10"}, ayir="FAALIYET_KOD",
           haric=["B1G", "B1GQ", "D21X31", "C"],
           ozet=lambda v: f"Ekonomideki en büyük pay <b>{kucuk(v['kategoriler'][0][0])}</b> sektörüne ait ({oran(v['kategoriler'][0][1])})."),
  ], vitrin="kisi-basi-tr")


# ---------------- Enerji ----------------
def _hh(v):
    (a, x), (b, y) = v["kategoriler"][:2]
    t = sum(z for _, z in v["kategoriler"])
    return f"Evlerde en çok <b>{kucuk(a)}</b> kullanılıyor; toplam tüketimdeki payı %{tr(x / t * 100, 0)}. İkinci sırada {kucuk(b)} var."


def _hh_alan(v):
    (a, x), = v["kategoriler"][:1]
    t = sum(z for _, z in v["kategoriler"])
    return f"Evde harcanan enerjinin en büyük kısmı <b>{kucuk(a)}</b> için kullanılıyor (%{tr(x / t * 100, 0)})."


def _sanayi(v):
    (a, x), = v["kategoriler"][:1]
    return f"Sanayide en çok enerji tüketen sektör <b>{kucuk(a)}</b>."


K("enerji", "Enerji", "var(--accent)", ["5"],
  "Evlerde ve fabrikalarda hangi enerji kaynağı ne kadar kullanılıyor, elektrik ve yakıt fiyatları nasıl değişiyor?",
  [
      dict(id="hanehalki-kaynak", baslik="Evlerde en çok hangi enerji kullanılıyor?", alt="Hanelerin nihai enerji tüketimi, kaynağa göre (terajul), son yıl.",
           tur="cubuk", birim="TJ", akis="DF_HH_ENERJI", filtre={"KULLANIM_ALANI": "_T"}, ayir="ENERJI_KAYNAK", haric=["T"],
           adlar={"11K": "Kömür", "1311": "Doğal gaz", "14": "Elektrik", "1512": "Güneş", "1513": "Jeotermal", "HT11": "Katı biyokütle (odun vb.)", "O4600": "Petrol ürünleri", "P98": "Diğer"}, ozet=_hh),
      dict(id="hanehalki-alan", baslik="Evde enerjiyi en çok ne için harcıyoruz?", alt="Hanelerin nihai enerji tüketimi, kullanım alanına göre (terajul), son yıl.",
           tur="cubuk", birim="TJ", akis="DF_HH_ENERJI", filtre={"ENERJI_KAYNAK": "T"}, ayir="KULLANIM_ALANI", haric=["_T"],
           adlar={"1": "Isınma", "2": "Serinletme", "3": "Sıcak su", "4": "Yemek pişirme", "5": "Aydınlatma ve elektrikli ev aletleri", "_O": "Diğer"}, ozet=_hh_alan),
      dict(id="akaryakit", baslik="Akaryakıt fiyatları nasıl değişti?", alt="Ortalama perakende fiyat (TL/litre). TÜFE için derlenen fiyatlar.",
           tur="cizgi", birim="TL", akis="DF_TUFE_SDMX_TT07", baslangic="2025-01", filtre={"COICOP_2018": ["0722101", "0722201", "0722301"]}, ayir="COICOP_2018",
           adlar={"0722101": "Motorin", "0722201": "Benzin", "0722301": "LPG"}, sifirdan=False,
           ozet=lambda v: f"{dn(son(v, 'Benzin')[0])} ayında benzinin litresi ortalama <b>{tr(son(v, 'Benzin')[1], 2)} TL</b>, motorinin litresi {tr(son(v, 'Motorin')[1], 2)} TL."),
      dict(id="elektrik-gaz", baslik="Elektrik ve doğal gaz fiyatı ne kadar?", alt="Ortalama tüketici fiyatı: elektrik (TL/kWh) ve doğal gaz (TL/m³).",
           tur="cizgi", birim="TL", akis="DF_TUFE_SDMX_TT07", baslangic="2025-01", filtre={"COICOP_2018": ["0451001", "0452101"]}, ayir="COICOP_2018",
           adlar={"0451001": "Elektrik", "0452101": "Doğal gaz"}, sifirdan=False,
           ozet=lambda v: f"Elektriğin kilovatsaati <b>{tr(son(v, 'Elektrik')[1], 2)} TL</b>, doğal gazın metreküpü {tr(son(v, 'Doğal gaz')[1], 2)} TL ({dn(son(v, 'Elektrik')[0])})."),
      dict(id="sanayi-enerji", baslik="Sanayide enerjiyi en çok kim tüketiyor?", alt="Sanayi sektörlerinin yıllık nihai enerji tüketimi (terajul), son yıl. İlk 12 sektör.",
           tur="cubuk", birim="TJ", akis="DF_SANAYI_ENERJI_YILLIK_NIHAI_TUKETIM_TJ", filtre={"ENERJI_KAYNAK": "T"}, ayir="BOLUM_VE_GRUPLAR", haric=["_T", "C231", "C235", "C23K", "C24A", "C24B"], ilk=12, genis=True,
           adlar={"F414243": "İnşaat", "C23": "Çimento, cam, seramik vb. (metalik olmayan mineraller)", "C24": "Ana metal sanayii (demir-çelik vb.)"}, ozet=_sanayi),
  ], vitrin="hanehalki-kaynak")


# ---------------- Dış ticaret ----------------
def _hadler(v):
    p, x = son(v)
    d = "ucuz kaldığını" if x < 100 else "değerlendiğini"
    return f"Dış ticaret hadleri {dn(p)} ayında <b>{tr(x)}</b>. Bu sayı, sattığımız malların aldıklarımıza göre 2021'e kıyasla {d} gösteriyor."


def _hizmet(v):
    (a, x), (b, y) = v["kategoriler"][:2]
    return f"Türkiye'nin en çok sattığı hizmet <b>{kucuk(a)}</b> ({tr(x / 1000)} milyar dolar, {v['donem']}). İkinci sırada {kucuk(b)} var."


HIZMET = ["SA", "SB", "SC", "SD", "SE", "SF", "SG", "SH", "SI", "SJ", "SK", "SL"]
K("dis-ticaret", "Dış ticaret", "var(--accent)", ["17"],
  "Türkiye dünyaya ne satıyor, ne alıyor? Mal ve hizmet ticaretinin miktarı ve değeri.",
  [
      dict(id="hadler", baslik="Sattığımız mallar aldıklarımıza göre ne kadar değerli?", alt="Dış ticaret hadleri endeksi (ihracat birim değeri / ithalat birim değeri × 100).",
           tur="cizgi", birim="", akis="DF_DIS_TICARET_HADLERI_V1", baslangic="2013-01", filtre={"FREQ": "M", "DTE_SEKTOR_KODLARI": "T", "SITC_REV4_205": "_Z"},
           esik=100, esik_adi="100", sifirdan=False, ozet=_hadler),
      dict(id="ihracat-miktar", baslik="Ne kadar mal satıyoruz?", alt="İhracat miktar endeksi (2021=100). Fiyattan bağımsız olarak satılan malın hacmi.",
           tur="cizgi", birim="", akis="DF_IHRACAT_MIKTAR_ENDEKS_V1", baslangic="2013-01", filtre={"FREQ": "M", "DTE_SEKTOR_KODLARI": "T", "SITC_REV4_205": "_Z"}, sifirdan=False,
           ozet=lambda v: f"İhracat miktar endeksi {dn(son(v)[0])} ayında <b>{tr(son(v)[1])}</b>. Bir yıl önce {tr(once(v, 12)[1])} idi."),
      dict(id="ithalat-miktar", baslik="Ne kadar mal alıyoruz?", alt="İthalat miktar endeksi (2021=100).",
           tur="cizgi", birim="", akis="DF_ITHALAT_MIKTAR_ENDEKS_V1", baslangic="2013-01", filtre={"FREQ": "M", "DTE_SEKTOR_KODLARI": "T", "SITC_REV4_205": "_Z"}, sifirdan=False,
           ozet=lambda v: f"İthalat miktar endeksi {dn(son(v)[0])} ayında <b>{tr(son(v)[1])}</b>. Bir yıl önce {tr(once(v, 12)[1])} idi."),
      dict(id="hizmet-ihracati", baslik="Dünyaya en çok hangi hizmeti satıyoruz?", alt="Hizmet ihracatı, türe göre (milyon dolar), son yıl.",
           tur="cubuk", birim="milyon $", akis="DF_UHTI_HIZMET_TURU_C", filtre={"EKONOMIK_GOSTERGE": "13", "HIZMET_TUR": HIZMET}, ayir="HIZMET_TUR", ozet=_hizmet),
      dict(id="hizmet-dengesi", baslik="Hizmet ticaretinde ne kadar fazla veriyoruz?", alt="Hizmet ihracatı ve ithalatı (milyon dolar).",
           tur="cizgi", birim="milyon $", akis="DF_UHTI_HIZMET_TURU_C", filtre={"EKONOMIK_GOSTERGE": ["13", "14"], "HIZMET_TUR": "S"}, ayir="EKONOMIK_GOSTERGE",
           adlar={"13": "Hizmet ihracatı", "14": "Hizmet ithalatı"},
           ozet=lambda v: f"Türkiye {son(v)[0]} yılında hizmet ticaretinde <b>{tr((son(v, 'Hizmet ihracatı')[1] - son(v, 'Hizmet ithalatı')[1]) / 1000)} milyar dolar</b> fazla verdi."),
  ], vitrin="hadler")


# ---------------- Çevre ----------------
K("cevre", "Çevre", "var(--accent)", ["3"],
  "Ne kadar çöp üretiyoruz, ne kadar su çekiyoruz, çevre için ne kadar vergi ödüyoruz?",
  [
      dict(id="atik", baslik="Kişi başına ne kadar çöp çıkıyor?", alt="Belediyelerin topladığı kişi başına günlük ortalama atık (kg/kişi-gün).",
           tur="cizgi", birim="kg", akis="DF_ATIK_BELEDIYE_HIZMET_YONETIM_GOSTERGE_V1", filtre={"BELEDIYE_ATIK_GOSTERGE": "7"}, sifirdan=False,
           ozet=lambda v: f"Belediyeler {son(v)[0]} yılında kişi başına günde ortalama <b>{tr(son(v)[1], 2)} kg</b> atık topladı."),
      dict(id="su", baslik="Kişi başına ne kadar su çekiliyor?", alt="Belediye şebekesi için kişi başına günlük çekilen su (litre).",
           tur="cizgi", birim="litre", akis="DF_SU_ATIKSU_BELEDIYE_GOSTERGE_V1", filtre={"BELEDIYE_NITELIK_SU": "11"}, sifirdan=False,
           ozet=lambda v: f"Belediye şebekesine {son(v)[0]} yılında kişi başına günde <b>{tr(son(v)[1], 0)} litre</b> su çekildi."),
      dict(id="cevre-vergi", baslik="Çevre için ne kadar vergi ödeniyor?", alt="Çevresel vergiler, türe göre (milyon TL).",
           tur="cizgi", birim="milyon TL", akis="DF_CEVRESEL_VERGI", ayir="CEVRESEL_VERGILER", haric=["_T"],
           ozet=lambda v: f"Çevresel vergilerin en büyük kalemi <b>{kucuk(v['seriler'][0]['ad'])}</b> ({son(v, v['seriler'][0]['ad'])[0]})."),
      dict(id="sera-gazi", baslik="Kişi başına ne kadar sera gazı salıyoruz?", alt="Kişi başına toplam sera gazı emisyonu (ton CO₂ eşdeğeri).",
           tur="cizgi", birim="ton", akis="DF_KISI_BASI_SERA_GAZ_EMISYON", sifirdan=False,
           ozet=lambda v: f"{son(v)[0]} yılında kişi başına <b>{tr(son(v)[1])} ton</b> sera gazı salındı. {seri(v)[0][0]} yılında bu miktar {tr(seri(v)[0][1])} tondu."),
  ], vitrin="atik")


# ---------------- Eğitim ----------------
K("egitim", "Eğitim", "var(--accent)", ["4"],
  "Kaç yıl okula gidiyoruz, gençlerin ne kadarı üniversite bitiriyor, iller arasında fark ne kadar?",
  [
      dict(id="egitim-suresi", baslik="Ortalama kaç yıl okula gidiyoruz?", alt="25 yaş ve üstü nüfusun ortalama eğitim süresi (yıl).",
           tur="cizgi", birim="yıl", akis="DF_ORTALAMA_EGITIM_SURE", filtre={"REF_AREA": "TR", "CINSIYET": ["1", "2"]}, ayir="CINSIYET",
           adlar={"1": "Erkek", "2": "Kadın"}, sifirdan=False,
           ozet=lambda v: f"Erkekler ortalama <b>{tr(son(v, 'Erkek')[1])} yıl</b>, kadınlar {tr(son(v, 'Kadın')[1])} yıl okula gitmiş ({son(v, 'Erkek')[0]})."),
      dict(id="il-egitim", baslik="Hangi ilde eğitim süresi daha uzun?", alt="İllere göre ortalama eğitim süresi (yıl), son yıl.",
           tur="harita", birim="yıl", akis="DF_ORTALAMA_EGITIM_SURE", filtre={"DUZEY_SEVIYE": "3", "CINSIYET": "_T"}, ayir="REF_AREA",
           ozet=harita_ozet("Eğitim süresinin", lambda x: f"{tr(x)} yıl")),
      dict(id="universite", baslik="Gençlerin ne kadarı üniversite bitirdi?", alt="25-34 yaş nüfusta yükseköğretim mezunlarının oranı (%).",
           tur="cizgi", birim="%", akis="DF_YUKSEKOGRETIM_MEZUN_ORAN", filtre={"CINSIYET": ["1", "2"]}, ayir="CINSIYET", adlar={"1": "Erkek", "2": "Kadın"},
           ozet=lambda v: f"25-34 yaşındaki kadınların <b>{oran(son(v, 'Kadın')[1])}</b>, erkeklerin {oran(son(v, 'Erkek')[1])} kadarı üniversite mezunu ({son(v, 'Kadın')[0]})."),
  ], vitrin="egitim-suresi")


# ---------------- Ulaştırma ----------------
K("ulastirma", "Ulaştırma", "var(--accent)", ["15"],
  "Yollarda kaç araç var, trafikte kaç kaza oluyor, kaç kişi hayatını kaybediyor?",
  [
      dict(id="arac-sayisi", baslik="Trafikte kaç araç var?", alt="Trafiğe kayıtlı motorlu kara taşıtı sayısı, türe göre.",
           tur="cizgi", birim="araç", akis="DF_MOTORLU_KARA_TASIT_YIL_V3", filtre={"ARAC_TUR": ["1", "4", "6", "9", "5"]}, ayir="ARAC_TUR",
           ozet=lambda v: f"{son(v, 'Otomobil')[0]} yılında trafikte <b>{buyuk(son(v, 'Otomobil')[1])}</b> otomobil vardı. {seri(v, 'Otomobil')[0][0]} yılında bu sayı {buyuk(seri(v, 'Otomobil')[0][1])} idi."),
      dict(id="trafik-olu", baslik="Trafik kazalarında kaç kişi ölüyor?", alt="Trafik kazalarında ölen kişi sayısı (kaza yerinde ve 30 gün içinde).",
           tur="cizgi", birim="kişi", akis="DF_TRAFIK_KAZA_KAYITLI_ARAC_OLU_YARALI_V1", filtre={"TRAFIK_KAZA_GOSTERGE": "10", "KAZA_OLUM_DURUM": ["1", "2"]}, ayir="KAZA_OLUM_DURUM",
           adlar={"1": "Kaza yerinde", "2": "Hastanede (30 gün içinde)"},
           ozet=lambda v: f"{son(v)[0]} yılında trafik kazalarında <b>{buyuk(sum(s['noktalar'][-1][1] for s in v['seriler']))}</b> kişi hayatını kaybetti."),
      dict(id="kaza-sayisi", baslik="Yılda kaç ölümlü veya yaralanmalı kaza oluyor?", alt="Ölümlü ve yaralanmalı trafik kazası sayısı.",
           tur="cizgi", birim="kaza", akis="DF_TRAFIK_KAZA_KAYITLI_ARAC_OLU_YARALI_V1", filtre={"TRAFIK_KAZA_GOSTERGE": "9"},
           ozet=lambda v: f"{son(v)[0]} yılında <b>{buyuk(son(v)[1])}</b> ölümlü veya yaralanmalı trafik kazası oldu."),
  ], vitrin="arac-sayisi")


# ---------------- Tarım ----------------
K("tarim", "Tarım", "var(--accent)", ["13"],
  "Tarlada ve ahırda neler oluyor: traktör sayısı, süt üretimi ve tarımın diğer istatistikleri.",
  [
      dict(id="traktor", baslik="Tarlada kaç traktör var?", alt="Toplam traktör sayısı.",
           tur="cizgi", birim="traktör", akis="DF_TARIM_MAK_TRAKTOR", filtre={"BEYGIR_GUCU": "_T", "TRAKTOR_TURU": "_T"}, sifirdan=False,
           ozet=lambda v: f"{son(v)[0]} yılında Türkiye'de <b>{buyuk(son(v)[1])}</b> traktör vardı."),
      dict(id="sut", baslik="Ayda ne kadar süt toplanıyor?", alt="Ticari süt işletmelerince toplanan inek sütü (ton).",
           tur="cizgi", birim="ton", akis="DF_SUT_URUNLERI_AYLIK_V2", baslangic="2015-01", filtre={"FREQ": "M", "SUT_URUN_AYLIK": "1"},
           ozet=lambda v: f"{dn(son(v)[0])} ayında süt işletmeleri <b>{buyuk(son(v)[1])} ton</b> inek sütü topladı."),
      dict(id="sut-urunleri", baslik="Sütten en çok ne üretiliyor?", alt="Aylık süt ürünleri üretimi (ton), son ay.",
           tur="cubuk", birim="ton", akis="DF_SUT_URUNLERI_AYLIK_V2", baslangic="2025-01", filtre={"FREQ": "M"}, ayir="SUT_URUN_AYLIK", haric=["1", "5"],
           ozet=lambda v: f"Süt ürünleri arasında en çok <b>{kucuk(v['kategoriler'][0][0])}</b> üretiliyor ({buyuk(v['kategoriler'][0][1])} ton, {dn(v['donem'])})."),
  ], vitrin="traktor")


# ---------------- Kültür ve turizm ----------------
K("turizm", "Turizm ve kültür", "var(--accent)", ["14", "10"],
  "Turistler Türkiye'de ne kadar harcıyor, parayı en çok neye veriyor?",
  [
      dict(id="turizm-harcama", baslik="Turistler Türkiye'de ne kadar harcıyor?", alt="Yurt içi turizm tüketimi (cari fiyatlarla, TÜİK tablosundaki birimle): yabancı ziyaretçiler ve Türkiye'de yaşayanlar.",
           tur="cizgi", birim="", akis="DF_TU_T1", filtre={"INDICATOR": ["T_YOYITT", "T_YYITT"], "TURIZM_URUN": "_T"}, ayir="INDICATOR",
           adlar={"T_YOYITT": "Yabancı ziyaretçiler", "T_YYITT": "Türkiye'de yaşayanlar"},
           ozet=lambda v: f"Yabancı ziyaretçilerin Türkiye'deki harcaması {seri(v, 'Yabancı ziyaretçiler')[0][0]} ile {son(v)[0]} arasında TL olarak <b>{tr(son(v, 'Yabancı ziyaretçiler')[1] / seri(v, 'Yabancı ziyaretçiler')[0][1])} katına</b> çıktı."),
      dict(id="turizm-urun", baslik="Turistler parayı en çok neye harcıyor?", alt="İç turizm tüketimi, ürüne göre, son yıl.",
           tur="cubuk", birim="", akis="DF_TU_T1", filtre={"INDICATOR": "T_ITT"}, ayir="TURIZM_URUN", haric=["_T", "1"],
           ozet=lambda v: f"Turizm harcamalarının en büyük kalemi <b>{kucuk(v['kategoriler'][0][0])}</b>; toplamın %{tr(v['kategoriler'][0][1] / sum(x for _, x in v['kategoriler']) * 100, 0)} kadarı bu kaleme gidiyor ({v['donem']})."),
  ], vitrin="turizm-urun")


# ---------------- Gösterge kartları (KPI) ----------------
# Her konu sayfasının üstündeki kartlar. id: (kısa ad, vurgulanan seri ya da None, ek ayarlar)
KPI = {
    "enflasyon-yillik": ("Yıllık enflasyon",), "enflasyon-aylik": ("Aylık enflasyon",), "ufe": ("Üretici enflasyonu",),
    "insaat-maliyet": ("İnşaat maliyeti, yıllık", "Toplam"), "katki": ("En büyük katkı (puan)",),
    "issizlik": ("İşsizlik oranı", "Toplam"), "genc-issizlik": ("Genç işsizliği", "15-24 yaş"), "katilim": ("Kadınların işgücüne katılımı", "Kadın"),
    "atil-isgucu": ("Atıl işgücü oranı", "Atıl işgücü oranı"), "kayit-disi": ("Kayıt dışı çalışma", "Toplam"),
    "nufus": ("Nüfus",), "yaslanma": ("65 yaş ve üstü payı", "65 yaş ve üstü"), "dogurganlik": ("Doğurganlık hızı",),
    "dogum-sayisi": ("Yıllık doğum",), "ilk-evlenme": ("Kadınlarda ilk evlenme yaşı", "Kadın"),
    "ekonomik-guven": ("Ekonomik güven endeksi",), "tuketici-guven": ("Tüketici güven endeksi",), "konut-satis": ("Aylık konut satışı", None, {"kpi_toplam": True}),
    "yabanciya-satis": ("Yabancıya konut satışı",), "insaat-uretim": ("İnşaat üretim endeksi",),
    "kisi-basi-tr": ("Kişi başına gelir",), "kisi-basi-il": ("En yüksek gelirli il",), "sektor-pay": ("En büyük sektörün payı",), "buyume-katki": ("Büyümeye en çok katkı",),
    "akaryakit": ("Benzin, litre", "Benzin"), "elektrik-gaz": ("Elektrik, kWh", "Elektrik"), "hanehalki-alan": ("Evde ısınmanın payı", None, {"kpi_pay": True}),
    "hanehalki-kaynak": ("Evde doğal gazın payı", None, {"kpi_pay": True}),
    "hadler": ("Dış ticaret hadleri",), "ihracat-miktar": ("İhracat miktar endeksi",), "ithalat-miktar": ("İthalat miktar endeksi",),
    "hizmet-dengesi": ("Hizmet ihracatı", "Hizmet ihracatı"),
    "atik": ("Kişi başı günlük atık",), "su": ("Kişi başı günlük su",), "sera-gazi": ("Kişi başı sera gazı",),
    "egitim-suresi": ("Ortalama eğitim süresi, kadın", "Kadın"), "universite": ("Üniversite mezunu kadın (25-34)", "Kadın"), "il-egitim": ("Eğitim süresi en uzun il",),
    "arac-sayisi": ("Otomobil sayısı", "Otomobil"), "trafik-olu": ("Trafikte ölen", None, {"kpi_toplam": True}), "kaza-sayisi": ("Ölümlü/yaralanmalı kaza",),
    "traktor": ("Traktör sayısı",), "sut": ("Aylık toplanan inek sütü",), "sut-urunleri": ("En çok üretilen süt ürünü",),
    "turizm-urun": ("En büyük turizm harcaması", None, {"kpi_pay": True}),
}
for _k in KONULAR:
    for _g in _k["grafikler"]:
        if _g["id"] in KPI:
            t = KPI[_g["id"]]
            _g["kpi"] = t[0]
            if len(t) > 1 and t[1]:
                _g.setdefault("vurgu", t[1])
            if len(t) > 2:
                _g.update(t[2])

# Değişimin yönü: +1 artış iyi haber, -1 artış kötü haber, yoksa nötr (gri).
YON = {"enflasyon-yillik": -1, "enflasyon-aylik": -1, "ufe": -1, "insaat-maliyet": -1, "issizlik": -1, "genc-issizlik": -1, "katilim": 1,
       "atil-isgucu": -1, "kayit-disi": -1, "ekonomik-guven": 1, "tuketici-guven": 1, "insaat-uretim": 1, "kisi-basi-tr": 1, "akaryakit": -1,
       "elektrik-gaz": -1, "hadler": 1, "ihracat-miktar": 1, "hizmet-dengesi": 1, "atik": -1, "sera-gazi": -1, "egitim-suresi": 1, "universite": 1,
       "trafik-olu": -1, "kaza-sayisi": -1}
for _k in KONULAR:
    for _g in _k["grafikler"]:
        if _g["id"] in YON:
            _g["yon"] = YON[_g["id"]]
