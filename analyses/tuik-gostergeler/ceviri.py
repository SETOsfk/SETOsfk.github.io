"""İngilizce mod için çeviriler. Konu ve grafik metinleri elle çevrildi; özet cümleleri veriden üretilir.
TÜİK'in kategori adları (il, meslek, harcama grubu) Türkçe kalır: TÜİK bunları İngilizce yayımlamıyor.
Kullanım: tuik.py her konu dosyasını yazmadan önce uygula(); `python3 ceviri.py` mevcut veri/*.json dosyalarını günceller.
"""
import json
from pathlib import Path

KONU = {
    "fiyatlar": ("Prices and inflation", "Groceries, rent, transport: how fast are prices rising, and where? TÜİK's consumer and producer price indices."),
    "isgucu": ("Jobs and earnings", "How many people work, how many are looking for a job, and who earns what? TÜİK's labour force and earnings statistics."),
    "nufus": ("Population and family", "How many of us are there, where do we live, how many children are born, and when do we marry? TÜİK's population and vital statistics."),
    "ekonomi": ("Economic pulse", "Confidence, house sales, production and investment returns: short-term indicators of how the economy is doing this month."),
    "milli-gelir": ("National income", "How much does Türkiye produce, and how is income spread across provinces? TÜİK's national and regional accounts."),
    "enerji": ("Energy", "Which energy sources do homes and factories use, and how are electricity and fuel prices changing?"),
    "dis-ticaret": ("Foreign trade", "What does Türkiye sell to the world and what does it buy? Volume and value of trade in goods and services."),
    "cevre": ("Environment", "How much waste do we produce, how much water do we draw, and how much do we pay in environmental taxes?"),
    "egitim": ("Education", "How many years do we spend in school, how many young people finish university, and how wide is the gap between provinces?"),
    "ulastirma": ("Transport", "How many vehicles are on the road, how many crashes happen, and how many people lose their lives?"),
    "tarim": ("Agriculture", "Tractors, milk and other farm statistics."),
    "turizm": ("Tourism and culture", "How much do tourists spend in Türkiye, and what do they spend it on?"),
    "analizler": ("Findings and trends", "What the indicators say when read together, which trends are statistically significant, and where they may go next."),
    "olustur": ("Compare and report", "Put any TÜİK indicators side by side, test whether the differences and relationships are significant, and download an editable report."),
}

