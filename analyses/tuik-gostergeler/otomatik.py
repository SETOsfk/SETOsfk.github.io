"""Panodaki her zaman serisinden kendiliğinden üretilen analizler (analizler.py'deki elle yazılmış 11 analize ek).

Üç tür:
  egilim  her gösterge uzun vadede artıyor mu, azalıyor mu? (Mann-Kendall testi, Sen eğimi)
  fark    aynı grafikteki gruplar (kadın-erkek, ilk el-ikinci el...) arasındaki fark anlamlı mı, daralıyor mu?
          İki grup: eşleştirilmiş t testi; üç ve daha fazla grup: Friedman testi.
  iliski  farklı konulardaki göstergelerin yıllık değişimleri birlikte hareket ediyor mu?
          Pearson r + t testi, tüm çiftler için Benjamini-Hochberg düzeltmesi (q).
Seriler önce yıllığa çevrilir (yalnızca tam yıllar): aylık verideki mevsim ve ardışık bağımlılık sonucu şişirmesin.
Her analiz Türkçe ve İngilizce metinle yazılır. Çıktı veri/analizler.json'a eklenir (tur alanıyla).
Denetim: python3 otomatik.py --test
"""
import json
import math
import statistics
from pathlib import Path

from konular import tr, oran, buyuk, kucuk
import ceviri

VERI = Path(__file__).parent / "veri"
TOPLA = {"konut-satis", "yabanciya-satis", "sut"}  # aylık akım: yıllık toplam alınır; diğerleri yıllık ortalama

# çok serili grafiklerde göstergenin kısa adı: "İşsizlik oranı (kadın)"
TABAN = {
    "issizlik": ("İşsizlik oranı", "Unemployment rate"), "genc-issizlik": ("İşsizlik oranı", "Unemployment rate"),
    "katilim": ("İşgücüne katılım oranı", "Participation rate"), "kayit-disi": ("Kayıt dışı çalışma", "Informal employment"),
    "yaslanma": ("Nüfus payı", "Population share"), "ilk-evlenme": ("İlk evlenme yaşı", "Age at first marriage"),
    "egitim-suresi": ("Ortalama eğitim süresi", "Years of schooling"), "universite": ("Üniversite mezunu oranı, 25-34 yaş", "Share with a degree, age 25-34"),
    "insaat-maliyet": ("İnşaat maliyeti, yıllık", "Construction cost, annual"), "konut-satis": ("Konut satışı", "House sales"),
    "akaryakit": ("Litre fiyatı", "Price per litre"), "cevre-vergi": ("Çevre vergisi", "Environmental tax"),
    "turizm-harcama": ("Turizm harcaması", "Tourism spending"), "arac-sayisi": ("Kayıtlı araç", "Registered vehicles"),
    "trafik-olu": ("Trafikte ölen", "Road deaths"),
}
OZEL_AD = {("elektrik-gaz", "Elektrik"): ("Elektrik fiyatı (kWh)", "Electricity price (kWh)"),
           ("elektrik-gaz", "Doğal gaz"): ("Doğal gaz fiyatı (m³)", "Natural gas price (m³)")}
# gruplar arası karşılaştırma: grafik -> (seriler, ölçü) ; ölçü "duzey" ya da "degisim"
FARK = {
    "issizlik": (["Kadın", "Erkek"], "duzey"), "genc-issizlik": (["15-24 yaş", "15 yaş ve üstü"], "duzey"),
    "katilim": (["Erkek", "Kadın"], "duzey"), "kayit-disi": (["Tarım", "Tarım dışı"], "duzey"),
    "ilk-evlenme": (["Erkek", "Kadın"], "duzey"), "egitim-suresi": (["Erkek", "Kadın"], "duzey"),
    "universite": (["Kadın", "Erkek"], "duzey"), "insaat-maliyet": (["Malzeme", "İşçilik"], "duzey"),
    "konut-satis": (["İkinci el", "İlk el"], "duzey"), "hizmet-dengesi": (["Hizmet ihracatı", "Hizmet ithalatı"], "duzey"),
    "akaryakit": (["Benzin", "Motorin", "LPG"], "duzey"), "cevre-vergi": (None, "degisim"), "arac-sayisi": (None, "degisim"),
}
# Konular arası ilişki için sınanacak çiftler. Hepsi sınanır, sonuç ne çıkarsa yazılır (anlamsız çıkanlar da bilgi verir).
# Tüm çiftleri körlemesine taramak sahte ilişkiler üretir (ör. hizmet ihracatı ile nüfus); bu yüzden yalnızca
# arasında makul bir bağ beklenebilecek çiftler seçildi. Kullanıcı her çifti "Karşılaştır" sayfasında kendisi de tarayabilir.
CIFT = [
    ("enflasyon-yillik", "tuketici-guven"), ("enflasyon-yillik", "konut-satis"), ("enflasyon-yillik", "ekonomik-guven"),
    ("enflasyon-yillik", "yabanciya-satis"), ("enflasyon-yillik", "hadler"), ("ufe", "insaat-maliyet"), ("ufe", "hadler"),
    ("issizlik", "ekonomik-guven"), ("issizlik", "insaat-uretim"), ("issizlik", "tuketici-guven"), ("issizlik", "konut-satis"),
    ("genc-issizlik", "universite"), ("katilim", "egitim-suresi"), ("katilim", "universite"), ("katilim", "dogurganlik"),
    ("dogurganlik", "ilk-evlenme"), ("dogum-sayisi", "ilk-evlenme"), ("dogum-sayisi", "katilim"),
    ("ihracat-miktar", "ithalat-miktar"), ("ithalat-miktar", "ekonomik-guven"), ("ithalat-miktar", "insaat-uretim"),
    ("ihracat-miktar", "hadler"), ("konut-satis", "insaat-uretim"), ("konut-satis", "tuketici-guven"), ("konut-satis", "yabanciya-satis"),
    ("insaat-uretim", "ekonomik-guven"), ("kisi-basi-tr", "arac-sayisi"), ("kisi-basi-tr", "sera-gazi"), ("kisi-basi-tr", "atik"),
    ("kisi-basi-tr", "hizmet-dengesi"), ("arac-sayisi", "kaza-sayisi"), ("arac-sayisi", "trafik-olu"), ("arac-sayisi", "sera-gazi"),
    ("kaza-sayisi", "trafik-olu"), ("nufus", "atik"), ("nufus", "su"), ("sera-gazi", "atik"), ("traktor", "sut"),
    ("kayit-disi", "issizlik"), ("kayit-disi", "egitim-suresi"), ("atil-isgucu", "tuketici-guven"),
]


