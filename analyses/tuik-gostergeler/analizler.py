"""Veri setlerini birlikte okuyan analizler ve basit öngörüler.

Girdi: tuik.py'nin yazdığı veri/{konu}.json dosyaları. Çıktı: veri/analizler.json.
Her analiz bir bulgu, bir öngörü, yöntem notu ve bir grafik verir. Veri eksikse analiz atlanır.
Öngörüler resmî tahmin değildir: son yılların eğilimi sürerse ne olacağını gösteren basit hesaplardır.
"""
import json
import statistics
from pathlib import Path

from konular import dn, tr, oran, buyuk, kucuk

VERI = Path(__file__).parent / "veri"


def yukle():
    D = {}
    for p in VERI.glob("*.json"):
        if p.stem in ("ozet", "analizler"):
            continue
        d = json.loads(p.read_text(encoding="utf-8"))
        if not isinstance(d, dict) or "grafikler" not in d:
            continue  # dizin.json, tufe-maddeler.json gibi konu dışı dosyalar
        D[p.stem] = {g["id"]: g for g in d.get("grafikler", [])}
    return D


def seri(D, konu, gid, ad=None):
    s = D[konu][gid]["veri"]["seriler"]
    s = [x for x in s if x["ad"] == ad] if ad else s[:1]
    return [(p, v) for p, v in s[0]["noktalar"] if v is not None]


def kaynak(D, konu, gid):
    g = D[konu][gid]
    return dict(konu=konu, grafik=gid, ad=g.get("kaynak", ""), akis=g["akis"])


def yil_once(p):
    return str(int(p[:4]) - 1) + p[4:]


def egilim(noktalar, son_n):
    """Son n noktaya doğrusal eğilim; (eğim, sabit) — x yıl olarak."""
    n = noktalar[-son_n:]
    xs = [int(p[:4]) for p, _ in n]
    ys = [v for _, v in n]
    e, s = statistics.linear_regression(xs, ys)
    return e, s


def iliski(a, b):
    ortak = sorted(set(dict(a)) & set(dict(b)))
    if len(ortak) < 12:
        return None, ortak
    da, db = dict(a), dict(b)
    return statistics.correlation([da[p] for p in ortak], [db[p] for p in ortak]), ortak


def yuvarla(noktalar, n=12, topla=True):
    """n dönemlik kayan toplam/ortalama (mevsim etkisini yumuşatır)."""
    out = []
    for i in range(n - 1, len(noktalar)):
        w = [v for _, v in noktalar[i - n + 1:i + 1]]
        out.append((noktalar[i][0], sum(w) if topla else sum(w) / n))
    return out


def cizgi(seriler, birim="", **ek):
    return dict(tur="cizgi", birim=birim, veri=dict(seriler=[dict(ad=a, noktalar=[list(x) for x in n], **o) for a, n, o in seriler]), **ek)


# ---------------------------------------------------------------- analizler
def enflasyon_yonu(D):
    y = seri(D, "fiyatlar", "enflasyon-yillik")
    m = seri(D, "fiyatlar", "enflasyon-aylik")
    hiz = []  # son 3 ayın hızı yıla yayılırsa
    for i in range(2, len(m)):
        c = 1
        for _, v in m[i - 2:i + 1]:
            c *= 1 + v / 100
        hiz.append((m[i][0], (c ** 4 - 1) * 100))
    p, yy = y[-1]
    ort = sum(v for _, v in m[-3:]) / 3
    h = hiz[-1][1]
    yavas = h < yy
    bas = "2024-01"
    return dict(
        id="enflasyon-yonu", konu="fiyatlar", baslik="Enflasyon nereye gidiyor?",
        bulgu=f"Son üç ayda fiyatlar ayda ortalama <b>{oran(ort)}</b> arttı. Bu hız bir yıl boyunca sürerse yıllık enflasyon <b>{oran(h)}</b> olur. Bugünkü yıllık oran ise {oran(yy)} ({dn(p)}).",
        ongoru=(f"Aylık artış hızı yıllık oranın altında kaldığı için yıllık enflasyonun önümüzdeki aylarda <b>düşmeye devam etmesi</b> beklenir." if yavas
                else f"Aylık artış hızı yıllık oranın üstüne çıktığı için yıllık enflasyonun önümüzdeki aylarda <b>yükselme riski</b> var."),
        yontem="Son üç ayın aylık TÜFE değişimleri bileşik olarak yıla yayıldı. Ocak ve temmuz gibi zam aylarında bu ölçü sıçrayabilir; tek aya değil eğilime bakılmalı.",
        grafik=cizgi([("Yıllık enflasyon", [x for x in y if x[0] >= bas], {}), ("Son 3 ayın hızı, yıla yayılmış", [x for x in hiz if x[0] >= bas], {"kesik": True})], "%"),
        kaynaklar=[kaynak(D, "fiyatlar", "enflasyon-yillik"), kaynak(D, "fiyatlar", "enflasyon-aylik")])


