const $ = i => document.getElementById(i);
let L = "en", view = 1, sel = 16, tile = 0, timer = 0, pawn = -1;
const T = {
en: { crumb: "Analyses", lang: "Türkçe", dark: "Dark", light: "Light",
  h1: "Where do players quit a puzzle game?",
  lead: "Mostly between levels 14 and 20. I analysed 1.7 million attempts by 10,810 players of a real game, then checked the idea in a second one. The map shows the whole answer.",
  play: "Play", stop: "Stop", v1: "Real order of play", v2: "If you trust the level numbers",
  k0: "Few quit here", k1: "Many quit here", map: "Level map. Colour shows the share of players who quit on each level.",
  lvl: "Level", place: "Place on the path", quit: "of the players here quit", ci: "95% interval", reach: "Players who got here", nq: "Quit here", fail: "Attempts that fail", avg: "Game average", prev: "Back", next: "Next", zone: "Levels 14–20",
  moved: a => `The game numbers this level ${a[7]}, but it is played in place ${a[0]}.`,
  fake: { 116: "A false wall. Level 116 is really played between 60 and 61, where the rate is ordinary.", 170: "A false wall. This is a one-try side level, not part of the main path.", 178: "A false wall. This is a one-try side level, not part of the main path." },
  num: "Level number", seems: "quit rate computed from the raw numbers",
  run: (l, n) => `Of 100 players who start, <b>${n}</b> are still playing after level ${l}.`, runh: "Still in the game", run2: "Three tall “walls” appear at 116, 170 and 178. None is real: level numbers are not the order of play. I rebuilt the order from what players did.",
  w: ["The wall", "The hills", "The hearts", "The test", "The other game", "The players", "The toolbox", "The rulebook"], go: ["Levels 14–20 lose players 1.75 times as fast", "Hard levels do not explain all of it", "Losing streaks matter, but the raw table hides it", "The test I would run on levels 14, 18 and 19", "I saw no gain from giving everyone more moves", "Day one says part of who will return", "32 methods tried, every result shown", "Limits, data and code"], world: "Island", map0: "Map", nxt: "Next island", bk: "Back to the map", hint: "Each island holds one finding. Start with the first, or go to the one you need.", nav: "Islands",
  pw1: "I followed 10,810 players through 1.7 million attempts and counted, on every level, how many of those who arrived never came back to play. Players quit levels 14–20 1.75 times as fast as the seven levels on either side (95% interval 1.53–2.00). An algorithm that saw only four fifths of the players picked the same stretch five times out of five.",
  hill: "Hills: attempts that fail", sea: "In the water: players who quit, of every 1,000 who arrive.", nbl: v => `The dashed line is the average of the neighbouring levels, ${v}.`, rl: "Levels 7–27 in order of play. Pick a level to see its numbers.",
  tile1: "Each board is 100 players. Dark tiles are players who were gone the next week.", per1: "1 figure = 1,000 players", tile2: "Each board is 100 players and fills from the corner, as in Flood-It!. Blue tiles are players who came back.", tile3: "Each board is 100 players. Dark tiles are players who did not come back.", rng: (a, b) => `range ${a}–${b}%`,
  p2: "Levels 14, 18 and 19 fail 26–30% of attempts. Level 17 is easier to pass, yet it loses the most players: 7 of every 1,000 wins there are followed by quitting, against 2.4 on the neighbouring levels.",
  tip: (a, f) => `Level ${a[7]}: ${f(a[1], 2)}% quit, ${Math.round(a[6] * 100)}% of attempts fail, ${a[4].toLocaleString("en")} players got here.`,
  p3: "Only someone who plays for hours can collect a long losing streak, so the raw table credits the streak for the time played. When attempts are compared at the same point of a player’s life in the game, the answer turns around.",
  c3: "Raw table: gone the next week, by longest streak", n3: "Read this way, eleven losses in a row would keep players in the game.", c4: "Fair comparison: odds of quitting now, against a win", n4: "Three to ten losses in a row go with about 2.5 times the odds of quitting after a win. Green strips show 95% intervals.",
  odds: { "1-2 fails in a row": "1–2 losses", "3-5": "3–5 losses", "6-10": "6–10 losses", "11+": "11+ losses", "gave up mid-level": "Left mid-level", "close win": "Close win", "used help": "Used help" }, losses: "losses",
  p4: "The data show where players quit, not why. An A/B test can answer that, and this is the one I would run.",
  plan: [["Change", "After the second loss on level 14, 18 or 19, the next try starts with a few extra moves."], ["First measure", "Quitting inside levels 14–20. It reacts quickly."], ["Deciding measure", "Gone in the following week. A win on the first measure alone may only move the quitting to a later level."], ["Must not get worse", "Booster use, revenue, and the pass rate of levels 21–27."], ["Ship if", "The first measure improves and the interval for next-week loss rules out harm. The end date is fixed before the start."], ["Not covered", "Level 17. Players quit there after winning, so extra moves would not help; someone has to look at the level itself."]],
  c5: "How many players does the test need?", eff: "Share of the extra quitting that the change removes:", m1: (a, b) => `First measure: ${a}% to ${b}% quit inside 14–20`, m2: (a, b) => `Deciding measure: ${a}% to ${b}% gone next week`, per: "players per group", n5: "80% power, 5% two-sided.",
  p6: "I checked the idea in another real puzzle game, Flood-It!. Its public data hold what looks like an experiment: new Android players started with different numbers of extra moves. So I would not give moves to everyone; I would test help at the hard levels, as in the test on island 4.",
  c6: "Players who came back in the first week, by extra moves at the start", n6: "Between 5 and 20 moves the difference could be chance (p = 0.21). An effect smaller than about 7 points could be missed. The 3-move group is larger than the others and 3 may be the game’s default, so I left it out of the test. How often ads appear made no measurable difference either.",
  c7: "Players who did not come back, by risk predicted on day one", n7: "1,145 later players the model had not seen, in five equal groups from lowest to highest predicted risk. Ranking quality (AUC) is 0.72; counting games alone gives 0.68. A more complex model did no better.",
  c8: "Four types of players on day one", ty: ["Quick look", "Level players", "Quick-game players", "Devoted players"], tyd: (g, m) => `${g} games, ${m} min`, sh: "Share of players", lv: "did not come back", n8: "Groups from k-means, stable when the players are resampled (0.83, against 0.13 on shapeless data). They describe players well, but add almost nothing to the prediction once the amount of play is known. Figures are medians for the later players.", gm: n => `${n} moves`, pl: "players", low: "Lowest risk", high: "Highest risk",
  p5: "These 32 were run on the first game. I wrote down what “works” means before the comparison ran. Pick a tile to see its result. More complex methods were rarely better.",
  lk: ["Works", "Stable, but does not change the decision", "Does not help"], tb: "Show all results as a table", cols: ["Question", "Method", "Result", "Verdict"],
  g: ["Which levels lose too many players?", "What comes before quitting?", "Are there types of players?", "Who will leave?", "Does help after three losses keep players?"],
  un: ["quit rate of its picks against other levels, among players it had not seen", "gain in log-likelihood on players it had not seen", "stability of its groups; on shapeless data:", "ranking quality after four days (0.5 is a coin toss); after 30 attempts:", "change in next-week loss, in percentage points"],
  tail: ["The ten levels, or the stretch, that a method picks are measured again on players it had not seen.", "Each piece of information is added to a model that already knows how long the player has played.", "Four methods found stable groups. None differs in loss once pass rate and pace are known, so I did not use them. I also considered grouping players by how their play changed over time, but those groups were not stable.", "On players kept aside: 0.56 after 30 attempts, 0.81 after four days. How long the player has been silent gives 0.78 on its own. Early targeting is not possible with these data.", "No measurable effect. Players chose to use help themselves, so this is not an experiment."],
  win: "Scan window (14–20)", best: "Best in training", same: "No better than the others",
  b1: "What I found", 
  b2: "Read with care", care: ["The full file holds 13,589 players and 2.1 million attempts. For 2,773 of them the source does not say whether they came back, and 6 never played the main levels. I left both groups out, so the first game’s results rest on 10,810 players and 1.7 million attempts.", "Only players who logged in on at least two days are in the file. Those who left on day one are missing, so the first levels look better than they are.", "A quit counts only if the player was silent for the last 24 hours of the log and all of the following week. The two days in between are missing.", "I first saw levels 14–20 on the full data. The repeat on unseen players supports them; a new group of players would be the real proof.", "This is one unnamed game over four days of February 2020. The cause of the quits is a guess until the test is run.", "Google does not document the Flood-It! experiment. I inferred random assignment from the group sizes and from similar player backgrounds."],
  f1: "Data and sources", src: "Second game: Google’s public Firebase sample of Flood-It!, June to October 2018, 4,501 new players. First game: “Prediction of user loss in mobile games”, uploaded to Kaggle by ManVictor. The source states no licence, so this page shows summary figures only and no player records. Consensus clustering follows Monti et al. (2003). The outlier and clustering steps build on topics of my co-written book on machine learning for missing values, outliers and dimension reduction (Nobel, 2026), on Gürünlü Alma, Kurt and Uğur (2011), and on Akhanlı, Koçoğlu, Doğu and Adnan (2024). The other authors took no part in this analysis.",
  f2: "Method", how: "Survival analysis by level, with players still active treated as censored and small levels shrunk by empirical Bayes. DuckDB and Python.", code: "Code on GitHub", f3: "Author", upd: "Updated December 2026" },
tr: { crumb: "Analizler", lang: "English", dark: "Koyu", light: "Açık",
  h1: "Oyuncular bulmaca oyununu nerede bırakıyor?",
  lead: "En çok 14. ile 20. bölümler arasında. Gerçek bir oyunun 10.810 oyuncusunun 1,7 milyon denemesini inceledim, sonra fikri ikinci bir oyunda kontrol ettim. Yanıtın tamamı bu haritada.",
  play: "Oyna", stop: "Durdur", v1: "Gerçek oynanış sırası", v2: "Bölüm numarasına güvenirsek",
  k0: "Az kişi bırakıyor", k1: "Çok kişi bırakıyor", map: "Bölüm haritası. Renk, her bölümde oyunu bırakan oyuncuların payını gösterir.",
  lvl: "Bölüm", place: "Yoldaki sırası", quit: "buraya ulaşan oyuncuların burada bırakma oranı", ci: "%95 aralık", reach: "Buraya ulaşan oyuncu", nq: "Burada bırakan", fail: "Başarısız deneme", avg: "Oyun ortalaması", prev: "Geri", next: "İleri", zone: "14–20. bölümler",
  moved: a => `Oyun bu bölüme ${a[7]} numarasını veriyor, ama bölüm ${a[0]}. sırada oynanıyor.`,
  fake: { 116: "Bu sahte bir duvar. 116. bölüm aslında 60 ile 61 arasında oynanıyor ve oradaki oran olağan.", 170: "Bu sahte bir duvar. Tek denemelik bir yan bölüm; ana yolda yer almıyor.", 178: "Bu sahte bir duvar. Tek denemelik bir yan bölüm; ana yolda yer almıyor." },
  num: "Bölüm numarası", seems: "ham numaralarla hesaplanan bırakma oranı",
  run: (l, n) => `Oyuna başlayan 100 oyuncudan <b>${n}</b> kişi ${l}. bölümden sonra hâlâ oynuyor.`, runh: "Oyunda kalanlar", run2: "116, 170 ve 178’de üç yüksek “duvar” görünüyor. Hiçbiri gerçek değil, çünkü bölüm numaraları oynanış sırasını göstermiyor. Sırayı oyuncuların davranışından yeniden kurdum.",
  w: ["Duvar", "Tepeler", "Kalpler", "Test", "Öteki oyun", "Oyuncular", "Alet kutusu", "Kural kitabı"], go: ["14–20. bölümler oyuncuyu 1,75 kat hızlı kaybediyor", "Zor bölümler her şeyi açıklamıyor", "Kayıp serileri önemli, ama ham tablo bunu gizliyor", "14, 18 ve 19. bölümlerde yapacağım test", "Herkese fazladan hamle vermenin yararını görmedim", "İlk gün, kimin döneceğini kısmen söylüyor", "32 yöntem denendi, her sonuç burada", "Sınırlar, veri ve kod"], world: "Ada", map0: "Harita", nxt: "Sonraki ada", bk: "Haritaya dön", hint: "Her adada bir bulgu var. İlkinden başlayın veya size gereken adaya gidin.", nav: "Adalar",
  pw1: "10.810 oyuncuyu 1,7 milyon deneme boyunca izledim ve her bölümde, oraya ulaşanların kaçının oyuna bir daha dönmediğini saydım. Oyuncular 14–20. bölümleri, iki yandaki yedişer bölüme göre 1,75 kat hızlı bırakıyor (%95 aralık 1,53–2,00). Oyuncuların yalnızca beşte dördünü gören bir algoritma, beş denemenin beşinde de aynı aralığı seçti.",
  hill: "Tepeler: başarısız denemeler", sea: "Sudakiler: ulaşan her 1.000 oyuncudan bırakanlar.", nbl: v => `Kesikli çizgi, komşu bölümlerin ortalamasıdır: ${v}.`, rl: "Oynanış sırasıyla 7–27. bölümler. Sayılarını görmek için bir bölüm seçin.",
  tile1: "Her tahta 100 oyuncudur. Koyu taşlar, sonraki hafta oyunda olmayan oyunculardır.", per1: "1 figür = 1.000 oyuncu", tile2: "Her tahta 100 oyuncudur ve Flood-It!’teki gibi köşeden dolar. Mavi taşlar geri dönen oyunculardır.", tile3: "Her tahta 100 oyuncudur. Koyu taşlar geri dönmeyen oyunculardır.", rng: (a, b) => `aralık %${a}–${b}`,
  p2: "14, 18 ve 19. bölümlerde denemelerin %26–30’u başarısız oluyor. 17. bölümü geçmek daha kolay, ama en çok oyuncu orada kaybediliyor: Oradaki her 1.000 kazanmanın 7’sinin ardından oyuncu oyunu bırakıyor. Komşu bölümlerde bu sayı 2,4.",
  tip: (a, f) => `Bölüm ${a[7]}: Oyuncuların %${f(a[1], 2)} kadarı bırakıyor, denemelerin %${Math.round(a[6] * 100)} kadarı başarısız. Buraya ${a[4].toLocaleString("tr")} oyuncu ulaştı.`,
  p3: "Uzun bir kayıp serisini ancak saatlerce oynayan biri yaşayabilir. Ham tablo bu yüzden oynanan sürenin etkisini seriye yazar. Denemeler, oyuncunun oyundaki aynı noktasında karşılaştırılınca sonuç tersine dönüyor.",
  c3: "Ham tablo: en uzun seriye göre sonraki hafta gidenler", n3: "Böyle okunursa üst üste on bir kayıp, oyuncuyu oyunda tutuyor gibi görünür.", c4: "Adil karşılaştırma: kazanmaya göre o an bırakma olasılığı (odds)", n4: "Üst üste 3–10 kayıptan sonra bırakma odds’u, kazandıktan sonrakinin yaklaşık 2,5 katıdır. Yeşil şeritler %95 aralığı gösterir.",
  odds: { "1-2 fails in a row": "1–2 kayıp", "3-5": "3–5 kayıp", "6-10": "6–10 kayıp", "11+": "11+ kayıp", "gave up mid-level": "Yarıda bıraktı", "close win": "Kıl payı kazandı", "used help": "Yardım kullandı" }, losses: "kayıp",
  p4: "Veri, oyuncuların nerede bıraktığını gösteriyor, neden bıraktığını göstermiyor. Bunu bir A/B testi yanıtlayabilir. Ben şu testi yapardım.",
  plan: [["Değişiklik", "14, 18 veya 19. bölümde ikinci kayıptan sonraki deneme birkaç ek hamleyle başlar."], ["İlk ölçüt", "14–20. bölümler içinde bırakma. Bu ölçüt hızlı tepki verir."], ["Karar ölçütü", "Sonraki hafta kayıp. Yalnızca ilk ölçütteki kazanç, bırakmayı ileri bir bölüme taşımış olabilir."], ["Kötüleşmemesi gerekenler", "Güçlendirici kullanımı, gelir ve 21–27. bölümlerin geçilme oranı."], ["Yayına alma koşulu", "İlk ölçüt iyileşir ve sonraki hafta kaybının aralığı zararı dışlar. Bitiş tarihi, test başlamadan belirlenir."], ["Kapsam dışı", "17. bölüm. Oyuncular orada kazandıktan sonra bırakıyor, bu yüzden ek hamle işe yaramaz. Bölümün kendisini incelemek gerekir."]],
  c5: "Test kaç oyuncu gerektiriyor?", eff: "Değişikliğin giderdiği fazladan bırakma payı:", m1: (a, b) => `İlk ölçüt: 14–20 içinde bırakma %${a} yerine %${b}`, m2: (a, b) => `Karar ölçütü: sonraki hafta kayıp %${a} yerine %${b}`, per: "oyuncu (grup başına)", n5: "%80 güç, iki yönlü %5 anlamlılık.",
  p6: "Bu fikri başka bir gerçek bulmaca oyununda, Flood-It!’te kontrol ettim. Herkese açık verisinde deneye benzeyen bir yapı var: Yeni Android oyuncuları oyuna farklı sayıda ek hamleyle başlamış. Bu yüzden hamleyi herkese vermezdim; 4. adadaki testte olduğu gibi, zor bölümlerde yardımı test ederdim.",
  c6: "Başlangıçtaki ek hamleye göre ilk hafta geri dönen oyuncular", n6: "5 ile 20 hamle arasındaki fark şansa bağlı olabilir (p = 0,21). Yaklaşık 7 puandan küçük bir etki gözden kaçabilir. 3 hamlelik grup diğerlerinden büyük ve bu sayı, oyunun varsayılan değeri olabilir; bu yüzden onu teste katmadım. Reklam sıklığının da ölçülebilir bir etkisi yok.",
  c7: "İlk gün tahmin edilen riske göre geri dönmeyen oyuncular", n7: "Modelin görmediği 1.145 yeni oyuncu, tahmin edilen riske göre en düşükten en yükseğe beş eşit gruba ayrıldı. Sıralama başarısı (AUC) 0,72; yalnızca oyun sayısına bakmak 0,68 veriyor. Daha karmaşık bir model daha iyi sonuç vermedi.",
  c8: "İlk günde dört oyuncu tipi", ty: ["Göz atanlar", "Bölüm oynayanlar", "Hızlı oyun oynayanlar", "Tutkulu oyuncular"], tyd: (g, m) => `${g} oyun, ${m} dk`, sh: "Payı", lv: "geri dönmedi", n8: "Gruplar k-ortalamalar ile bulundu ve oyuncular yeniden örneklendiğinde de korundu (0,83; şekilsiz veride 0,13). Oyuncuları iyi betimliyorlar, ama oynama miktarı bilindiğinde tahmine neredeyse hiçbir şey katmıyorlar. Sayılar, sonradan gelen oyuncuların ortanca değerleridir.", gm: n => `${n} hamle`, pl: "oyuncu", low: "En düşük risk", high: "En yüksek risk",
  p5: "Bu 32 yöntemi ilk oyunda denedim. “İşe yarıyor” demenin ölçütünü karşılaştırmadan önce yazdım. Sonucunu görmek için bir taş seçin. Daha karmaşık yöntemler nadiren daha iyi çıktı.",
  lk: ["İşe yarıyor", "Kararlı, ama kararı değiştirmiyor", "Yararı yok"], tb: "Bütün sonuçları tablo olarak göster", cols: ["Soru", "Yöntem", "Sonuç", "Değerlendirme"],
  g: ["Hangi bölümler fazla oyuncu kaybediyor?", "Bırakmadan önce ne oluyor?", "Oyuncu tipleri var mı?", "Kim gidecek?", "Üç kayıptan sonra yardım oyuncuyu tutuyor mu?"],
  un: ["seçtiği bölümlerdeki bırakma hızının diğer bölümlere oranı (görmediği oyuncularda)", "görmediği oyuncularda log-olabilirlik kazancı", "gruplarının kararlılığı; şekilsiz veride:", "dört günden sonra sıralama başarısı (0,5 yazı turadır); 30 denemeden sonra:", "sonraki hafta kaybındaki değişim (yüzde puan)"],
  tail: ["Yöntemin seçtiği on bölüm veya aralık, görmediği oyuncularda yeniden ölçülür.", "Her bilgi, oyuncunun ne kadar süredir oynadığını zaten bilen bir modele eklenir.", "Dört yöntem kararlı gruplar buldu. Geçme oranı ve tempo bilindiğinde grupların kaybı farklı değil; bu yüzden onları kullanmadım. Oyuncuları, oyunlarının zamanla nasıl değiştiğine göre gruplamayı da düşündüm, ama bu gruplar kararlı değildi.", "Ayrı tutulan oyuncularda sonuç 30 denemeden sonra 0,56, dört günden sonra 0,81. Oyuncunun ne kadardır sessiz olduğu tek başına 0,78 veriyor. Bu veriyle erken hedefleme yapılamaz.", "Ölçülebilir bir etki yok. Yardımı oyuncular kendileri seçtiği için bu bir deney değildir."],
  win: "Tarama penceresi (14–20)", best: "Eğitimde en iyisi", same: "Diğerlerinden iyi değil",
  b1: "Ne buldum?", 
  b2: "Dikkatle okuyun", care: ["Dosyanın tamamında 13.589 oyuncu ve 2,1 milyon deneme var. Kaynak, 2.773 oyuncunun geri dönüp dönmediğini belirtmiyor; 6 oyuncu da ana bölümleri hiç oynamamış. İki grubu da çıkardım. Bu yüzden ilk oyunun sonuçları 10.810 oyuncuya ve 1,7 milyon denemeye dayanıyor.", "Dosyada yalnızca en az iki gün giriş yapan oyuncular var. İlk gün gidenler görünmüyor; bu yüzden ilk bölümler olduğundan iyi görünüyor.", "Bırakma, oyuncu kaydın son 24 saatinde ve sonraki haftanın tamamında sessizse sayılıyor. Aradaki iki gün veride yok.", "14–20. bölümleri ilk olarak verinin tamamında gördüm. Görülmemiş oyunculardaki tekrar bunu destekliyor; asıl kanıt yeni bir oyuncu grubu olur.", "Bu, adı bilinmeyen tek bir oyunun Şubat 2020’deki dört günü. Test yapılana kadar bırakmanın nedeni bir tahmindir.", "Google, Flood-It! deneyini belgelemiyor. Dağılımın rastgele olduğunu, grup büyüklüklerinden ve oyuncu özelliklerinin benzerliğinden çıkardım."],
  f1: "Veri ve kaynaklar", src: "İkinci oyun: Google’ın herkese açık Flood-It! Firebase örneği, Haziran–Ekim 2018, 4.501 yeni oyuncu. İlk oyun: “Prediction of user loss in mobile games”, Kaggle’a ManVictor tarafından yüklendi. Kaynakta lisans belirtilmediği için bu sayfada yalnızca özet sayılar var, oyuncu kaydı yok. Konsensüs kümeleme, Monti ve ark. (2003) yöntemini izler. Aykırı değer ve kümeleme adımları; ortak yazarı olduğum, makine öğrenmesiyle kayıp değer, aykırı değer ve boyut indirgeme kitabının (Nobel, 2026) konularına, Gürünlü Alma, Kurt ve Uğur’un (2011) ve Akhanlı, Koçoğlu, Doğu ve Adnan’ın (2024) çalışmalarına dayanır. Diğer yazarlar bu analizde yer almadı.",
  f2: "Yöntem", how: "Bölüm bölüm sağkalım analizi yapıldı. Hâlâ oynayan oyuncular sansürlü sayıldı, az oyunculu bölümler ampirik Bayes ile düzeltildi. DuckDB ve Python kullanıldı.", code: "GitHub’daki kod", f3: "Hazırlayan", upd: "Güncelleme: Aralık 2026" }
};
const names = { en: { "losing streak": "Losing streak", "gave up mid-level": "Left mid-level", "boosted trees (vs best above)": "Boosted trees", "DTW + Ward": "Change over time" },
  tr: { "raw rate": "Ham oran", "empirical Bayes": "Ampirik Bayes", "robust z": "Dayanıklı z puanı", "isolation forest": "İzolasyon ormanı", "local outlier factor": "Yerel aykırılık faktörü", "robust Mahalanobis": "Dayanıklı Mahalanobis", "losing streak": "Kayıp serisi", "gave up mid-level": "Yarıda bırakma", "close win": "Kıl payı kazanma", "help": "Yardım", "boosted trees (vs best above)": "Artırmalı ağaçlar", "k-means": "K-ortalamalar", "Gaussian mixture": "Gauss karışımı", "fuzzy c-means": "Bulanık c-ortalamalar", "DTW + Ward": "Zamanla değişim", "consensus clustering": "Konsensüs kümeleme", "logistic": "Lojistik regresyon", "elastic net": "Elastik ağ", "splines": "Eğrisel lojistik", "naive Bayes": "Naif Bayes", "nearest neighbours": "En yakın komşular", "random forest": "Rastgele orman", "extra trees": "Ekstra ağaçlar", "boosting": "Artırma", "neural net": "Sinir ağı", "stack": "Birleşik model", "raw": "Ham fark", "regression": "Regresyon", "inverse weighting": "Ters olasılık ağırlığı", "doubly robust": "Çifte dayanıklı" } };