# ---------------------------------------------------------------- istatistik (saf Python)
def _betacf(a, b, x):
    qab, qap, qam, c, d = a + b, a + 1, a - 1, 1.0, 1 - (a + b) * x / (a + 1)
    d = 1 / (d if abs(d) > 1e-30 else 1e-30); h = d
    for m in range(1, 300):
        m2 = 2 * m
        for aa in (m * (b - m) * x / ((qam + m2) * (a + m2)), -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))):
            d = 1 + aa * d; d = 1 / (d if abs(d) > 1e-30 else 1e-30)
            c = 1 + aa / c; c = c if abs(c) > 1e-30 else 1e-30
            h *= d * c
        if abs(d * c - 1) < 3e-12:
            break
    return h


def ibeta(a, b, x):
    if x <= 0 or x >= 1:
        return 0.0 if x <= 0 else 1.0
    bt = math.exp(math.lgamma(a + b) - math.lgamma(a) - math.lgamma(b) + a * math.log(x) + b * math.log(1 - x))
    return bt * _betacf(a, b, x) / a if x < (a + 1) / (a + b + 2) else 1 - bt * _betacf(b, a, 1 - x) / b


def p_t(t, df):
    """İki yönlü t testi p değeri."""
    return ibeta(df / 2, 0.5, df / (df + t * t))


def p_ki(x, df):
    """Ki-kare üst kuyruk olasılığı (düzenlenmiş üst eksik gama)."""
    a, x = df / 2, x / 2
    if x <= 0:
        return 1.0
    if x < a + 1:
        s = t = 1 / a; n = a
        for _ in range(500):
            n += 1; t *= x / n; s += t
            if t < s * 1e-14:
                break
        return 1 - s * math.exp(-x + a * math.log(x) - math.lgamma(a))
    b, c, d = x + 1 - a, 1e300, 1 / (x + 1 - a); h = d
    for i in range(1, 500):
        an = -i * (i - a); b += 2
        d = an * d + b; d = 1 / (d if abs(d) > 1e-300 else 1e-300)
        c = b + an / c; c = c if abs(c) > 1e-300 else 1e-300
        h *= d * c
        if abs(d * c - 1) < 1e-14:
            break
    return math.exp(-x + a * math.log(x) - math.lgamma(a)) * h


def mann_kendall(ys):
    """Eğilim testi: (S, p, Sen eğimi). Bağlar için varyans düzeltmesi yapılmadı (yıllık ortalamalarda bağ nadir)."""
    n = len(ys)
    s = sum((ys[j] > ys[i]) - (ys[j] < ys[i]) for i in range(n) for j in range(i + 1, n))
    v = n * (n - 1) * (2 * n + 5) / 18
    z = 0 if s == 0 else (s - (1 if s > 0 else -1)) / math.sqrt(v)
    sen = statistics.median((ys[j] - ys[i]) / (j - i) for i in range(n) for j in range(i + 1, n))
    return s, math.erfc(abs(z) / math.sqrt(2)), sen


def pearson(x, y):
    n = len(x)
    r = statistics.correlation(x, y)
    r = max(-0.999999, min(0.999999, r))
    t = r * math.sqrt((n - 2) / (1 - r * r))
    e, k = statistics.linear_regression(x, y)
    return r, p_t(t, n - 2), e, k


def spearman(x, y):
    rk = lambda v: [sorted(v).index(a) + (sorted(v).count(a) - 1) / 2 for a in v]
    return statistics.correlation(rk(x), rk(y))


def esli_t(a, b):
    d = [x - y for x, y in zip(a, b)]
    n, m = len(d), statistics.mean(d)
    s = statistics.stdev(d)
    if s == 0:
        return m, 0.0
    return m, p_t(m / (s / math.sqrt(n)), n - 1)