def uretici_tuketici(D):
    t = seri(D, "fiyatlar", "enflasyon-yillik")
    u = seri(D, "fiyatlar", "ufe")
    td = dict(t)
    ortak = [p for p, _ in u if p in td]
    p = ortak[-1]
    fark = dict(u)[p] - td[p]
    return dict(
        id="uretici-tuketici", konu="fiyatlar", baslik="Fabrikadaki fiyatlar rafa ne getiriyor?",
        bulgu=f"Üreticilerin sattığı malların fiyatı bir yılda <b>{oran(dict(u)[p])}</b>, tüketici fiyatları {oran(td[p])} arttı ({dn(p)}). Üretici fiyatları tüketici fiyatlarından {tr(abs(fark))} puan {'daha yavaş' if fark < 0 else 'daha hızlı'} artıyor.",
        ongoru=("Maliyetler raf fiyatlarından yavaş arttığı için <b>maliyet kaynaklı fiyat baskısı azalıyor</b>. Bu durum tüketici enflasyonunun gerilemesini destekler." if fark < 0
                else "Maliyetler raf fiyatlarından hızlı arttığı için bu fark birkaç ay içinde <b>tüketici fiyatlarına yansıyabilir</b>."),
        yontem="Yİ-ÜFE ve TÜFE'nin yıllık değişimleri aynı ay için karşılaştırıldı. Üretici fiyatları genellikle tüketici fiyatlarına birkaç ay gecikmeyle yansır.",
        grafik=cizgi([("Tüketici fiyatları (TÜFE)", [x for x in t if x[0] >= "2018-01"], {}), ("Üretici fiyatları (Yİ-ÜFE)", u, {})], "%"),
        kaynaklar=[kaynak(D, "fiyatlar", "enflasyon-yillik"), kaynak(D, "fiyatlar", "ufe")])