const nm = k => names[L][k] || k[0].toUpperCase() + k.slice(1);
const f = (x, n) => { const s = x.toFixed(n).replace("-", "−"); return L == "tr" ? s.replace(".", ",") : s; };
const pc = (x, n) => L == "tr" ? "%" + f(x, n) : f(x, n) + "%", int = x => Math.round(x).toLocaleString(L), hot = a => a[0] >= 14 && a[0] <= 20;
const ramp = v => { const c = [[255,246,249],[255,196,216],[244,104,154],[214,22,92],[134,6,58]], t = Math.max(0, Math.min(3.999, v * 4)), i = t | 0; return `rgb(${c[i].map((x, j) => Math.round(x + (c[i + 1][j] - x) * (t - i)))})`; };

/* the level map: a grass path that winds from the bottom up, one button per level */
const rows = () => view == 1 ? D.path : D.byId;
function drawMap() {
  const s = $("map"), W = s.clientWidth, A = rows(), top = view == 1 ? .8 : 4, C = W < 520 ? 7 : W < 760 ? 10 : 15, N = A.length, px = W / (C + .6), ry = Math.max(px * 1.28, 66), R = Math.min(px * .36, 20), rn = Math.ceil(N / C), H = rn * ry + 44;
  const at = i => { const r = Math.floor(i / C), c = i % C; return [px * .8 + (r % 2 ? C - 1 - c : c) * px, H - 30 - r * ry - ry * .15 + Math.sin(i * .9) * ry * .09]; };
  let d = ""; for (let i = 0; i < N; i++) { const [x, y] = at(i); if (!i) d = `M${x} ${y}`; else if (i % C) d += `L${x} ${y}`; else { const [a, b] = at(i - 1), o = (Math.floor(i / C) % 2 ? 1 : -1) * px * .42; d += `C${a + o} ${b} ${x + o} ${y} ${x} ${y}`; } }
  const w = R * 2 + 13, st = `fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  let o = `<path d="${d}" ${st} stroke="var(--sand)" stroke-width="${w + 12}" transform="translate(0 6)"/><path d="${d}" ${st} stroke="var(--grass-side)" stroke-width="${w}" transform="translate(0 7)"/><path d="${d}" ${st} stroke="var(--grass)" stroke-width="${w}"/>`;
  if (view == 1) { let z = ""; for (let i = 13; i < 20; i++) { const [x, y] = at(i); if (i == 13) z = `M${x} ${y}`; else if (i % C) z += `L${x} ${y}`; else { const [a, b] = at(i - 1), q = (Math.floor(i / C) % 2 ? 1 : -1) * px * .42; z += `C${a + q} ${b} ${x + q} ${y} ${x} ${y}`; } } o += `<path d="${z}" ${st} stroke="var(--gold)" stroke-width="${w - 3}"/>`; }
  A.forEach((a, i) => { const [x, y] = at(i), v = a[1] / top;
    o += `<g class="n" data-i="${i}"><circle cx="${x}" cy="${y}" r="${Math.max(R + 4, px / 2 - 1)}" fill="transparent"/><circle cx="${x}" cy="${y + 3}" r="${R}" fill="#1d2b5c" opacity=".45"/><circle cx="${x}" cy="${y}" r="${R}" fill="${ramp(v)}" stroke="${i == sel ? "#1d2b5c" : "#fff"}" stroke-width="${i == sel ? 4 : 1.5}"/><text x="${x}" y="${y + 4.5}" fill="${v > .45 ? "#fff" : "#1d2b5c"}">${a[0]}</text></g>`; });
  const tag = (i, t, wd) => { const [x, y] = at(i), X = Math.max(wd / 2 + 2, Math.min(W - wd / 2 - 2, x)); return `<g class="tag" pointer-events="none"><path d="M${x - 7} ${y - R - 13}h14l-7 10z" fill="var(--hot)"/><rect x="${X - wd / 2}" y="${y - R - 40}" width="${wd}" height="28" rx="14" fill="var(--hot)"/><text x="${X}" y="${y - R - 20}">${t}</text></g>`; };
  if (pawn < 0) o += tag(sel, pc(A[sel][1], 2), 66);
  if (pawn >= 0) { const [x, y] = at(pawn); o += `<g pointer-events="none"><ellipse cx="${x}" cy="${y - 4}" rx="9" ry="4" fill="#1d2b5c" opacity=".35"/><path d="M${x} ${y - 4}c-5-9-14-14-14-24a14 14 0 0 1 28 0c0 10-9 15-14 24z" fill="#ffc936" stroke="#1d2b5c" stroke-width="2.5"/><circle cx="${x}" cy="${y - 28}" r="5" fill="#1d2b5c"/></g>`; }
  s.setAttribute("viewBox", `0 0 ${W} ${H}`); s.style.height = H + "px"; s.setAttribute("aria-label", T[L].map); s.innerHTML = o;
}
function card() {
  const t = T[L], a = rows()[sel], nav = `<div class="nav"><button class="btn" type="button" data-d="-1">${t.prev}</button><button class="btn" type="button" data-d="1">${t.next}</button></div>`;
  if (view == 1) $("lv").innerHTML = `<div class="f">${t.lvl} ${a[7]}</div><div class="q">${pc(a[1], 2)}</div><p style="margin-top:2px">${t.quit}</p><dl><dt>${t.avg}</dt><dd>${pc(D.avg, 2)}</dd><dt>${t.ci}</dt><dd>${f(a[2], 2)}–${f(a[3], 2)}</dd><dt>${t.nq}</dt><dd>${int(a[5])}</dd><dt>${t.reach}</dt><dd>${int(a[4])}</dd><dt>${t.fail}</dt><dd>${pc(a[6] * 100, a[6] < .01 ? 1 : 0)}</dd></dl>${a[0] != a[7] ? `<p class="note">${t.moved(a)}</p>` : ""}${nav}`;
  else $("lv").innerHTML = `<div class="f">${t.num} ${a[0]}</div><div class="q">${pc(a[1], 2)}</div><p style="margin-top:2px">${t.seems}</p>${t.fake[a[0]] ? `<p class="note">${t.fake[a[0]]}</p>` : ""}${nav}`;
  const n = view == 1 ? Math.round(a[8] * 100) : 0;
  $("run").innerHTML = view == 1 ? `<b>${t.runh}</b><div class="bar"><i style="width:${n}%"></i></div>${t.run(a[7], n)}` : t.run2;
}
const choose = i => { sel = Math.max(0, Math.min(rows().length - 1, i)); drawMap(); card(); };
function stop() { clearInterval(timer); timer = 0; pawn = -1; $("play").textContent = T[L].play; drawMap(); }
$("map").addEventListener("click", e => { const g = e.target.closest(".n"); if (g) { if (timer) stop(); choose(+g.dataset.i); } });
$("lv").addEventListener("click", e => { const b = e.target.closest("[data-d]"); if (b) { if (timer) stop(); const d = b.dataset.d; choose(sel + +d); $("lv").querySelector(`[data-d="${d}"]`).focus(); } });
$("play").addEventListener("click", () => { if (timer) return stop(); if (view != 1) setView(1); pawn = 0; $("play").textContent = T[L].stop; $("lv").removeAttribute("aria-live");
  timer = setInterval(() => { choose(pawn); if (++pawn >= D.path.length) stop(); }, 130); });