# id: (başlık, alt başlık, kısa ad)
GRAFIK = {
    "enflasyon-yillik": ("How much have prices risen in a year?", "Consumer price index (CPI), change on the same month a year earlier.", "Annual inflation"),
    "enflasyon-aylik": ("How much did prices rise this month?", "CPI, change on the previous month. Since 2023.", "Monthly inflation"),
    "gruplar": ("Which spending groups got more expensive fastest?", "Annual price change by main spending group, latest month.", None),
    "katki": ("Where does inflation come from?", "Contribution of each spending group to annual inflation (percentage points). Accounts for both the price rise and the group's share of the budget.", "Largest contribution (pts)"),
    "sepet": ("Where does an average household spend its money?", "Weight of the main spending groups in the CPI basket (%). This year's basket.", None),
    "ufe": ("How much have prices risen for producers?", "Domestic producer price index (D-PPI), annual change.", "Producer inflation"),
    "insaat-maliyet": ("How much more expensive is building?", "Construction cost index, annual change. Materials and labour shown separately.", "Construction cost, annual"),
    "issizlik": ("How is unemployment doing?", "Unemployment rate (age 15+, seasonally adjusted), by sex.", "Unemployment rate"),
    "genc-issizlik": ("Can young people find work?", "Unemployment rate: age 15-24 and age 15+ (seasonally adjusted).", "Youth unemployment"),
    "katilim": ("How many women are in the labour force?", "Labour force participation rate (age 15+, seasonally adjusted).", "Women's participation"),
    "atil-isgucu": ("How high is unemployment really?", "The official unemployment rate and broader measures (seasonally adjusted).", "Labour underutilisation"),
    "meslek-kazanc": ("Which occupations earn the most?", "Average gross monthly earnings by occupation (TL). Top 15 occupations.", None),
    "kayit-disi": ("How many workers are unregistered?", "Share of workers not registered with social security (%).", "Informal employment"),
    "nufus": ("How has Türkiye's population changed?", "Total population. Censuses before 2007, the address-based population register since.", "Population"),
    "il-nufus": ("How many people live in each province?", "Population by province, latest year.", None),
    "yaslanma": ("Is Türkiye getting older?", "Share of broad age groups in the population (%).", "Share aged 65+"),
    "dogurganlik": ("How many children does a woman have on average?", "Total fertility rate. Dashed line: replacement level (2.1).", "Fertility rate"),
    "dogum-sayisi": ("How many babies are born each year?", "Number of live births.", "Births per year"),
    "il-dogurganlik": ("Where are more children born?", "Total fertility rate by province (children per woman), latest year.", None),
    "ilk-evlenme": ("At what age do we marry?", "Mean age at first marriage, Türkiye.", "Women's age at first marriage"),
    "evlenme-hizi": ("Where do more people marry?", "Crude marriage rate (marriages per 1,000 people), latest year.", None),
    "bosanma-hizi": ("Where do more people divorce?", "Crude divorce rate (divorces per 1,000 people), latest year.", None),
    "olum-nedeni": ("What do people die of most?", "Deaths by main cause group, latest year.", None),
    "ekonomik-guven": ("How confident is the economy?", "Economic confidence index. Dashed line at 100: the line between optimism and pessimism.", "Economic confidence"),
    "tuketici-guven": ("How do households see the future?", "Consumer confidence index (seasonally adjusted).", "Consumer confidence"),
    "konut-satis": ("How many homes are sold each month?", "Monthly house sales, new and second-hand.", "Monthly house sales"),
    "yabanciya-satis": ("How many homes are sold to foreigners?", "Monthly house sales to foreign buyers.", "House sales to foreigners"),
    "reel-getiri": ("Which investments beat inflation in the last 12 months?", "Real 12-month returns of financial assets (deflated by CPI). Below zero: money lost value.", None),
    "insaat-uretim": ("How busy is construction?", "Construction production index (seasonally and calendar adjusted, 2021=100).", "Construction output"),
    "kisi-basi-tr": ("How high is income per person?", "Gross domestic product per person, US dollars.", "Income per person"),
    "kisi-basi-il": ("Which provinces have the highest income per person?", "GDP per person by province (US dollars), latest year.", "Richest province"),
    "buyume-katki": ("Which provinces contributed most to growth?", "Provinces' contribution to Türkiye's GDP growth (percentage points), latest year. Top 15.", "Largest contribution to growth"),
    "sektor-pay": ("How big is each sector in the economy?", "Sectors' share of gross value added (%), Türkiye, latest year.", "Largest sector's share"),
    "hanehalki-kaynak": ("Which energy do homes use most?", "Household final energy consumption by source (terajoules), latest year.", "Natural gas share at home"),
    "hanehalki-alan": ("What do we use energy for at home?", "Household final energy consumption by end use (terajoules), latest year.", "Heating share at home"),
    "akaryakit": ("How have fuel prices changed?", "Average retail price (TL per litre). Prices collected for the CPI.", "Petrol, per litre"),
    "elektrik-gaz": ("What do electricity and natural gas cost?", "Average consumer price: electricity (TL/kWh) and natural gas (TL/m³).", "Electricity, per kWh"),
    "sanayi-enerji": ("Which industries use the most energy?", "Annual final energy consumption by industry (terajoules), latest year. Top 12.", None),
    "hadler": ("How valuable are our exports compared with our imports?", "Terms of trade index (export unit value / import unit value × 100).", "Terms of trade"),
    "ihracat-miktar": ("How much do we sell abroad?", "Export volume index (2021=100). The volume of goods sold, regardless of price.", "Export volume"),
    "ithalat-miktar": ("How much do we buy from abroad?", "Import volume index (2021=100).", "Import volume"),
    "hizmet-ihracati": ("Which services do we sell most to the world?", "Service exports by type (million dollars), latest year.", None),
    "hizmet-dengesi": ("How large is our surplus in services trade?", "Service exports and imports (million dollars).", "Service exports"),
    "atik": ("How much waste does each person produce?", "Municipal waste collected per person per day (kg).", "Daily waste per person"),
    "su": ("How much water is drawn per person?", "Water drawn for the municipal network per person per day (litres).", "Daily water per person"),
    "cevre-vergi": ("How much is paid in environmental taxes?", "Environmental taxes by type (million TL).", None),
    "sera-gazi": ("How much greenhouse gas do we emit per person?", "Total greenhouse gas emissions per person (tonnes of CO₂ equivalent).", "Greenhouse gas per person"),
    "egitim-suresi": ("How many years do we spend in school?", "Mean years of schooling, population aged 25+.", "Years of schooling, women"),
    "il-egitim": ("Where do people stay in school longest?", "Mean years of schooling by province, latest year.", "Longest schooling, province"),
    "universite": ("How many young people have a degree?", "Share of 25-34 year-olds with higher education (%).", "Women with a degree (25-34)"),
    "arac-sayisi": ("How many vehicles are on the road?", "Registered motor vehicles by type.", "Cars"),
    "trafik-olu": ("How many people die in traffic accidents?", "Road deaths (at the scene and within 30 days).", "Road deaths"),
    "kaza-sayisi": ("How many crashes cause death or injury each year?", "Road accidents involving death or injury.", "Crashes with casualties"),
    "traktor": ("How many tractors are there?", "Total number of tractors.", "Tractors"),
    "sut": ("How much milk is collected each month?", "Cow's milk collected by commercial dairies (tonnes).", "Monthly cow's milk"),
    "sut-urunleri": ("What is made from milk most?", "Monthly dairy production (tonnes), latest month.", "Top dairy product"),
    "turizm-harcama": ("How much do tourists spend in Türkiye?", "Domestic tourism consumption (current prices, in TÜİK's table unit): foreign visitors and residents.", None),
    "turizm-urun": ("What do tourists spend most on?", "Domestic tourism consumption by product, latest year.", "Largest tourism spending"),
}