def konut_guven(D):
    ss = D["ekonomi"]["konut-satis"]["veri"]["seriler"]
    tot = {}
    for s in ss:
        for p, v in s["noktalar"]:
            tot[p] = tot.get(p, 0) + v
    sat = sorted(tot.items())
    yil = yuvarla(sat, 12)
    g = seri(D, "ekonomi", "ekonomik-guven")
    g12 = yuvarla(g, 12, topla=False)
    # yıllık değişimler arasındaki ilişki
    yd = dict(yil)
    sd = [(p, (v / yd[yil_once(p)] - 1) * 100) for p, v in yil if yil_once(p) in yd]
    gd_ = dict(g12)
    gd = [(p, v - gd_[yil_once(p)]) for p, v in g12 if yil_once(p) in gd_]
    r, _ = iliski(sd, gd)
    p, son = yil[-1]
    once_ = yd.get(yil_once(p))
    gson, g6 = g[-1][1], g[-7][1] if len(g) > 6 else g[0][1]
    dus = gson < g6
    ilk = yil[0][0]
    endeks = lambda n: [(p_, v / dict(n)[ilk] * 100) for p_, v in n if p_ >= ilk]
    return dict(
        id="konut-guven", konu="ekonomi", baslik="Ekonomiye güven ve konut satışları birlikte mi hareket ediyor?",
        bulgu=f"Son 12 ayda <b>{buyuk(son)}</b> konut satıldı; bu sayı bir yıl öncesine göre %{tr(abs(son / once_ - 1) * 100)} {'fazla' if son > once_ else 'az'}." + (
            (f" Güven arttığı yıllarda satışlar da genelde arttı (bağ {'güçlü' if r >= 0.6 else 'orta' if r >= 0.3 else 'zayıf'})." if r > 0.1 else " Güvendeki değişim ile satışlardaki değişim arasında belirgin bir bağ yok.") if r is not None else ""),
        ongoru=(f"Ekonomik güven son altı ayda {'düştü' if dus else 'yükseldi'} ({tr(g6)} → {tr(gson)}). "
                + ("İkisi geçmişte aynı yönde hareket ettiği için konut satışlarının önümüzdeki aylarda " + ("<b>zayıf kalması</b> beklenebilir." if dus else "<b>toparlanması</b> beklenebilir.")
                   if r is not None and r > 0.3 else "Ancak geçmişte ikisi arasında güçlü bir bağ görülmediği için güven tek başına satışlar için iyi bir işaret değil.")),
        yontem="Mevsim etkisini gidermek için satışlar 12 aylık toplam, güven endeksi 12 aylık ortalama olarak alındı ve başlangıç = 100 olacak şekilde endekslendi. Bağın gücü, iki serinin yıllık değişimleri arasındaki Pearson korelasyonuyla ölçüldü" + (f" (r = {tr(r, 2)})" if r is not None else "") + ". Birlikte hareket etmeleri, birinin diğerine yol açtığını göstermez.",
        grafik=cizgi([("Konut satışı (12 aylık toplam)", endeks(yil), {}), ("Ekonomik güven (12 aylık ort.)", endeks(g12), {})], "", esik=100, esik_adi=f"{dn(ilk)} = 100", sifirdan=False),
        kaynaklar=[kaynak(D, "ekonomi", "konut-satis"), kaynak(D, "ekonomi", "ekonomik-guven")])


def reel_getiri(D):
    g = D["ekonomi"]["reel-getiri"]
    k = g["veri"]["kategoriler"]
    yenen = [a for a, v in k if v > 0]
    kaybeden = [a for a, v in k if v <= 0]
    y = seri(D, "fiyatlar", "enflasyon-yillik")[-1][1]
    return dict(
        id="reel-getiri", konu="ekonomi", baslik="Son bir yılda paranın değerini ne korudu?",
        bulgu=(f"Son 12 ayda enflasyonu yenen yatırım araçları: <b>{', '.join(yenen)}</b>. " if yenen else "Son 12 ayda hiçbir yatırım aracı enflasyonu yenemedi. ")
              + (f"{', '.join(kaybeden)} enflasyonun gerisinde kaldı." if kaybeden else ""),
        ongoru=f"Yıllık enflasyon {oran(y)} civarında kaldıkça bir yatırımın değerini koruması için yılda en az bu kadar getirmesi gerekir. Enflasyon düştükçe bu çıta da düşer.",
        yontem="TÜİK'in finansal yatırım araçlarının TÜFE ile arındırılmış son 12 aylık reel getirileri. Sıfırın altı, paranın satın alma gücünü kaybettiği anlamına gelir.",
        grafik=dict(tur="cubuk", birim="%", veri=dict(donem=g["veri"]["donem"], kategoriler=k)),
        kaynaklar=[kaynak(D, "ekonomi", "reel-getiri"), kaynak(D, "fiyatlar", "enflasyon-yillik")])


