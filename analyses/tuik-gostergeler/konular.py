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