def friedman(M):
    """M: satır = blok (yıl), sütun = grup. (ki-kare, p, Kendall W, ortalama sıralar)."""
    n, k = len(M), len(M[0])
    R = [0.0] * k
    for row in M:
        s = sorted(row)
        for j, v in enumerate(row):
            R[j] += s.index(v) + (s.count(v) + 1) / 2
    ki = 12 / (n * k * (k + 1)) * sum(r * r for r in R) - 3 * n * (k + 1)
    return ki, p_ki(ki, k - 1), ki / (n * (k - 1)), [r / n for r in R]


def bh(ps):
    n = len(ps)
    s = sorted(range(n), key=lambda i: ps[i])
    q, m = [0.0] * n, 1.0
    for j in range(n - 1, -1, -1):
        m = min(m, ps[s[j]] * n / (j + 1)); q[s[j]] = m
    return q


# ---------------------------------------------------------------- yardımcılar
def py(p):
    return "0,001'den küçük" if p < 0.001 else tr(p, 3)


def py_en(p):
    return "< 0.001" if p < 0.001 else f"{p:.3f}"


def fmt(v, birim, en=False):
    if birim == "%":
        return f"{v:,.1f}%" if en else oran(v)
    s = ceviri.sayi(v) if en else buyuk(v)
    b = {"$": "dollars" if en else "dolar", "milyon $": "million dollars" if en else "milyon dolar", "milyon TL": "million TL" if en else "milyon TL"}.get(birim, birim)
    if en:
        b = {"kişi": "people", "bebek": "births", "çocuk": "children", "yaş": "years", "yıl": "years", "konut": "homes", "araç": "vehicles",
             "kaza": "crashes", "traktör": "tractors", "ton": "tonnes", "litre": "litres"}.get(b, b)
    return f"{s} {b}".strip()


def yillik(n, topla):
    """Aylık/çeyreklik seriyi tam yıllara çevir; yıllık seriyi olduğu gibi bırak."""
    if not n:
        return []
    if len(n[0][0]) == 4:
        return [(int(p), v) for p, v in n if v is not None]
    tam = 12 if len(n[0][0]) == 7 and n[0][0][4] == "-" and "Q" not in n[0][0] else 4
    Y = {}
    for p, v in n:
        if v is not None:
            Y.setdefault(int(p[:4]), []).append(v)
    return [(y, sum(v) if topla else sum(v) / len(v)) for y, v in sorted(Y.items()) if len(v) == tam]