def enerji_enflasyon(D):
    y = dict(seri(D, "fiyatlar", "enflasyon-yillik"))
    kat = []
    for gid in ("akaryakit", "elektrik-gaz"):
        for s in D["enerji"][gid]["veri"]["seriler"]:
            n = dict(s["noktalar"])
            p = s["noktalar"][-1][0]
            if yil_once(p) in n:
                kat.append([s["ad"], (n[p] / n[yil_once(p)] - 1) * 100])
    if not kat:
        return None
    p = D["enerji"]["akaryakit"]["veri"]["seriler"][0]["noktalar"][-1][0]
    kat.append(["Genel enflasyon", y[p]])
    kat.sort(key=lambda x: -x[1])
    ust = [a for a, v in kat if v > y[p] and a != "Genel enflasyon"]
    return dict(
        id="enerji-enflasyon", konu="enerji", baslik="Enerji fiyatları enflasyonun neresinde?",
        bulgu=f"{dn(p)} itibarıyla son bir yılda genel fiyatlar {oran(y[p])} arttı. " + (f"<b>{', '.join(ust)}</b> bundan daha hızlı pahalandı." if ust else "Enerji kalemlerinin hiçbiri genel enflasyondan hızlı artmadı."),
        ongoru=("Enerji, ulaşımdan gıdaya hemen her ürünün maliyetine girdiği için enerji fiyatlarının genel enflasyonun üstünde artması <b>önümüzdeki aylarda fiyat baskısını canlı tutabilir</b>." if ust
                else "Enerji fiyatları genel enflasyonun altında kaldığı için <b>maliyet tarafından gelen baskı sınırlı</b>."),
        yontem="TÜFE için derlenen ortalama madde fiyatlarının (TL) bir yıl önceki aya göre değişimi, aynı aydaki yıllık TÜFE ile karşılaştırıldı.",
        grafik=dict(tur="cubuk", birim="%", vurgu_kat="Genel enflasyon", veri=dict(donem=p, kategoriler=kat)),
        kaynaklar=[kaynak(D, "enerji", "akaryakit"), kaynak(D, "enerji", "elektrik-gaz"), kaynak(D, "fiyatlar", "enflasyon-yillik")])


def trafik(D):
    arac = {}
    for s in D["ulastirma"]["arac-sayisi"]["veri"]["seriler"]:
        for p, v in s["noktalar"]:
            arac[p] = arac.get(p, 0) + v
    olu = {}
    seriler = D["ulastirma"]["trafik-olu"]["veri"]["seriler"]
    for s in seriler:
        for p, v in s["noktalar"]:
            olu.setdefault(p, []).append(v)
    olu = {p: sum(v) for p, v in olu.items() if len(v) == len(seriler)}
    yillar = sorted(set(arac) & set(olu))
    if len(yillar) < 5:
        return None
    oran_ = [(p, olu[p] / arac[p] * 1e5) for p in yillar]
    a, b = yillar[0], yillar[-1]
    e, s = egilim(oran_, min(8, len(oran_)))
    hedef = int(b) + 5
    tahmin = max(0, e * hedef + s)
    return dict(
        id="trafik", konu="ulastirma", baslik="Yollar daha mı güvenli hale geliyor?",
        bulgu=f"{a} ile {b} arasında trafikteki araç sayısı %{tr((arac[b] / arac[a] - 1) * 100, 0)} arttı, trafik kazalarında ölenlerin sayısı ise %{tr(abs(olu[b] / olu[a] - 1) * 100, 0)} {'azaldı' if olu[b] < olu[a] else 'arttı'}. 100 bin araç başına ölüm <b>{tr(oran_[0][1])}</b> iken <b>{tr(oran_[-1][1])}</b> oldu.",
        ongoru=f"Son yılların eğilimi sürerse {hedef} yılında 100 bin araç başına yaklaşık <b>{tr(tahmin)}</b> ölüm görülür.",
        yontem="Ölüm sayısı (kaza yerinde ve 30 gün içinde) seçili araç türlerinin (otomobil, motosiklet, kamyonet, traktör, kamyon) toplamına bölündü. Öngörü, son 8 yıla çekilen doğrusal eğilimdir.",
        grafik=cizgi([("100 bin araç başına ölüm", oran_, {}), ("Eğilim (öngörü)", [(b, oran_[-1][1]), (str(hedef), tahmin)], {"kesik": True})], "", sifirdan=True),
        kaynaklar=[kaynak(D, "ulastirma", "arac-sayisi"), kaynak(D, "ulastirma", "trafik-olu")])