function setView(v) { if (timer) stop(); view = v; sel = v == 1 ? 16 : 115; for (const u of [1, 2]) $("v" + u).setAttribute("aria-pressed", u == v); choose(sel); }
$("v1").addEventListener("click", () => setView(1)); $("v2").addEventListener("click", () => setView(2));

/* boards: one tile is one player in 100, filled from the corner like a flood-fill game */
const CELLS = Array.from({ length: 100 }, (_, i) => [i % 10, i / 10 | 0]).sort((a, b) => a[0] + a[1] - b[0] - b[1] || a[0] - b[0]);
const board = (v, c) => { const p = s => s.map(([x, y]) => `M${x * 10 + 1} ${y * 10 + 3}q0-2 2-2h4q2 0 2 2v4q0 2-2 2h-4q-2 0-2-2z`).join(""), n = Math.round(v); return `<svg class="bd" viewBox="0 0 100 100" aria-hidden="true"><path d="${p(CELLS.slice(n))}" fill="var(--off)"/><path d="${p(CELLS.slice(0, n))}" fill="var(${c})"/></svg>`; };
const cell = (b, big, h, ...sub) => `<li>${b}<b class="f" style="color:var(${big[1]})">${big[0]}</b><strong>${h}</strong>${sub.map(s => `<span>${s}</span>`).join("")}</li>`;
const pawn$ = (x, y, r, c = "var(--hot)") => `<path d="M${x - r} ${y + r * 1.5}q0-${r * 1.5} ${r * .62}-${r * 1.7}a${r * .72} ${r * .72} 0 1 1 ${r * .76} 0q${r * .62} ${r * .2} ${r * .62} ${r * 1.7}z" fill="${c}"/>`;
const size = (id, H) => { const s = $(id), W = s.clientWidth; s.setAttribute("viewBox", `0 0 ${W} ${H}`); s.style.height = H + "px"; return [s, W]; };
const tx = (x, y, t, c = "", a = "start") => `<text class="${c}" x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;
const avgOf = g => g.reduce((s, a) => s + a[5], 0) / g.reduce((s, a) => s + a[4], 0) * 100;
let lv2 = 10;
function hills() { /* hill height = attempts that fail; figures in the water = players who quit per 1,000 arrivals */
  const t = T[L], P = D.path, A = P.slice(6, 27), top = 236, st = 22, H = top + 40 + 8 * st + 14, [s, W] = size("land", H), w = W / A.length, r = Math.min(w * .43, 19), y = a => top - 34 - a[6] * 440, nb = avgOf([...P.slice(6, 13), ...P.slice(20, 27)]) * 10, base = top + 30;
  let d = `M0 ${y(A[0]) + 16}`, o = ""; A.forEach((a, i) => { const x = (i + .5) * w, Y = y(a) + 16; d += i ? `C${x - w * .5} ${y(A[i - 1]) + 16} ${x - w * .5} ${Y} ${x} ${Y}` : `L${x} ${Y}`; }); d += `L${W} ${y(A[20]) + 16}V${top}H0Z`;
  o += `<rect x="0" y="${top - 2}" width="${W}" height="${H - top + 2}" fill="var(--water)"/><path d="${d}" fill="var(--grass)"/><path d="M0 ${top}H${W}" stroke="var(--grass-side)" stroke-width="9"/><path d="M0 ${top + 8}H${W}" stroke="var(--sand)" stroke-width="7"/>`;
  o += `<rect x="${7 * w}" y="${top + 12}" width="${7 * w}" height="${H - top - 12}" fill="var(--gold)" opacity=".28"/>`;
  A.forEach((a, i) => { const x = (i + .5) * w, n = a[1] * 10, on = i == lv2; o += `<clipPath id="c${i}"><rect x="${x - w}" y="${base - 8}" width="${2 * w}" height="${n * st}"/></clipPath><g clip-path="url(#c${i})">${Array.from({ length: Math.ceil(n) }, (_, k) => pawn$(x, base + 4 + k * st, Math.min(w * .42, 7.5), hot(a) ? "var(--hot)" : "var(--ink)")).join("")}</g>`;
    if (w > 34) o += tx(x, y(a) - r - 6, pc(a[6] * 100, 0), hot(a) ? "k" : "", "middle");
    o += `<circle cx="${x}" cy="${y(a) + 3}" r="${r}" fill="#1d2b5c" opacity=".45"/><circle cx="${x}" cy="${y(a)}" r="${r}" fill="${ramp(a[1] / .8)}" stroke="${on ? "#1d2b5c" : "#fff"}" stroke-width="${on ? 4 : 1.5}"/><text class="num" x="${x}" y="${y(a) + 4}" fill="${a[1] / .8 > .45 ? "#fff" : "#1d2b5c"}" ${w < 20 ? 'style="font-size:9.5px"' : ""}>${a[0]}</text><rect class="hit" data-a="${i}" x="${i * w}" y="0" width="${w}" height="${H}" fill="transparent"/>`; });
  const yn = base - 8 + nb * st; o += `<path d="M0 ${yn}H${W}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="6 5"/>`;
  s.innerHTML = o; s.setAttribute("aria-label", t.go[1] + ". " + t.sea); $("r1").textContent = t.tip(A[lv2], f); $("sea").textContent = t.sea + " " + t.nbl(f(nb, 1));
}
$("land").addEventListener("click", e => { const k = e.target.dataset.a; if (k != null) { lv2 = +k; hills(); } });
const step2 = d => { lv2 = Math.max(0, Math.min(20, lv2 + d)); hills(); };
$("p2b").addEventListener("click", () => step2(-1)); $("p2n").addEventListener("click", () => step2(1));
function hearts() {
  const t = T[L];
  $("raw").innerHTML = D.streak.map((a, i) => cell(board(a[1], "--hot"), [pc(a[1], 0), "--hot"], a[0].replace("-", "–") + " " + t.losses)).join("");
  const H = 280, [s, W] = size("odds", H), l = 126, x = v => l + (W - l - 56) * Math.log(v / .75) / Math.log(3.4 / .75); let o = "";
  for (const v of [1, 2, 3]) o += `<line class="tick" x1="${x(v)}" x2="${x(v)}" y1="4" y2="256" ${v == 1 ? 'style="stroke:var(--ink)" stroke-width="2" stroke-dasharray="4 4"' : ""}/>` + tx(x(v), 274, v + "×", "", "middle");
  D.odds.forEach((a, i) => { const y = 26 + i * 36; o += tx(0, y + 5, t.odds[a[0]], "k") + `<line x1="${x(a[2])}" x2="${x(a[3])}" y1="${y + 8}" y2="${y + 8}" stroke="var(--grass-side)" stroke-width="9" stroke-linecap="round"/><line x1="${x(a[2])}" x2="${x(a[3])}" y1="${y + 6}" y2="${y + 6}" stroke="var(--grass)" stroke-width="9" stroke-linecap="round"/>` + pawn$(x(a[1]), y - 5, 8) + tx(W, y + 5, f(a[1], 1) + "×", "k", "end"); });
  s.innerHTML = o; s.setAttribute("aria-label", t.c4 + ": " + D.odds.map(a => t.odds[a[0]] + " " + f(a[1], 1)).join(", "));
}
function boards() {
  const t = T[L];
  $("gift").innerHTML = D.gift.map(a => cell(board(a[2], "--back"), [pc(a[2], 1), "--back"], t.gm(a[0]), t.rng(f(a[2] - a[3], 0), f(a[2] + a[3], 0)), int(a[1]) + " " + t.pl)).join("");
  $("risk").innerHTML = D.risk.map((v, i) => cell(board(v, "--hot"), [pc(v, 0), "--hot"], i == 0 ? t.low : i == 4 ? t.high : "")).join("");
  $("types").innerHTML = D.types.map((a, i) => cell(board(a[3], "--hot"), [pc(a[3], 0), "--hot"], t.ty[i], t.tyd(a[1], a[2]), t.sh + ": " + pc(a[0], 0))).join("");
}

