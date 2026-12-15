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

# Her gösterge: akış (dataflow), SDMX anahtarı (boyut sırasıyla, '.' ayraçlı), başlangıç dönemi.
# ponytail: anahtarlar elle seçildi (kesif çıktısından); TÜİK akışı değiştirirse burası güncellenir.
SERIES = [
    dict(slug="enflasyon", ad="Tüketici fiyatları, yıllık değişim", birim="%",
         akis="DF_TUFE_SDMX_TT01", anahtar="TR.M.1..", baslangic="2018-01"),
]


def http(url, data=None, headers=None, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers=headers or {})
            with urllib.request.urlopen(req, timeout=240) as r:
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
    for i in range(4):
        b = http(TOKEN_URL, body, {"Content-Type": "application/x-www-form-urlencoded"})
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
    for deneme in range(2):
        with _KILIT:
            if "t" not in _TOK or (deneme and _TOK["t"] == kullanilan):
                _TOK["t"] = token()
            kullanilan = _TOK["t"]
        try:
            return http(url, headers={"Authorization": "Bearer " + kullanilan, "Accept": accept, "Accept-Language": "tr"})
        except SystemExit as e:
            if deneme or "HTTP 401" not in str(e):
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


def guncelle(tok):
    names = {x["id"]: x["ad_tr"] for x in katalog(tok)}
    OUT.mkdir(exist_ok=True)
    meta, seriler = [], {}
    for s in SERIES:
        r = rows(tok, s["akis"], s["anahtar"], startPeriod=s["baslangic"])
        pts = sorted((x["TIME_PERIOD"], float(x["OBS_VALUE"])) for x in r if x.get("OBS_VALUE") not in (None, "", "NaN"))
        if not pts:
            raise SystemExit(f"Boş seri: {s['slug']}")
        if len({p[0] for p in pts}) != len(pts):
            raise SystemExit(f"{s['slug']}: anahtar birden çok seri döndürdü, daralt.")
        with open(OUT / f"{s['slug']}.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f); w.writerow(["donem", "deger"]); w.writerows(pts)
        seriler[s["slug"]] = [list(p) for p in pts]
        meta.append(dict(s, kaynak=names.get(s["akis"], s["akis"]), son=pts[-1][0], n=len(pts)))

    eski = OUT / "veri.json"
    if eski.exists():
        e = json.loads(eski.read_text(encoding="utf-8"))
        if e["seriler"] == seriler and e["gostergeler"] == meta:
            print("değişiklik yok"); return
    simdi = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    (OUT / "veri.json").write_text(json.dumps(dict(guncellendi=simdi, gostergeler=meta, seriler=seriler),
                                              ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    try:
        from openpyxl import Workbook
    except ImportError:
        print("openpyxl yok, XLSX atlandı"); return
    wb = Workbook(); ks = wb.active; ks.title = "Kaynaklar"
    ks.append(["Gösterge", "Birim", "TÜİK veri akışı", "Akış adı", "SDMX anahtarı", "Son dönem", "Çekildi (UTC)"])
    for m in meta:
        ks.append([m["ad"], m["birim"], m["akis"], m["kaynak"], m["anahtar"], m["son"], simdi])
        ws = wb.create_sheet(m["slug"][:31]); ws.append(["donem", "deger"])
        tek = Workbook(); t = tek.active; t.title = m["slug"][:31]; t.append(["donem", "deger"])
        for p in seriler[m["slug"]]:
            ws.append(p); t.append(p)
        k = tek.create_sheet("Kaynak")
        k.append(["Kaynak", f"TÜİK, {m['kaynak']} ({m['akis']})"]); k.append(["SDMX anahtarı", m["anahtar"]]); k.append(["Çekildi (UTC)", simdi])
        tek.save(OUT / f"{m['slug']}.xlsx")
    wb.save(OUT / "tuik-gostergeler.xlsx")
    print("güncellendi:", ", ".join(f"{m['slug']} {m['son']}" for m in meta))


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


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["sonda"]:
        sonda(open(a[1], encoding="utf-8").read().splitlines())
    else:
        t = token()
        kesif(t) if a == ["kesif"] else guncelle(t)