def yaslanma(D):
    y = seri(D, "nufus", "yaslanma", "65 yaş ve üstü")
    y = [(p, v) for p, v in y if len(p) == 4]
    e, s = egilim(y, 12)
    son_p, son_v = y[-1]
    hedefler = []
    for h in (15, 20):
        yil = (h - s) / e if e > 0 else None
        if yil and yil > int(son_p):
            hedefler.append((h, int(yil + 0.999)))
    ileri = [(son_p, son_v)] + [(str(yil), h) for h, yil in hedefler]
    return dict(
        id="yaslanma", konu="nufus", baslik="Türkiye ne zaman yaşlı bir ülke olacak?",
        bulgu=f"65 yaş ve üstündekilerin nüfustaki payı {son_p} yılında <b>{oran(son_v)}</b>. Son on yılda bu pay her yıl ortalama {tr(e, 2)} puan arttı.",
        ongoru="Bu hız sürerse pay " + ", ".join(f"<b>{yil}</b> yılında %{h}" for h, yil in hedefler) + " düzeyini geçer. Birleşmiş Milletler tanımına göre bu payın %14'ü aştığı ülkeler yaşlı kabul edilir.",
        yontem="65 yaş ve üstü payına son 12 gözleme çekilen doğrusal eğilim. Doğurganlık hızla düştüğü için gerçek yaşlanma bu basit hesaptan daha hızlı olabilir.",
        grafik=cizgi([("65 yaş ve üstü payı", [x for x in y if x[0] >= "1990"], {}), ("Eğilim (öngörü)", ileri, {"kesik": True})], "%", esik=14, esik_adi="Yaşlı ülke eşiği %14"),
        kaynaklar=[kaynak(D, "nufus", "yaslanma")])


def dogum(D):
    d = seri(D, "nufus", "dogum-sayisi")
    t = seri(D, "nufus", "dogurganlik")
    e, s = egilim(d, 8)
    son_p, son_v = d[-1]
    hedef = int(son_p) + 5
    tahmin = e * hedef + s
    return dict(
        id="dogum", konu="nufus", baslik="Doğumlar nereye kadar düşecek?",
        bulgu=f"{son_p} yılında <b>{buyuk(son_v)}</b> bebek doğdu; en yüksek yıl olan {max(d, key=lambda x: x[1])[0]}'e göre %{tr((1 - son_v / max(v for _, v in d)) * 100, 0)} daha az. Kadın başına çocuk sayısı <b>{tr(t[-1][1], 2)}</b> ile nüfusu yenileyecek düzeyin (2,1) çok altında.",
        ongoru=f"Son sekiz yılın eğilimi sürerse {hedef} yılında yaklaşık <b>{buyuk(max(tahmin, 0))}</b> doğum olur. Doğumlar ölümlerin altına indiğinde nüfus artışı yalnızca göçe bağlı kalır.",
        yontem="Yıllık canlı doğum sayısına son 8 yıla çekilen doğrusal eğilim. Göç ve politika değişiklikleri sonucu değiştirebilir.",
        grafik=cizgi([("Canlı doğum", d, {}), ("Eğilim (öngörü)", [(son_p, son_v), (str(hedef), tahmin)], {"kesik": True})], "", sifirdan=False),
        kaynaklar=[kaynak(D, "nufus", "dogum-sayisi"), kaynak(D, "nufus", "dogurganlik")])


def universite(D):
    k = seri(D, "egitim", "universite", "Kadın")
    e_ = dict(seri(D, "egitim", "universite", "Erkek"))
    gecis = next((p for p, v in k if p in e_ and v > e_[p]), None)
    p, kv = k[-1]
    return dict(
        id="universite", konu="egitim", baslik="Üniversitede kadınlar öne geçti mi?",
        bulgu=f"25-34 yaşındaki kadınların <b>{oran(kv)}</b> kadarı üniversite mezunu; erkeklerde bu oran {oran(e_[p])} ({p})." + (f" Kadınlar erkekleri ilk kez <b>{gecis}</b> yılında geçti." if gecis else ""),
        ongoru=f"Aradaki fark {tr(kv - e_[p])} puan. Bu genç kuşak işgücüne girdikçe kadınların işgücüne katılımının ve kazancının artması beklenir; bugün kadınların işgücüne katılımı hâlâ erkeklerin yarısı kadar.",
        yontem="Yükseköğretim mezun oranı (25-34 yaş), cinsiyete göre.",
        grafik=cizgi([("Kadın", k, {}), ("Erkek", sorted(e_.items()), {})], "%"),
        kaynaklar=[kaynak(D, "egitim", "universite"), kaynak(D, "isgucu", "katilim")])