/* test planner: same formula as players_per_arm() in analyze.py */
const arm = (p, q) => Math.ceil((1.959963984540054 + .8416212335729143) ** 2 * (p * (1 - p) + q * (1 - q)) / (p - q) ** 2);
function planner() {
  const t = T[L], e = +$("eff").value / 100, p = D.plan, a = p.now, b = a - e * (a - p.neighbour), c = p.lost, d = c - e * p.drop, n1 = arm(a, b), n2 = arm(c, d);
  const row = (h, n) => `<div>${h}<div class="v">${int(n)} <span class="note" style="font-family:Nunito">${t.per}</span></div><div class="crowd" aria-hidden="true">${"<i></i>".repeat(Math.floor(n / 1000))}<i style="width:${(n % 1000) / 1000 * 14}px"></i></div></div>`;
  $("effv").textContent = pc(e * 100, 0); $("need").innerHTML = row(t.m1(f(a * 100, 1), f(b * 100, 1)), n1) + row(t.m2(f(c * 100, 1), f(d * 100, 1)), n2);
}
$("eff").addEventListener("input", planner);

/* 32 methods as tiles: 2 = works, 1 = stable but not used, 0 = does not help */
const top1 = o => Object.keys(o).reduce((a, b) => o[b] > o[a] ? b : a), I = (a, n) => a.length > 1 ? ` (${f(a[1], n)} – ${f(a[2], n)})` : "";
const M = () => [
  ...Object.entries(D.levels).filter(a => a[0] != "window vs neighbours").map(([k, v]) => [0, k == "scan window" ? T[L].win : nm(k), f(v[0], 2) + "×", I(v, 2), v[1] > 1 ? 2 : 0]),
  ...Object.entries(D.quitting).map(([k, v]) => [1, nm(k), "+" + f(v[0], 0), I(v, 0), v[1] > 0 ? 2 : 0]),
  ...Object.entries(D.clusters).map(([k, v]) => [2, nm(k), f(v[1], 2), " " + f(v[2], 2), v[3] ? 1 : 0]),
  ...Object.keys(D.auc4).map(k => [3, nm(k), f(D.auc4[k], 2), " " + f(D.auc30[k], 2), 0, k == top1(D.auc4) || k == top1(D.auc30) ? T[L].best : T[L].same]),
  ...Object.entries(D.help).map(([k, v]) => [4, nm(k), f(v[0], 1), I(v, 1), 0])];