SERI = {
    "Toplam": "Total", "Erkek": "Men", "Kadın": "Women", "Malzeme": "Materials", "İşçilik": "Labour",
    "15 yaş ve üstü": "Age 15+", "15-24 yaş": "Age 15-24", "Atıl işgücü oranı": "Underutilisation rate",
    "Eksik istihdam + işsiz": "Underemployed + unemployed", "İşsiz + potansiyel işgücü": "Unemployed + potential labour force",
    "İşsizlik oranı": "Unemployment rate", "Tarım": "Agriculture", "Tarım dışı": "Non-agriculture",
    "0-14 yaş": "Age 0-14", "15-64 yaş": "Age 15-64", "65 yaş ve üstü": "Age 65+", "İkinci el": "Second-hand", "İlk el": "New",
    "Benzin": "Petrol", "Motorin": "Diesel", "LPG": "LPG", "Doğal gaz": "Natural gas", "Elektrik": "Electricity",
    "Hizmet ihracatı": "Service exports", "Hizmet ithalatı": "Service imports", "Otomobil": "Cars", "Motosiklet": "Motorcycles",
    "Kamyonet": "Vans", "Traktör": "Tractors", "Kamyon": "Lorries", "Otobüs": "Buses", "Minibüs": "Minibuses",
    "Hastanede (30 gün içinde)": "In hospital (within 30 days)", "Kaza yerinde": "At the scene",
    "Türkiye'de yaşayanlar": "Residents", "Yabancı ziyaretçiler": "Foreign visitors",
}
AY = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def dn(p):
    if len(p) == 7 and p[4] == "-" and p[5:].isdigit():
        return f"{AY[int(p[5:]) - 1]} {p[:4]}"
    if "-Q" in p:
        return f"Q{p[-1]} {p[:4]}"
    return p


def sayi(x, birim=""):
    a = abs(x)
    if birim == "%":
        return f"{x:,.1f}%"
    s = (f"{x / 1e9:,.1f} billion" if a >= 1e9 else f"{x / 1e6:,.1f} million" if a >= 1e6 else f"{x:,.0f}" if a >= 1e4
         else f"{x:,.2f}" if a < 10 and x % 1 else f"{x:,.1f}" if x % 1 else f"{x:,.0f}")
    return s


def ozet(g):
    """Grafiğin verisinden tek İngilizce cümle (TR özetin karşılığı değil, aynı bilgiyi veren sade bir cümle)."""
    v, b, t = g.get("veri") or {}, g.get("birim", ""), GRAFIK.get(g["id"], (g["baslik"],))[0]
    try:
        if g["tur"] == "cizgi":
            S = v["seriler"]
            s = next((x for x in S if x["ad"] == g.get("vurgu")), S[0])
            n = s["noktalar"]
            p, x = n[-1]
            ad = SERI.get(s["ad"], s["ad"]) if len(S) > 1 else ""
            geri = 12 if len(p) == 7 else 4 if "-Q" in p else 1
            once = n[-1 - geri] if len(n) > geri else None
            c = f"{ad + ': ' if ad else ''}<b>{sayi(x, b)}</b> in {dn(p)}"
            if once:
                d = x - once[1]
                c += f", {'up' if d > 0 else 'down' if d < 0 else 'unchanged'} from {sayi(once[1], b)} a year earlier"
            return c + "."
        if g["tur"] == "cubuk":
            (a, x), (z, y) = v["kategoriler"][0], v["kategoriler"][-1]
            return f"Highest: <b>{a}</b> ({sayi(x, b)}). Lowest: {z} ({sayi(y, b)})."
        if g["tur"] == "harita":
            (_, a, x), (_, z, y) = v["iller"][0], v["iller"][-1]
            return f"Highest: <b>{a}</b> ({sayi(x, b)}). Lowest: {z} ({sayi(y, b)})."
    except (KeyError, IndexError, TypeError, StopIteration):
        pass
    return t


def uygula(sayfa):
    """Konu sayfası sözlüğüne *_en alanlarını ekler."""
    k = KONU.get(sayfa["id"])
    if k:
        sayfa["ad_en"], sayfa["giris_en"] = k
    for g in sayfa.get("grafikler", []):
        e = GRAFIK.get(g["id"])
        if e:
            g["baslik_en"], g["alt_en"] = e[0], e[1]
            if e[2] and g.get("kpi"):
                g["kpi_en"] = e[2]
        g["ozet_en"] = ozet(g)
    return sayfa


def seri_en(ad):
    return SERI.get(ad, ad)


if __name__ == "__main__":
    V = Path(__file__).parent / "veri"
    for p in V.glob("*.json"):
        d = json.loads(p.read_text(encoding="utf-8"))
        if isinstance(d, dict) and "grafikler" in d:
            uygula(d)
        elif p.stem == "ozet":
            for k in d["konular"]:
                uygula(k)
                if k.get("vitrin"):
                    uygula({"id": "_", "grafikler": [k["vitrin"]]})
        else:
            continue
        p.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("ceviri: tamam")