def dis_ticaret(D):
    h = seri(D, "dis-ticaret", "hadler")
    i = seri(D, "dis-ticaret", "ihracat-miktar")
    p = h[-1][0]
    hy, iy = yuvarla(h, 12, False), yuvarla(i, 12, False)
    return dict(
        id="dis-ticaret", konu="dis-ticaret", baslik="Daha çok satıyoruz ama daha mı ucuza?",
        bulgu=f"İhracat miktar endeksi {dn(i[-1][0])} ayında <b>{tr(i[-1][1])}</b>: 2021'e göre yaklaşık %{tr(i[-1][1] - 100, 0)} daha fazla mal satıldı. Aynı ayda dış ticaret hadleri <b>{tr(h[-1][1])}</b>.",
        ongoru=("Hadler 100'ün altında: sattığımız mallar aldıklarımıza göre ucuz kalıyor. Miktar artsa da bu durum sürdükçe <b>ihracat gelirinin ithalat faturasını karşılaması zorlaşır</b>." if h[-1][1] < 100
                else "Hadler 100'ün üstünde: sattığımız mallar aldıklarımıza göre değerlendi. Bu durum dış ticaret dengesini destekler."),
        yontem="İki endeks de 2021 = 100 tabanlıdır ve aynı eksende gösterilebilir. Aylık dalgalanmayı gidermek için 12 aylık ortalamalar çizildi.",
        grafik=cizgi([("İhracat miktarı (12 ay ort.)", iy, {}), ("Dış ticaret hadleri (12 ay ort.)", hy, {})], "", esik=100, esik_adi="2021 = 100", sifirdan=False),
        kaynaklar=[kaynak(D, "dis-ticaret", "hadler"), kaynak(D, "dis-ticaret", "ihracat-miktar")])


def isgucu(D):
    a = D["isgucu"]["atil-isgucu"]["veri"]["seriler"]
    at = next(s for s in a if s["ad"] == "Atıl işgücü oranı")["noktalar"]
    iss = next(s for s in a if s["ad"] == "İşsizlik oranı")["noktalar"]
    p, av = at[-1]
    iv = dict(iss)[p]
    return dict(
        id="isgucu", konu="isgucu", baslik="Resmî işsizlik gerçek tabloyu ne kadar gösteriyor?",
        bulgu=f"Resmî işsizlik oranı <b>{oran(iv)}</b>. Çalışmak isteyip iş aramayanlar ve daha fazla çalışmak isteyenler eklendiğinde oran <b>{oran(av)}</b> oluyor ({dn(p)}).",
        ongoru=f"Geniş tanımla işgücünün yaklaşık {round(av / 100 * 10)}/10'u tam kullanılmıyor. Bu fark kapanmadıkça işsizlik oranındaki düşüşler ücretlere ve hane gelirine sınırlı yansır.",
        yontem="TÜİK'in işgücü tamamlayıcı göstergeleri (mevsim etkisinden arındırılmış).",
        grafik=cizgi([(s["ad"], s["noktalar"], {}) for s in a], "%"),
        kaynaklar=[kaynak(D, "isgucu", "atil-isgucu")])


ANALIZLER = [enflasyon_yonu, uretici_tuketici, konut_guven, reel_getiri, enerji_enflasyon, isgucu, dis_ticaret, yaslanma, dogum, trafik, universite]


def uret():
    D = yukle()
    out = []
    for f in ANALIZLER:
        try:
            a = f(D)
            if a:
                tek = {}
                for x in a["kaynaklar"]:
                    tek.setdefault(x["akis"], x)
                a["kaynaklar"] = list(tek.values())
                out.append(a)
        except (KeyError, StopIteration, IndexError, ValueError, ZeroDivisionError, statistics.StatisticsError) as e:
            print("ANALIZ ATLANDI", f.__name__, repr(e))
    (VERI / "analizler.json").write_text(json.dumps(dict(analizler=out), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("analiz:", len(out))
    return out


if __name__ == "__main__":
    for a in uret():
        print("\n#", a["baslik"], "\n", a["bulgu"], "\n →", a["ongoru"])