const CARD = $("card"), home = CARD.parentNode;
const mark = v => `<svg viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${["M6 6l10 10M16 6L6 16", "M5 11h12", "M4 12l5 5L18 6"][v]}"/></svg>`;
const verdict = m => m[5] || T[L].lk[2 - m[4]];
function methods() {
  home.append(CARD); const t = T[L], m = M(); $("lk").innerHTML = ["--go", "--gold", "--edge"].map((c, i) => `<span><i style="background:var(${c})"></i>${t.lk[i]}</span>`).join("");
  $("trays").innerHTML = t.g.map((g, j) => `<div class="tray"><h3>${g}</h3><div class="tiles">${m.map((x, i) => x[0] == j ? `<button type="button" class="tile ${["", "mid", "yes"][x[4]]}" data-t="${i}" aria-pressed="${i == tile}">${mark(x[4])}${x[1]}</button>` : "").join("")}</div></div>`).join("");
  $("table").innerHTML = `<table><thead><tr>${t.cols.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${m.map(x => `<tr><td>${t.g[x[0]]}</td><td>${x[1]}</td><td>${x[2]}${x[0] == 2 || x[0] == 3 ? " /" : ""}${x[3]}</td><td>${verdict(x)}</td></tr>`).join("")}</tbody></table>`; result(m);
}
function result(m) { const nr = matchMedia("(max-width:980px)").matches; (nr ? $("trays").querySelector(`[data-t="${tile}"]`).closest(".tray") : home).append(CARD);
  const x = m[tile], t = T[L], two = x[0] == 2 || x[0] == 3; CARD.innerHTML = `<div class="f" style="font-size:25px">${x[1]}</div><div class="q" style="color:var(--ink)">${x[2]}</div><p style="margin-top:4px">${t.un[x[0]]}${two ? x[3] + "." : x[3] ? `. ${t.ci}: ${x[3].trim().slice(1, -1)}.` : "."}</p><p><b>${verdict(x)}.</b> ${t.tail[x[0]]}</p>`; }
