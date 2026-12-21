"""TÜİK SDMX servisinden göstergeleri çeker; CSV, XLSX ve sayfanın okuduğu veri.json'u yazar.

Kullanım:
  TUIK_SDMX_API_KEY=... python tuik.py           # göstergeleri güncelle
  TUIK_SDMX_API_KEY=... python tuik.py kesif     # katalog + seçili akışların örnek satırları (veri/_kesif/)

Yalnızca stdlib + openpyxl. Servis: https://nsiws.tuik.gov.tr/rest/ (anahtar: veriportali.tuik.gov.tr).
"""
import csv, io, json, os, sys, time, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

BASE = "https://nsiws.tuik.gov.tr/rest/"
TOKEN_URL = "https://giris.tuik.gov.tr/realms/web/protocol/openid-connect/token"
OUT = Path(__file__).parent / "veri"

def http(url, data=None, headers=None, tries=int(os.environ.get("TUIK_DENEME", 3))):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers=headers or {})
            with urllib.request.urlopen(req, timeout=int(os.environ.get("TUIK_ZAMAN", 240))) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403, 404) or i == tries - 1:
                raise SystemExit(f"HTTP {e.code}: {url}")  # gövdeyi yazdırma: token sızabilir
        except Exception as e:
            if i == tries - 1:
                raise SystemExit(f"{type(e).__name__}: {url}")
        time.sleep(5 * (i + 1))


import threading
_KILIT = threading.Lock()


def token():
    key = os.environ.get("TUIK_SDMX_API_KEY", "").strip()
    if not key:
        raise SystemExit("TUIK_SDMX_API_KEY yok.")
    body = urllib.parse.urlencode(dict(grant_type="password", client_id="nsi-ws-consumer", api_key=key)).encode()
    for i in range(6):
        try:
            b = http(TOKEN_URL, body, {"Content-Type": "application/x-www-form-urlencoded"}, tries=3)
        except SystemExit as e:  # giriş sunucusu geçici olarak yanıt vermiyor: bekle, yeniden dene (~10 dk)
            print(f"token denemesi {i + 1}/6 başarısız: {e}", flush=True)
            if i == 5:
                raise
            time.sleep(60 * (i + 1))
            continue
        try:
            return json.loads(b)["access_token"]
        except (ValueError, KeyError, TypeError):
            time.sleep(10 * (i + 1))  # boş/HTML yanıt: servis yoğun
    raise SystemExit("Token alınamadı.")


_TOK = {}


def get(_tok, path, accept, **q):
    """Yetkili istek. Token paylaşılır; 401 gelirse (süresi dolmuşsa) bir kez yenilenir."""
    url = BASE + path + ("?" + urllib.parse.urlencode(q) if q else "")
    kullanilan = None
    for deneme in range(3):
        with _KILIT:
            if "t" not in _TOK or (deneme and _TOK["t"] == kullanilan):
                _TOK["t"] = token()
            kullanilan = _TOK["t"]
        try:
            return http(url, headers={"Authorization": "Bearer " + kullanilan, "Accept": accept, "Accept-Language": "tr"})
        except SystemExit as e:
            if deneme == 2 or "HTTP 401" not in str(e):
                raise


CSV_ACCEPT = "application/vnd.sdmx.data+csv;version=2.0;labels=both"


def rows(tok, akis, anahtar, **q):
    text = get(tok, f"data/{akis}/{anahtar}", CSV_ACCEPT, **q).decode("utf-8-sig")
    # labels=both başlıkları da "KOD: Etiket" yapar; anahtarları koda indir
    return [{code(k): v for k, v in r.items()} for r in csv.DictReader(io.StringIO(text))]


def katalog(tok):
    root = ET.fromstring(get(tok, "dataflow/TR/all/latest", "application/xml"))
    out = []
    for df in root.iter():
        if df.tag.endswith("}Dataflow"):
            names = {n.get("{http://www.w3.org/XML/1998/namespace}lang"): n.text for n in df if n.tag.endswith("}Name")}
            out.append(dict(id=df.get("id"), ad_tr=names.get("tr", ""), ad_en=names.get("en", "")))
    return out