def gostergeler():
    """Panodaki tüm çizgi serileri, yıllık hale getirilmiş olarak."""
    G = []
    for p in sorted(VERI.glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        if not isinstance(d, dict) or "grafikler" not in d:
            continue
        for g in d["grafikler"]:
            if g["tur"] != "cizgi":
                continue
            S = [s for s in g["veri"]["seriler"] if not s.get("kesik")]
            if g.get("kpi_toplam") and len(S) > 1:  # toplamı olmayan grafik (konut satışı, trafikte ölen): toplam seri ekle
                ds = [dict(x["noktalar"]) for x in S]
                ort = sorted(set.intersection(*[set(d) for d in ds]))
                S = [dict(ad="Toplam", noktalar=[[p, sum(d[p] for d in ds)] for p in ort])] + S
                g = {**g, "vurgu": "Toplam"}
            for s in S:
                cok = len(S) > 1
                if (g["id"], s["ad"]) in OZEL_AD:
                    ad, ad_en = OZEL_AD[(g["id"], s["ad"])]
                elif cok and s["ad"] == "Toplam" and g["id"] in TABAN:
                    ad, ad_en = TABAN[g["id"]]
                elif cok and g["id"] in TABAN:
                    t, te = TABAN[g["id"]]
                    ad, ad_en = f"{t} ({kucuk(s['ad'])})", f"{te} ({ceviri.seri_en(s['ad']).lower()})"
                elif cok:
                    ad, ad_en = s["ad"], ceviri.seri_en(s["ad"])
                else:
                    ad = g.get("kpi") or g["baslik"]
                    ad_en = (ceviri.GRAFIK.get(g["id"]) or (None, None, None))[2] or g.get("baslik_en") or ad
                y = yillik(s["noktalar"], g["id"] in TOPLA)
                G.append(dict(konu=d["id"], gid=g["id"], seri=s["ad"], ad=ad, ad_en=ad_en, birim=g.get("birim", ""), y=y,
                              ana=not cok or s["ad"] == (g.get("vurgu") or S[0]["ad"]),
                              kaynak=dict(konu=d["id"], grafik=g["id"], ad=g.get("kaynak", ""), akis=g["akis"])))
    return G


def cizgi(seriler, birim="", **ek):
    return dict(tur="cizgi", birim=birim, veri=dict(seriler=[dict(ad=a, noktalar=[[str(p), v] for p, v in n], **o) for a, n, o in seriler]), **ek)


def degisim(y, puan):
    d = dict(y)
    return [(p, v - d[p - 1] if puan else (v / d[p - 1] - 1) * 100) for p, v in y if p - 1 in d and (puan or d[p - 1])]


# ---------------------------------------------------------------- 1. eğilim
def egilim(g):
    y = g["y"][-15:]
    if len(y) < 6:
        return None
    ys = [v for _, v in y]
    s, p, sen = mann_kendall(ys)
    y0, y1, n = y[0][0], y[-1][0], len(y)
    puan = g["birim"] in ("%", "‰")
    artis = sum(b > a for a, b in zip(ys, ys[1:]))
    anl = p < 0.05
    yon, yon_en = ("artış", "rising") if sen > 0 else ("düşüş", "falling")
    if puan or min(ys) <= 0:
        hiz, hiz_en = f"{tr(abs(sen), 2 if abs(sen) < 1 else 1)} {'puan' if puan else fmt(1, g['birim']).split(' ', 1)[-1]}", f"{abs(sen):,.2f} {'points' if puan else ''}".strip()
    else:
        b = ((ys[-1] / ys[0]) ** (1 / (n - 1)) - 1) * 100
        hiz, hiz_en = f"%{tr(abs(b))}", f"{abs(b):.1f}%"
    ad = g["ad"]
    if anl:
        baslik = f"{ad} {y0}–{y1} döneminde düzenli olarak {'arttı' if sen > 0 else 'azaldı'}"
        baslik_en = f"{g['ad_en']} {yon_en} steadily, {y0}–{y1}"
    else:
        baslik = f"{ad}: {y0}–{y1} döneminde belirgin bir yön yok"
        baslik_en = f"{g['ad_en']}: no clear direction, {y0}–{y1}"
    bulgu = (f"{y0}–{y1} döneminde bu gösterge yılda ortalama <b>{hiz}</b> {'arttı' if sen > 0 else 'azaldı'}. "
             f"{n - 1} yılın {artis} tanesinde bir önceki yıla göre yükseldi. Son değer {fmt(ys[-1], g['birim'])} ({y1}). "
             + ("Bu gidiş tesadüf sayılamayacak kadar düzenli." if anl else "Bazı yıllar arttı, bazı yıllar azaldı; bu yüzden belli bir yöne gittiğini söyleyemeyiz."))
    bulgu_en = (f"Between {y0} and {y1} this indicator {'rose' if sen > 0 else 'fell'} by an average of <b>{hiz_en}</b> a year. "
                f"It went up in {artis} of {n - 1} years. Latest value: {fmt(ys[-1], g['birim'], True)} ({y1}). "
                + ("The movement is too steady to be chance." if anl else "It rose in some years and fell in others, so there is no clear direction."))
    son8 = y[-8:]
    e, k = statistics.linear_regression([a for a, _ in son8], [b for _, b in son8])
    t = e * (y1 + 1) + k
    if anl and (t > 0 or min(ys) <= 0):
        ongoru = f"Son {len(son8)} yılın eğilimi sürerse {y1 + 1} yılında yaklaşık <b>{fmt(t, g['birim'])}</b> olur. Bu, geçmiş eğilimin bir yıl uzatılmasıdır; resmî tahmin değildir."
        ongoru_en = f"If the trend of the last {len(son8)} years continues, it will be about <b>{fmt(t, g['birim'], True)}</b> in {y1 + 1}. This extends the past trend by one year; it is not an official forecast."
        tahmin = [[str(y1), ys[-1]], [str(y1 + 1), t]]
    else:
        ongoru = "Belirgin bir eğilim olmadığı için bu gösterge için ileriye dönük bir hesap yapmak yanıltıcı olur. Son yılların ortalaması daha iyi bir rehberdir."
        ongoru_en = "With no clear trend, projecting this indicator forward would be misleading. The average of recent years is a better guide."
        tahmin = None
    S = [(ad, y, {})] + ([("Eğilim sürerse", tahmin, {"kesik": True})] if tahmin else [])
    return dict(id=f"e-{g['gid']}" + (f"-{G_SIRA[g['gid']].index(g['seri'])}" if len(G_SIRA[g['gid']]) > 1 else ""), tur="egilim", konu=g["konu"], baslik=baslik, baslik_en=baslik_en,
                bulgu=bulgu, bulgu_en=bulgu_en, ongoru=ongoru, ongoru_en=ongoru_en, p=p, guc=abs(s) / (n * (n - 1) / 2),
                yontem="Seri yıllığa çevrildi (yalnızca tam yıllar). Eğilim Mann-Kendall testiyle sınandı: her yıl, sonraki tüm yıllarla karşılaştırılır; artışlar düşüşlerden düzenli biçimde fazlaysa eğilim anlamlıdır. Yıllık değişim hızı Sen eğimidir (yıllık farkların ortancası) ya da düzey göstergelerinde bileşik yıllık büyümedir. İleriye dönük hesap son 8 yılın doğrusal eğilimidir.",
                yontem_en="The series was converted to annual values (full years only). The trend was tested with the Mann-Kendall test, which compares every year with all later years. The annual rate is Sen's slope (median of pairwise slopes) or, for level indicators, compound annual growth. The projection is the linear trend of the last 8 years.",
                grafik=cizgi(S, g["birim"]), kaynaklar=[g["kaynak"]],
                sonuc=f"Eğilim %5 düzeyinde istatistiksel olarak anlamlı{'dır' if anl else ' değildir'}.", sonuc_en=f"The trend is {'' if anl else 'not '}statistically significant at the 5% level.",
                teknik=[["Mann-Kendall", "mk"], [f"p = {py(p)}", "p"], [f"Sen: {hiz}", "sen"]])


# ---------------------------------------------------------------- 2. gruplar arası fark
def fark(G):
    out = []
    for gid, (seriler, olcu) in FARK.items():
        grup = [g for g in G if g["gid"] == gid]
        if seriler:
            grup = [next((g for g in grup if g["seri"] == s), None) for s in seriler]
        if len(grup) < 2 or None in grup:
            continue
        puan = grup[0]["birim"] in ("%", "‰")
        Y = [dict(degisim(g["y"], puan) if olcu == "degisim" else g["y"]) for g in grup]
        ortak = sorted(set.intersection(*[set(y) for y in Y]))[-15:]
        if len(ortak) < 5:
            continue
        M = [[y[p] for y in Y] for p in ortak]
        k = grup[0]["konu"]
        adlar = [kucuk(g["seri"]) for g in grup]
        adlar_en = [ceviri.seri_en(g["seri"]).lower() for g in grup]
        taban, taban_en = TABAN.get(gid, (grup[0]["ad"].split(" (")[0], grup[0]["ad_en"].split(" (")[0]))
        y0, y1 = ortak[0], ortak[-1]
        if len(grup) == 2:
            a, b = [r[0] for r in M], [r[1] for r in M]
            m, p = esli_t(a, b)
            gap = [x - z for x, z in zip(a, b)]
            _, pg, sg = mann_kendall(gap)
            ust = sum(x > z for x, z in zip(a, b))
            bir = "puan" if puan else fmt(1, grup[0]["birim"]).split(" ", 1)[-1] if grup[0]["birim"] not in ("", "%") else ""
            bir_en = "points" if puan else ""
            fark_s = lambda v: f"{tr(abs(v), 1 if abs(v) < 100 else 0) if abs(v) < 1e4 else buyuk(abs(v))} {bir}".strip()
            fark_en = lambda v: f"{ceviri.sayi(abs(v))} {bir_en}".strip()
            daral = pg < 0.05 and (sg < 0) == (gap[-1] > 0)
            genis = pg < 0.05 and not daral
            durum = "daralıyor" if daral else "açılıyor" if genis else "belirgin biçimde değişmiyor"
            durum_en = "is narrowing" if daral else "is widening" if genis else "is not changing clearly"
            baslik = f"{taban}: {adlar[0]} ile {adlar[1]} arasındaki fark {durum}"
            baslik_en = f"{taban_en}: the gap between {adlar_en[0]} and {adlar_en[1]} {durum_en}"
            bulgu = (f"{y1} yılında {adlar[0]} için {fmt(a[-1], grup[0]['birim'])}, {adlar[1]} için {fmt(b[-1], grup[0]['birim'])}; aradaki fark <b>{fark_s(gap[-1])}</b>. "
                     f"Karşılaştırılan {len(ortak)} yılın {ust if gap[-1] > 0 else len(ortak) - ust} tanesinde {adlar[0] if gap[-1] > 0 else adlar[1]} daha yüksekti. Fark {y0} yılında {fark_s(gap[0])} idi. "
                     + ("Bu fark tesadüf değil; yıllar boyunca kalıcı." if p < 0.05 else "Fark yıldan yıla değiştiği için iki grup arasında kalıcı bir fark olduğunu söyleyemeyiz."))
            bulgu_en = (f"In {y1}: {adlar_en[0]} {fmt(a[-1], grup[0]['birim'], True)}, {adlar_en[1]} {fmt(b[-1], grup[0]['birim'], True)}; the gap is <b>{fark_en(gap[-1])}</b>. "
                        f"The gap was {fark_en(gap[0])} in {y0}. "
                        + ("The gap is not chance; it has lasted over the years." if p < 0.05 else "The gap changes from year to year, so we cannot say there is a lasting difference."))
            if daral and abs(sg) > 0:
                yil = abs(gap[-1] / sg)
                ongoru = (f"Fark yılda ortalama {fark_s(sg)} daralıyor. " + (f"Bu hız sürerse fark yaklaşık <b>{round(yil)} yıl</b> içinde kapanır." if yil < 40 else "Bu hızla farkın kapanması onlarca yıl sürer."))
                ongoru_en = f"The gap narrows by about {fark_en(sg)} a year. " + (f"At this pace it would close in about <b>{round(yil)} years</b>." if yil < 40 else "At this pace closing it would take decades.")
            elif genis:
                ongoru = f"Fark yılda ortalama {fark_s(sg)} açılıyor. Bu gidiş değişmezse gruplar arasındaki mesafe büyümeye devam eder."
                ongoru_en = f"The gap widens by about {fark_en(sg)} a year. If nothing changes, the distance between the groups keeps growing."
            else:
                ongoru = f"Fark ne düzenli olarak büyüyor ne de küçülüyor. Yakın dönemde benzer bir farkın sürmesi beklenir."
                ongoru_en = f"The gap is neither growing nor shrinking steadily. A similar gap is likely to persist in the near term."
            yontem = "Seriler yıllığa çevrildi ve aynı yıllar eşleştirildi. Farkın sıfırdan ayrı olup olmadığı eşleştirilmiş t testiyle, farkın zamanla daralıp daralmadığı Mann-Kendall testiyle sınandı."
            yontem_en = "Series were converted to annual values and matched by year. Whether the gap differs from zero was tested with a paired t-test; whether it narrows over time, with the Mann-Kendall test."
            pp = p
            sonuc = f"İki grup arasındaki fark %5 düzeyinde istatistiksel olarak anlamlı{'dır' if p < 0.05 else ' değildir'}. Farkın zaman içindeki değişimi anlamlı{'dır' if pg < 0.05 else ' değildir'}."
            sonuc_en = f"The gap between the groups is {'' if p < 0.05 else 'not '}statistically significant at the 5% level; its change over time is {'' if pg < 0.05 else 'not '}significant."
            teknik = [["t", "t"], [f"p = {py(p)}", "p"], [f"Mann-Kendall p = {py(pg)}", "mk"]]
        else:
            ki, p, W, R = friedman(M)
            sira = sorted(range(len(grup)), key=lambda j: -R[j])
            ne = "yıllık değişimi" if olcu == "degisim" else "düzeyi"
            ort = [statistics.mean(r[j] for r in M) for j in range(len(grup))]
            baslik = f"{taban}: en hızlı artan {adlar[sira[0]]}" if olcu == "degisim" else f"{taban}: en yüksek {adlar[sira[0]]}"
            baslik_en = f"{taban_en}: {adlar_en[sira[0]]} grows fastest" if olcu == "degisim" else f"{taban_en}: {adlar_en[sira[0]]} is highest"
            dg = lambda v, en=False: (f"{v:,.1f}%" if en else oran(v)) if olcu == "degisim" else fmt(v, grup[0]["birim"], en)
            bulgu = (f"{len(grup)} grubun {ne} {len(ortak)} yıl boyunca ({y0}–{y1}) karşılaştırıldı. Sıralama: "
                     + ", ".join(f"{adlar[j]} ({dg(ort[j])})" for j in sira) + ". "
                     + ("Bu sıralama tesadüf değil; aynı gruplar her yıl öne çıkıyor." if p < 0.05 else "Sıralama yıldan yıla değiştiği için gruplar arasında kalıcı bir fark olduğunu söyleyemeyiz."))
            bulgu_en = (f"{len(grup)} groups compared over {len(ortak)} years ({y0}–{y1}). Ranking: "
                        + ", ".join(f"{adlar_en[j]} ({dg(ort[j], True)})" for j in sira) + ". "
                        + ("The ranking is not chance; the same groups come out ahead every year." if p < 0.05 else "The ranking changes from year to year, so there is no lasting difference."))
            ongoru = (f"Sıralama yıldan yıla {'büyük ölçüde aynı kalıyor' if W > 0.6 else 'kısmen değişiyor' if W > 0.3 else 'sık sık değişiyor'} "
                      + ("Bu tutarlılık sürerse önümüzdeki yıllarda da benzer bir sıralama beklenir." if W > 0.6 else "Bu yüzden geçmiş sıralamaya bakarak gelecek için güvenilir bir şey söylemek zor."))
            ongoru_en = (f"The ranking is {'largely stable' if W > 0.6 else 'partly stable' if W > 0.3 else 'unstable'} from year to year "
                         + ("If this holds, a similar ranking is likely in coming years." if W > 0.6 else "So the past ranking says little about the future."))
            yontem = "Seriler yıllığa çevrildi ve aynı yıllar eşleştirildi. Friedman testi her yıl grupları kendi içinde sıralar ve ortalama sıraların farklı olup olmadığını sınar; ölçü birimi farklı olsa bile sıralamaya baktığı için grupları adil karşılaştırır. Kendall W, sıralamanın yıllar arasında ne kadar tutarlı olduğunu gösterir (0 hiç, 1 tam)."
            yontem_en = "Series were converted to annual values and matched by year. The Friedman test ranks the groups within each year and tests whether average ranks differ. Kendall's W shows how stable the ranking is across years (0 none, 1 perfect)."
            pp = p
            sonuc = f"Gruplar arasındaki fark %5 düzeyinde istatistiksel olarak anlamlı{'dır' if p < 0.05 else ' değildir'}."
            sonuc_en = f"The difference between the groups is {'' if p < 0.05 else 'not '}statistically significant at the 5% level."
            teknik = [[f"Friedman χ² = {tr(ki, 2)}", "ki"], [f"p = {py(p)}", "p"], [f"Kendall W = {tr(W, 2)}", "W"]]
        seri_ad = [g["seri"] for g in grup]
        out.append(dict(id=f"f-{gid}", tur="fark", konu=k, baslik=baslik, baslik_en=baslik_en, bulgu=bulgu, bulgu_en=bulgu_en,
                        ongoru=ongoru, ongoru_en=ongoru_en, yontem=yontem, yontem_en=yontem_en, p=pp, sonuc=sonuc, sonuc_en=sonuc_en, teknik=teknik,
                        grafik=cizgi([(a, [(p_, y[p_]) for p_ in ortak], {}) for a, y in zip(seri_ad, Y)], "%" if olcu == "degisim" and not puan else grup[0]["birim"]),
                        kaynaklar=[grup[0]["kaynak"]]))
    return out


# ---------------------------------------------------------------- 3. konular arası ilişki
def iliski(G):
    ana = {g["gid"]: g for g in G if g["ana"]}
    A = sorted({x for c in CIFT for x in c if x in ana})
    C = []
    for ga, gb in CIFT:
        a, b = ana.get(ga), ana.get(gb)
        if not a or not b:
            continue
        da, db = dict(degisim(a["y"], a["birim"] in ("%", "‰"))), dict(degisim(b["y"], b["birim"] in ("%", "‰")))
        ortak = sorted(set(da) & set(db))
        if len(ortak) < 6:
            continue
        x, y = [da[p] for p in ortak], [db[p] for p in ortak]
        if statistics.pstdev(x) == 0 or statistics.pstdev(y) == 0:
            continue
        r, p, e, k = pearson(x, y)
        C.append(dict(a=a, b=b, r=r, p=p, e=e, k=k, n=len(ortak), ortak=ortak, x=x, y=y, da=da, db=db, sp=spearman(x, y)))
    for c, q in zip(C, bh([c["p"] for c in C])):
        c["q"] = q
    out = []
    for c in sorted(C, key=lambda c: c["q"]):
        a, b, r = c["a"], c["b"], c["r"]
        if c["q"] >= 0.05:
            out.append(yok(c, len(C)))
            continue
        ay = "aynı" if r > 0 else "ters"
        dv = lambda g, v, en=False: (f"{v:+.1f} points" if en else f"{tr(v, 1)} puan") if g["birim"] in ("%", "‰") else (f"{v:+.1f}%" if en else f"%{tr(v, 1)}")
        guc = "çok güçlü" if abs(r) >= 0.8 else "güçlü" if abs(r) >= 0.6 else "orta"
        guc_en = "very strong" if abs(r) >= 0.8 else "strong" if abs(r) >= 0.6 else "moderate"
        bulgu = (f"{c['ortak'][0]}–{c['ortak'][-1]} arasındaki {c['n']} yılda <b>{a['ad']}</b> ile <b>{b['ad']}</b> her yıl birlikte değişti: {'biri arttığında diğeri de genelde arttı' if r > 0 else 'biri arttığında diğeri genelde azaldı'}. "
                 f"Bu bağ {guc}. Pek çok gösterge çiftine birden baktık; bu kadar belirgin bir bağ tesadüfle açıklanamaz.")
        bulgu_en = (f"Over {c['n']} years ({c['ortak'][0]}–{c['ortak'][-1]}), annual changes in <b>{a['ad_en']}</b> and <b>{b['ad_en']}</b> moved in {'the same' if r > 0 else 'opposite'} direction{'' if r > 0 else 's'}: "
                    f"a {guc_en} link. We checked many pairs at once; a link this clear cannot be explained by chance.")
        # a'nın b'den daha yeni verisi varsa: geçmiş ilişkiden b için bir işaret çıkar
        yeni = [p for p in sorted(c["da"]) if p > max(c["db"])]
        if yeni:
            p0 = yeni[-1]; t = c["e"] * c["da"][p0] + c["k"]
            ongoru = (f"{a['ad']} {p0} yılında {dv(a, c['da'][p0])} değişti; {b['ad']} için {p0} verisi henüz yok. Geçmişteki ilişki sürerse {b['ad']} için yaklaşık <b>{dv(b, t)}</b> değişim beklenir. İlişki nedensellik göstermez.")
            ongoru_en = (f"{a['ad_en']} changed by {dv(a, c['da'][p0], True)} in {p0}; {b['ad_en']} has no {p0} data yet. If the past relationship holds, expect a change of about <b>{dv(b, t, True)}</b>. Correlation is not causation.")
        else:
            ongoru = (f"Bu iki gösterge birlikte izlenebilir: birinde beklenmedik bir değişim, diğerinde de benzer bir hareketin habercisi olabilir. Ancak ilişki nedensellik göstermez; ikisini de etkileyen ortak bir etken olabilir.")
            ongoru_en = "These two indicators are worth watching together: a surprise in one may signal a similar move in the other. But correlation is not causation; a common factor may drive both."
        out.append(dict(id=f"i-{a['gid']}-{b['gid']}", tur="iliski", konu=a["konu"], konu2=b["konu"], p=c["q"],
                        baslik=f"{a['ad']} ile {b['ad']} {ay} yönde hareket ediyor",
                        baslik_en=f"{a['ad_en']} and {b['ad_en']} move in {'the same' if r > 0 else 'opposite'} direction{'' if r > 0 else 's'}",
                        bulgu=bulgu, bulgu_en=bulgu_en, ongoru=ongoru, ongoru_en=ongoru_en,
                        yontem=YONTEM_I.format(n=len(C)), yontem_en=YONTEM_I_EN.format(n=len(C)),
                        sonuc="İlişki, düzeltilmiş p değerine göre %5 düzeyinde istatistiksel olarak anlamlıdır.", sonuc_en="The relationship is statistically significant at the 5% level (adjusted p).",
                        teknik=[[f"r = {tr(r, 2)}", "r"], [f"p = {py(c['p'])}", "p"], [f"q = {py(c['q'])}", "q"]],
                        grafik=cizgi([(a["ad"], [(p, c["da"][p]) for p in c["ortak"]], {}), (b["ad"], [(p, c["db"][p]) for p in c["ortak"]], {})], "%"),
                        kaynaklar=[a["kaynak"], b["kaynak"]]))
    return out, len(C)


YONTEM_I = ("Aralarında makul bir bağ beklenebilecek {n} gösterge çifti seçildi ve her birinin yıllık değişimleri karşılaştırıldı. Değişimlere bakmak, iki serinin yalnızca zamanla birlikte büyümesinden doğan sahte ilişkileri ayıklar. "
            "Çok sayıda çifte birden bakınca bazıları şans eseri bağlıymış gibi görünebilir. Bu yüzden ölçütü sıkılaştırdık (düzeltilmiş p değeri): bir bağa ancak bu sıkı ölçütü geçerse gerçek dedik. "
            "İstatistik dilinde: Pearson korelasyonu t testiyle sınandı, p değerleri Benjamini-Hochberg yöntemiyle düzeltildi (q), karar q < 0,05 sınırına göre verildi.")
YONTEM_I_EN = ("{n} indicator pairs with a plausible link were selected and their annual changes compared. Using changes rather than levels removes spurious links from shared time trends. "
               "Pearson correlation was tested with a t-test, and p-values were adjusted for multiple testing with Benjamini-Hochberg (q). Decisions use q < 0.05.")


def yok(c, n):
    """Anlamlı çıkmayan çift: bu da bir bulgu."""
    a, b, r = c["a"], c["b"], c["r"]
    return dict(id=f"i-{a['gid']}-{b['gid']}", tur="iliski", konu=a["konu"], konu2=b["konu"], p=c["q"],
                baslik=f"{a['ad']} ile {b['ad']} birlikte hareket etmiyor",
                baslik_en=f"{a['ad_en']} and {b['ad_en']} do not move together",
                bulgu=(f"{c['ortak'][0]}–{c['ortak'][-1]} arasındaki {c['n']} yılda iki göstergenin yıllık değişimlerine baktık. "
                       "Birlikte düzenli olarak artıp azalmıyorlar; görülen küçük benzerlikler tesadüf olabilir."),
                bulgu_en=(f"We looked at annual changes over {c['n']} years ({c['ortak'][0]}–{c['ortak'][-1]}). "
                          "They do not rise and fall together; the small similarities could be chance."),
                ongoru=(f"Biri değiştiğinde diğerinin de değişeceğini bekletecek bir kanıt yok. "
                        + ("Gözlem sayısı az olduğu için daha uzun bir seriyle sonuç değişebilir." if c["n"] < 12 else "Bu ikisi birbirinden büyük ölçüde bağımsız hareket ediyor.")),
                ongoru_en=("There is no evidence that a change in one predicts a change in the other. "
                           + ("With few observations, a longer series could change this." if c["n"] < 12 else "The two move largely independently.")),
                yontem=YONTEM_I.format(n=n), yontem_en=YONTEM_I_EN.format(n=n),
                sonuc="İlişki, düzeltilmiş p değerine göre %5 düzeyinde istatistiksel olarak anlamlı değildir.", sonuc_en="The relationship is not statistically significant at the 5% level (adjusted p).",
                teknik=[[f"r = {tr(r, 2)}", "r"], [f"p = {py(c['p'])}", "p"], [f"q = {py(c['q'])}", "q"]],
                grafik=cizgi([(a["ad"], [(p, c["da"][p]) for p in c["ortak"]], {}), (b["ad"], [(p, c["db"][p]) for p in c["ortak"]], {})], "%"),
                kaynaklar=[a["kaynak"], b["kaynak"]])


G_SIRA = {}


def uret():
    G = gostergeler()
    for g in G:
        G_SIRA.setdefault(g["gid"], []).append(g["seri"])
    E = [x for x in (egilim(g) for g in G) if x]
    E.sort(key=lambda a: (a["p"] >= 0.05, a["p"]))
    F = fark(G)
    I, n = iliski(G)
    I.sort(key=lambda a: a["p"])
    yol = VERI / "analizler.json"
    d = json.loads(yol.read_text(encoding="utf-8")) if yol.exists() else {"analizler": []}
    el = [a for a in d["analizler"] if a.get("tur", "ozel") == "ozel"]
    for a in el:
        a["tur"] = "ozel"
    d["analizler"] = el + I + F + E
    d["ozet"] = dict(egilim=len(E), egilim_anlamli=sum(a["p"] < 0.05 for a in E), fark=len(F), iliski=len(I), iliski_sinanan=n, ozel=len(el))
    yol.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("otomatik analiz:", d["ozet"])
    return d


def _test():
    # bilinen değerler: t=2.228, df=10 -> p≈0.05 ; ki-kare 5.991, df=2 -> p≈0.05 ; MK düzenli artış p küçük
    assert abs(p_t(2.228, 10) - 0.05) < 0.001
    assert abs(p_ki(5.991, 2) - 0.05) < 0.001 and abs(p_ki(30.578, 15) - 0.01) < 0.001
    assert mann_kendall(list(range(10)))[1] < 0.001 and mann_kendall([1, 3, 2, 3, 1, 2, 3, 1])[1] > 0.5
    ki, p, W, _ = friedman([[1, 2, 3]] * 6)
    assert abs(ki - 12) < 1e-9 and abs(W - 1) < 1e-9
    assert [round(x, 3) for x in bh([0.01, 0.04, 0.03])] == [0.03, 0.04, 0.04]
    print("otomatik: testler geçti")


if __name__ == "__main__":
    import sys
    _test() if "--test" in sys.argv else uret()