$("trays").addEventListener("click", e => { const b = e.target.closest("[data-t]"); if (!b) return; tile = +b.dataset.t; for (const q of $("trays").querySelectorAll(".tile")) q.setAttribute("aria-pressed", q == b); result(M()); });

/* the archipelago: eight islands, one finding each; the address (#1 … #8) decides which one is open */
const btn = (x, y, r, v, n = "") => `<circle cx="${x}" cy="${y + 3}" r="${r}" fill="#1d2b5c" opacity=".45"/><circle cx="${x}" cy="${y}" r="${r}" fill="${ramp(v)}" stroke="#fff" stroke-width="2"/><text x="${x}" y="${y + 5}" class="num" fill="${v > .45 ? "#fff" : "#1d2b5c"}">${n}</text>`;
const sq = (x, y, c, s = 17) => `<rect x="${x}" y="${y + 3}" width="${s}" height="${s}" rx="4" fill="#1d2b5c" opacity=".4"/><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="4" fill="${c}"/>`;
const heart = (x, k, c) => `<path transform="translate(${x} 34) scale(${k})" d="M20 36C6 26 2 18 2 12a9 9 0 0 1 18-3 9 9 0 0 1 18 3c0 6-4 14-18 24z" fill="${c}" stroke="#fff" stroke-width="2"/>`;
const THING = [
  () => btn(42, 66, 16, .2, 13) + btn(118, 66, 16, .2, 21) + btn(80, 58, 23, 1, 17),
  () => `<path d="M22 84C40 84 40 36 58 36S76 70 88 70 98 50 110 50s14 34 32 34z" fill="var(--grass-side)"/>` + btn(58, 30, 14, .8, 14) + btn(110, 44, 14, 1, 17),
  () => heart(28, 1.15, "var(--r3)") + heart(84, 1.15, "#1d2b5c") + `<path d="M107 41l-6 12 10 6-7 14" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`,
  () => `<path d="M69 22h22v16l18 34q4 14-10 14H61q-14 0-10-14l18-34z" fill="#fff" stroke="#1d2b5c" stroke-width="4" stroke-linejoin="round"/><path d="M60 60h40l7 13q3 9-7 9H60q-10 0-7-9z" fill="#2f6fd6"/><rect x="65" y="14" width="30" height="11" rx="4" fill="#d99700"/><text x="80" y="78" class="num" fill="#fff" style="font-size:17px">+3</text>`,
  () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => sq(42 + i % 4 * 20, 24 + (i / 4 | 0) * 20, [0, 1, 4, 5, 8].includes(i) ? "#2f6fd6" : ["#ffc936", "#f4689a", "#fff"][i % 3])).join(""),
  () => pawn$(46, 54, 17, "#fff") + pawn$(114, 54, 17, "var(--r3)") + pawn$(80, 50, 23, "#1d2b5c"),
  () => sq(38, 36, "#23823b", 25) + sq(68, 24, "#ffc936", 25) + sq(98, 36, "#fff", 25) + sq(53, 60, "#fff", 25) + sq(83, 60, "#23823b", 25) + `<path d="M44 49l5 5 9-10M74 37h13M105 43l11 11M116 43l-11 11M60 67l11 11M71 67L60 78M89 73l5 5 9-10" fill="none" stroke="#1d2b5c" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  () => `<path d="M80 34q-20-13-44-7v54q24-6 44 7 20-13 44-7V27q-24-6-44 7z" fill="#fff" stroke="#1d2b5c" stroke-width="4" stroke-linejoin="round"/><path d="M80 34v54M46 41q12-2 24 3M46 54q12-2 24 3M114 41q-12-2-24 3M114 54q-12-2-24 3" fill="none" stroke="#1d2b5c" stroke-width="3" stroke-linecap="round"/>`];
const isle = i => `<svg viewBox="0 0 160 122" aria-hidden="true"><ellipse cx="80" cy="90" rx="78" ry="30" fill="var(--sand)"/><ellipse cx="80" cy="88" rx="68" ry="25" fill="var(--grass-side)"/><ellipse cx="80" cy="81" rx="68" ry="25" fill="var(--grass)"/>${THING[i]()}</svg>`;
const seen = new Set();
function world() {
  const t = T[L]; $("isles").innerHTML = t.go.map((g, i) => `<li class="i${i + 1}${seen.has(i + 1) ? " seen" : ""}"><a href="#${i + 1}">${isle(i)}<span class="sign"><small>${i + 1}. ${t.w[i]}</small>${g}</span></a></li>`).join("");
  route();
}
function route() { /* a dotted boat route joins the islands in reading order */
  const o = $("isles").getBoundingClientRect(), c = [...$("isles").querySelectorAll("svg")].map(s => { const r = s.getBoundingClientRect(); return [r.x - o.x + r.width / 2, r.y - o.y + r.height * .72]; });
  $("boat").setAttribute("viewBox", `0 0 ${o.width} ${o.height}`); $("boat").innerHTML = `<path d="${c.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = c[i - 1], bow = Math.abs(y - b) < 40 ? 34 : 0; return `C${a + (x - a) * .35} ${b + bow + (y - b) * .35} ${a + (x - a) * .65} ${b + bow + (y - b) * .65} ${x} ${y}`; }).join("")}"/>`;
}
const at = () => { const n = +location.hash.slice(1); return n >= 1 && n <= 8 ? n : 0; };
const DRAW = [world, () => { drawMap(); card(); }, hills, hearts, planner, boards, boards, methods, () => {}];
function open(move) {
  const n = at(), t = T[L]; if (timer && n != 1) stop(); if (n) seen.add(n);
  $("home").hidden = !!n; $("deck").hidden = !n; for (const s of document.querySelectorAll("[data-w]")) s.hidden = +s.dataset.w != n;
  $("dots").innerHTML = t.w.map((w, i) => `<a href="#${i + 1}" title="${w}" aria-label="${i + 1}. ${w}" class="${seen.has(i + 1) ? "seen" : ""}" ${i + 1 == n ? 'aria-current="page"' : ""}>${i + 1}</a>`).join("");
  $("next").href = n < 8 ? `#${n + 1}` : "#"; $("next").innerHTML = n < 8 ? `<small>${t.nxt}</small>${t.w[n]}` : `<small>${t.map0}</small>${t.bk}`;
  document.title = (n ? t.go[n - 1] : t.h1) + " | Sertan Şafak"; DRAW[n]();
  if (move) { scrollTo(0, 0); (n ? document.querySelector(`[data-w="${n}"] h2`) : $("h1")).focus({ preventScroll: true }); }
}
addEventListener("hashchange", () => open(true));