def kesif(tok):
    """Tüm katalog, kategori şeması ve her akışın son gözlemi (yapıyı görmek için)."""
    d = OUT / "_kesif"
    d.mkdir(parents=True, exist_ok=True)
    flows = katalog(tok)
    with open(d / "katalog.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, ["id", "ad_tr", "ad_en"]); w.writeheader(); w.writerows(flows)
    for yol, ad in [("categoryscheme/all/all/latest?references=categorisation", "kategoriler.xml")]:
        try:
            (d / ad).write_bytes(get(tok, yol.split("?")[0], "application/xml", **dict([yol.split("?")[1].split("=")])))
        except SystemExit as e:
            print("kategori alınamadı", e)
    def bir(x):
        try:
            r = rows(tok, x["id"], "all", lastNObservations=1)
        except SystemExit as e:
            return dict(id=x["id"], seri=0, son="", hata=str(e))
        if r:
            with open(d / f"{x['id']}.csv", "w", newline="", encoding="utf-8") as f:
                w = csv.DictWriter(f, list(r[0])); w.writeheader(); w.writerows(r[:1500])
        return dict(id=x["id"], seri=len(r), son=max((y.get("TIME_PERIOD", "") for y in r), default=""), hata="")
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(8) as ex:
        ozet = list(ex.map(bir, flows))
    with open(d / "ozet.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, ["id", "seri", "son", "hata"]); w.writeheader(); w.writerows(ozet)
    print(f"{len(flows)} akış -> {d}")


def code(v):  # labels=both: "TR: Türkiye" -> "TR"
    return (v or "").split(":", 1)[0].strip()


def etiket(v):  # "TR: Türkiye" -> "Türkiye"
    v = v or ""
    return v.split(":", 1)[1].strip() if ":" in v else v.strip()


def suz(r, g):
    """Bir grafiğin filtresine uyan satırlar. Revizyon boyutu varsa en son yayım dönemi kalır."""
    f = g.get("filtre", {})
    out = [x for x in r if all(code(x.get(k)) in (v if isinstance(v, (list, tuple, set)) else [v]) for k, v in f.items())
           and x.get("OBS_VALUE") not in (None, "", "NaN")]
    if out and "YAYIM_DONEMI" in out[0]:
        son = max(code(x["YAYIM_DONEMI"]) for x in out)
        out = [x for x in out if code(x["YAYIM_DONEMI"]) == son]
    return out


def tekil(out, anahtar, g):
    """(seri, dönem) başına tek değer olmalı; değilse filtrede eksik boyut var."""
    d = {}
    for x in out:
        k = anahtar(x)
        if k in d and d[k][0] != float(x["OBS_VALUE"]):
            fark = [c for c in x if c not in ("OBS_VALUE",) and x[c] != d[k][1].get(c)]
            raise ValueError(f"{g['id']}: aynı nokta birden çok kez geldi; ayrılan boyutlar: {fark[:6]}")
        d[k] = (float(x["OBS_VALUE"]), x)
    return {k: v[0] for k, v in d.items()}


def cikar(r, g):
    """Ham SDMX satırlarından grafiğin verisini çıkarır."""
    out = suz(r, g)
    if not out:
        raise ValueError(f"{g['id']}: filtre boş sonuç verdi")
    ayir, tur = g.get("ayir"), g["tur"]
    haric = set(g.get("haric", []))
    ad = lambda x: g.get("adlar", {}).get(code(x[ayir]), etiket(x[ayir])) if ayir else g.get("seri_adi", "")
    if ayir:
        out = [x for x in out if code(x[ayir]) not in haric and not (g.get("sadece_ust") and "_" in code(x[ayir]).strip("_"))]
    if tur == "cizgi":
        d = tekil(out, lambda x: (ad(x), x["TIME_PERIOD"]), g)
        seriler = {}
        for (s, p), v in d.items():
            seriler.setdefault(s, []).append([p, v])
        sira = g.get("sira") or sorted(seriler, key=lambda s: -seriler[s][-1][1] if seriler[s] else 0)
        return dict(seriler=[dict(ad=s, noktalar=sorted(seriler[s])) for s in sira if s in seriler])
    # kesit grafikleri: tek dönem (en son ya da g["donem"])
    donem = g.get("donem") or max(x["TIME_PERIOD"] for x in out)
    out = [x for x in out if x["TIME_PERIOD"] == donem]
    if tur in ("cubuk", "harita"):
        d = tekil(out, lambda x: ad(x) if tur == "cubuk" else code(x[ayir]), g)
        adlar = {code(x[ayir]): etiket(x[ayir]) for x in out}
        sirali = sorted(d.items(), key=lambda kv: -kv[1])
        if tur == "cubuk":
            return dict(donem=donem, kategoriler=[[k, v] for k, v in sirali[: g.get("ilk", 40)]])
        return dict(donem=donem, iller=[[k, adlar[k], v] for k, v in sirali])
    if tur == "piramit":
        yas, cins = g["yas"], g["cinsiyet"]
        d = tekil(out, lambda x: (etiket(x[yas]), code(x[cins])), g)
        sira = sorted({k[0] for k in d}, key=lambda s: int("".join(c for c in s.split("-")[0] if c.isdigit()) or 0))
        return dict(donem=donem, yaslar=sira, erkek=[d.get((y, "1"), 0) for y in sira], kadin=[d.get((y, "2"), 0) for y in sira])
    raise ValueError(f"bilinmeyen tür {tur}")


def tablo(g):
    """Grafikte görünen verinin düz tablo hali (CSV/Excel için)."""
    v = g["veri"]
    if g["tur"] == "cizgi":
        return ["seri", "donem", "deger"], [[s["ad"], p, x] for s in v["seriler"] for p, x in s["noktalar"]]
    if g["tur"] == "cubuk":
        return ["kategori", "donem", "deger"], [[k, v["donem"], x] for k, x in v["kategoriler"]]
    if g["tur"] == "harita":
        return ["il_kodu", "il", "donem", "deger"], [[k, a, v["donem"], x] for k, a, x in v["iller"]]
    if g["tur"] == "piramit":
        return ["yas_grubu", "donem", "erkek", "kadin"], [[y, v["donem"], e, k] for y, e, k in zip(v["yaslar"], v["erkek"], v["kadin"])]


def guncelle(_tok):
    from concurrent.futures import ThreadPoolExecutor
    import konular
    import ceviri
    yerel = os.environ.get("TUIK_YEREL")  # geliştirme: sonda dosyalarından çevrimdışı dene
    if yerel:
        names = {x["id"]: x["ad_tr"] for x in csv.DictReader(open(OUT / "_kesif" / "katalog.csv", encoding="utf-8"))}
    else:
        names = {x["id"]: x["ad_tr"] for x in katalog(None)}
    # ponytail: konu → veri seti eşlemesi TÜİK kategori şemasından bir kez çıkarıldı (setler.json); şema değişirse kesif ile yenile
    setler = json.loads((Path(__file__).parent / "setler.json").read_text(encoding="utf-8"))
    for k in konular.KONULAR:
        k["setler"] = [f for c in k["kategoriler"] for f in setler.get(c, [])]
    # her akış bir kez, gereken en erken dönemden
    bas = {}
    for k in konular.KONULAR:
        for g in k["grafikler"]:
            for a, b in [(g["akis"], g.get("baslangic", ""))] + ([(g["devam"]["akis"], g["devam"].get("baslangic", ""))] if g.get("devam") else []):
                bas[a] = min(bas[a], b) if a in bas else b
    def cek(a):
        if yerel:
            fs = sorted(Path(yerel).glob(f"data_{a}_all*.csv"))
            if not fs:
                return a, None
            return a, [{code(k): v for k, v in r.items()} for r in csv.DictReader(open(fs[0], encoding="utf-8-sig"))]
        try:
            return a, rows(None, a, "all", **({"startPeriod": bas[a]} if bas[a] else {}))
        except (SystemExit, Exception) as e:
            print("ALINAMADI", a, e); return a, None
    with ThreadPoolExecutor(4) as ex:
        ham = dict(ex.map(cek, bas))
    # ponytail: servis yoğunken rastgele akışlar zaman aşımına düşüyor; alınamayanları bir kez sırayla tekrar dene
    if not yerel:
        for a in [a for a, v in ham.items() if v is None]:
            ham[a] = cek(a)[1]

    simdi = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    OUT.mkdir(exist_ok=True)
    try:
        from openpyxl import Workbook
    except ImportError:
        Workbook = None
    tum = Workbook() if Workbook else None
    if tum:
        tum.active.title = "Kaynaklar"; tum.active.append(["Konu", "Grafik", "TÜİK veri seti", "Kimlik", "Son dönem", "Dosya"])
    ozet = dict(guncellendi=simdi, konular=[])
    for k in konular.KONULAR:
        yol = OUT / f"{k['id']}.json"
        eski = {g["id"]: g for g in json.loads(yol.read_text(encoding="utf-8"))["grafikler"]} if yol.exists() else {}
        grafikler = []
        for g in k["grafikler"]:
            g = {x: y for x, y in g.items() if not callable(y)} | {"ozet_f": g.get("ozet")}
            try:
                if ham.get(g["akis"]) is None:
                    raise ValueError("akış alınamadı")
                g["veri"] = cikar(ham[g["akis"]], g)
                if g.get("devam"):  # eski baz yıllı seri biter, yenisi devam eder (ör. TÜFE 2003=100 → 2025=100)
                    d = g["devam"]
                    if ham.get(d["akis"]) is None:
                        raise ValueError("devam akışı alınamadı")
                    yeni = cikar(ham[d["akis"]], g | d)
                    for s_, y_ in zip(g["veri"]["seriler"], yeni["seriler"]):
                        son_ = s_["noktalar"][-1][0]
                        s_["noktalar"] += [n for n in y_["noktalar"] if n[0] > son_]
                g["kaynak"] = names.get(g["akis"], g["akis"])
                g["ozet"] = g["ozet_f"](g["veri"]) if g["ozet_f"] else ""
            except Exception as e:
                print("HATA", k["id"], g["id"], e)
                if g["id"] not in eski:
                    continue
                # eski veriyi koru, tanımdaki yeni ayarları (başlık, gösterge adı vb.) uygula
                g = eski[g["id"]] | {x: y for x, y in g.items() if x not in ("veri", "ozet", "kaynak")} | {"ozet_f": None}
            g.pop("ozet_f", None)
            for x in ("filtre", "haric", "adlar", "sira", "devam"):
                g.pop(x, None)
            grafikler.append(g)
            # indirme dosyaları
            d = OUT / k["id"]; d.mkdir(exist_ok=True)
            bas_, satir = tablo(g)
            with open(d / f"{g['id']}.csv", "w", newline="", encoding="utf-8") as f:
                w = csv.writer(f); w.writerow(bas_); w.writerows(satir)
            if Workbook:
                wb = Workbook(); ws = wb.active; ws.title = "veri"; ws.append(bas_)
                for x in satir: ws.append(x)
                kk = wb.create_sheet("kaynak")
                for x in (["Grafik", g["baslik"]], ["Kaynak", f"TÜİK, {g['kaynak']} ({g['akis']})"], ["Çekildi (UTC)", simdi], ["Sayfa", f"https://setosfk.github.io/analyses/tuik-gostergeler/{k['id']}/"]):
                    kk.append(x)
                wb.save(d / f"{g['id']}.xlsx")
                sh = tum.create_sheet(f"{k['id'][:12]}-{g['id'][:17]}"); sh.append(bas_)
                for x in satir: sh.append(x)
                tum["Kaynaklar"].append([k["ad"], g["baslik"], g["kaynak"], g["akis"], son_donem(g), sh.title])
        kisa = [g["ozet"] for g in grafikler if g.get("ozet")][: k.get("ozet_sayisi", 4)]
        sayfa = dict(id=k["id"], ad=k["ad"], renk=k["renk"], giris=k["giris"], kisaca=kisa, grafikler=grafikler,
                     tum_setler=[dict(id=f, ad=names.get(f, f)) for f in k.get("setler", [])], guncellendi=simdi)
        ceviri.uygula(sayfa)
        onceki = json.loads(yol.read_text(encoding="utf-8")) if yol.exists() else None
        if onceki and {**onceki, "guncellendi": ""} == {**sayfa, "guncellendi": ""}:
            sayfa["guncellendi"] = onceki["guncellendi"]
        yol.write_text(json.dumps(sayfa, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        bas_g = next((g for g in grafikler if g["id"] == k.get("vitrin")), grafikler[0] if grafikler else None)
        ozet["konular"].append(dict(id=k["id"], ad=k["ad"], ad_en=sayfa.get("ad_en"), giris_en=sayfa.get("giris_en"), renk=k["renk"], giris=k["giris"], kisaca=kisa[:1],
                                    grafik_sayisi=len(grafikler), set_sayisi=len(k.get("setler", [])),
                                    guncellendi=sayfa["guncellendi"], vitrin=bas_g and {x: y for x, y in bas_g.items() if x not in ("ozet_f",)}))
        sayfa_yaz(k)
    (OUT / "ozet.json").write_text(json.dumps(ozet, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    if tum:
        tum.save(OUT / "tuik-tum-veriler.xlsx")
    import analizler
    analizler.uret()
    import otomatik
    otomatik.uret()
    print("tamam:", sum(len(json.loads((OUT / f"{k['id']}.json").read_text())["grafikler"]) for k in konular.KONULAR), "grafik")


def son_donem(g):
    v = g["veri"]
    return max(s["noktalar"][-1][0] for s in v["seriler"]) if g["tur"] == "cizgi" else v["donem"]


def sayfa_yaz(k):
    """Konu sayfasını şablondan üretir (og etiketleri konuya özgü)."""
    sablon = (Path(__file__).parent / "konu.sablon.html").read_text(encoding="utf-8")
    esc = lambda s: s.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")
    html = (sablon.replace("{{ID}}", k["id"]).replace("{{AD}}", esc(k["ad"])).replace("{{GIRIS}}", esc(k["giris"]))
            .replace("{{RENK}}", k["renk"]))
    d = Path(__file__).parent / k["id"]; d.mkdir(exist_ok=True)
    (d / "index.html").write_text(html, encoding="utf-8")

def sayfalar():
    import konular
    """Tüm konu sayfalarını ve analiz sayfasını yazar; css/js bağlantılarına sürüm ekler (tarayıcı eski dosyayı tutmasın)."""
    import hashlib, re
    kok = Path(__file__).parent
    for k in konular.KONULAR:
        sayfa_yaz(k)
    sayfa_yaz(dict(id="analizler", ad="Bulgular ve eğilimler", renk="var(--accent)",
                   giris="TÜİK verilerinden çıkan bulgular: hangi göstergeler düzenli olarak artıyor ya da azalıyor, gruplar arasındaki farklar ve göstergeler arasındaki ilişkiler. Her bulgunun istatistiksel olarak anlamlı olup olmadığı yazılır. Öngörüler resmî tahmin değildir."))
    a = kok / "analizler" / "index.html"
    a.write_text(a.read_text(encoding="utf-8").replace('TK.konuSayfasi("analizler")', "TK.analizSayfasi()"), encoding="utf-8")
    sayfa_yaz(dict(id="olustur", ad="Karşılaştır, tara, pano oluştur", renk="var(--accent)",
                   giris="TÜİK göstergelerini yan yana koy, ilişkilerin istatistiksel olarak anlamlı olup olmadığını gör, kendi panonu oluştur ve düzenlenebilir rapor olarak indir."))
    o = kok / "olustur" / "index.html"
    o.write_text(o.read_text(encoding="utf-8").replace('TK.konuSayfasi("olustur")', "TK.olusturSayfasi()"), encoding="utf-8")
    surum = hashlib.md5((kok / "tuik.js").read_bytes() + (kok / "theme.css").read_bytes()).hexdigest()[:8]
    for h in [kok / "index.html"] + [kok / k["id"] / "index.html" for k in konular.KONULAR] + [a, o]:
        t = re.sub(r'(tuik\.js|theme\.css)(\?v=\w+)?"', lambda m: f'{m.group(1)}?v={surum}"', h.read_text(encoding="utf-8"))
        h.write_text(t, encoding="utf-8")


def sonda(yollar):
    """Geliştirme aracı: verilen REST yollarını çeker, süreyi yazar, veri/_kesif/sonda/ altına kaydeder."""
    d = OUT / "_kesif" / "sonda"
    d.mkdir(parents=True, exist_ok=True)
    def bir(y):
        y = y.strip()
        if not y:
            return
        t0 = time.time()
        acc = "application/xml" if not y.startswith("data/") else CSV_ACCEPT
        yol, _, q = y.partition("?")
        try:
            b = get(None, yol, acc, **dict(urllib.parse.parse_qsl(q)))
        except SystemExit as e:
            print(f"HATA {time.time()-t0:5.1f}s {y} {e}"); return
        ad = "".join(c if c.isalnum() or c in "-_." else "_" for c in y)[:150]
        (d / (ad + (".csv" if acc == CSV_ACCEPT else ".xml"))).write_bytes(b)
        print(f"ok   {time.time()-t0:5.1f}s {len(b):>9}B {y}")
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(6) as ex:
        list(ex.map(bir, yollar))


DIZIN_ATLA = {"STRUCTURE", "STRUCTURE_ID", "ACTION", "TIME_PERIOD", "OBS_VALUE", "CONF_STATUS", "TIME_FORMAT",
              "UNIT_MULT", "OBS_STATUS", "DECIMALS", "GIZLILIK", "ONDALIK", "BIRIM_CARPANI"}


def dizin_isle(i, ad, konu, metin):
    """lastNObservations=1 CSV'sinden veri seti dizini: boyutlar, her serinin son değeri."""
    r = list(csv.DictReader(io.StringIO(metin)))
    if not r:
        return None
    kol = [c for c in r[0] if c.split(":", 1)[0].strip() not in DIZIN_ATLA and ":" in c]
    lab = lambda v: (v or "").split(": ", 1)[-1].strip()
    seriler = []
    for x in r:
        try:
            v = float(x.get("OBS_VALUE", ""))
        except ValueError:
            continue
        seriler.append([[lab(x[c]) for c in kol], round(v, 4), next((x[c] for c in x if c.split(":", 1)[0] == "TIME_PERIOD"), "")])
    # yalnızca değişen boyutlar anlamlı; sabit olanlar başlığa gider
    deg = [j for j in range(len(kol)) if len({s[0][j] for s in seriler}) > 1]
    sabit = {kol[j].split(":", 1)[-1].strip(): seriler[0][0][j] for j in range(len(kol)) if j not in deg and seriler and seriler[0][0][j]}
    return dict(id=i, ad=ad, konu=konu, boyut=[kol[j].split(":", 1)[-1].strip() for j in deg], sabit=sabit,
                seriler=[[[s[0][j] for j in deg], s[1], s[2]] for s in seriler][:4000])


def dizin(tok):
    """Her veri setinin son gözlemlerini çeker: arama veri setlerinin içinde de arasın diye.
    Yavaş servis yüzünden süre sınırlı; biten dosyalar kalır, sonraki çalıştırma kalandan devam eder."""
    import time
    from concurrent.futures import ThreadPoolExecutor
    D = OUT / "dizin"; D.mkdir(exist_ok=True)
    setler = {}
    for k in __import__("konular").KONULAR:
        f = OUT / f"{k['id']}.json"
        if f.exists():
            for x in json.loads(f.read_text(encoding="utf-8")).get("tum_setler", []):
                setler.setdefault(x["id"], (x["ad"], k["id"]))
    bitis = time.time() + float(os.environ.get("TUIK_SURE", 7800))
    hf = D / "_hata.json"  # önceki çalıştırmada zaman aşımına uğrayanlar en sona
    eski = set(json.loads(hf.read_text())) if hf.exists() else set()
    hatali = []
    def bir(i):
        f = D / f"{i}.json"
        if f.exists() and time.time() - f.stat().st_mtime < 20 * 86400:
            return "var"
        if time.time() > bitis:
            return "süre"
        try:
            metin = get(tok, f"data/{i}/all", CSV_ACCEPT, lastNObservations=1).decode("utf-8-sig")
            d = dizin_isle(i, *setler[i], metin)
        except (SystemExit, Exception) as e:
            print("ALINAMADI", i, str(e)[:120], flush=True)
            hatali.append(i)
            return "hata"
        if d:
            f.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        return "tamam"
    with ThreadPoolExecutor(10) as ex:
        sonuc = list(ex.map(bir, sorted(setler, key=lambda i: (i in eski, i))))
    hf.write_text(json.dumps(sorted(hatali)))
    print({x: sonuc.count(x) for x in set(sonuc)}, flush=True)
    dizin_ozet()


def dizin_ozet():
    """Arama için tek dosya: her veri setinin adı, konusu ve içinde geçen etiketler."""
    D = OUT / "dizin"; out = []
    for f in sorted(D.glob("DF_*.json")):
        d = json.loads(f.read_text(encoding="utf-8"))
        et = sorted({e for s in d["seriler"] for e in s[0] if e} | set(d["sabit"].values()))
        out.append(dict(id=d["id"], ad=d["ad"], konu=d["konu"], n=len(d["seriler"]),
                        son=max((s[2] for s in d["seriler"]), default=""), et="|".join(et)[:20000]))
    (OUT / "dizin.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("dizin:", len(out))


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["sonda"]:
        sonda(open(a[1], encoding="utf-8").read().splitlines())
    elif a == ["sayfalar"]:
        sayfalar()
    elif a == ["analiz"]:
        import analizler
        analizler.uret()
    elif a == ["dizin"]:
        dizin(token())
    elif a == ["dizin-ozet"]:
        dizin_ozet()
    elif a == ["kesif"]:
        kesif(token())
    else:
        guncelle(None if os.environ.get("TUIK_YEREL") else token())