function all() {
  const t = T[L], li = a => a.map(x => `<li>${x}</li>`).join(""); document.documentElement.lang = L; $("lang").textContent = t.lang;
  $("theme").textContent = document.documentElement.dataset.theme == "dark" ? t.light : t.dark;
  for (const e of document.querySelectorAll("[data-i]")) if (typeof t[e.dataset.i] == "string") e.textContent = t[e.dataset.i];
  for (const s of document.querySelectorAll("[data-w]")) { const n = s.dataset.w - 1; s.querySelector("h2").textContent = t.go[n]; s.querySelector(".stage").textContent = `${t.world} ${n + 1}: ${t.w[n]}`; if (L == "tr") s.querySelector(".stage").textContent = `${n + 1}. ada: ${t.w[n]}`; }
  $("play").textContent = timer ? t.stop : t.play; $("plan").innerHTML = t.plan.map(a => `<dt>${a[0]}</dt><dd>${a[1]}</dd>`).join(""); $("care").innerHTML = li(t.care); $("dots").setAttribute("aria-label", t.nav);
  for (const u of [1, 2]) $("v" + u).setAttribute("aria-pressed", u == view);
  open();
}
$("lang").addEventListener("click", () => { L = L == "en" ? "tr" : "en"; all(); });
$("theme").addEventListener("click", () => { const r = document.documentElement, d = r.dataset.theme != "dark"; if (d) r.dataset.theme = "dark"; else delete r.dataset.theme; try { localStorage.setItem("pd-theme", d ? "dark" : "light"); } catch (e) {} all(); });
let lastW = 0; addEventListener("resize", () => { if (innerWidth != lastW) { lastW = innerWidth; DRAW[at()](); } });
document.fonts.ready.then(() => { if (!at()) route(); });
lastW = innerWidth; all();
