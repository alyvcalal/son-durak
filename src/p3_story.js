
/* ===================== 4. HİKÂYELER, DİYALOG AĞAÇLARI (MANTIK/VERİ) =====================
   24 sivil hikâye. Her hikâye: konum, görünüm, geçmiş (bio), yetenek, ilişki başlangıcı, görev adımları,
   yerleştirilen görev eşyaları, giriş düğümü kuralları (bayrağa göre), dallanan düğümler ve
   ateş başı (dertleşme) satırları.
   Seçenek: [metin, sonraki düğüm, etkiler(fx), gereksinim(req)]
   fx: rel, give, take, flag, join, leave, job, hostile, heal, healNpc, warm, morale, toast, ev, timer, ending, cd
   req: item{id:n}, rel, flag, noFlag — eşya/ilişki eksikse seçenek görünür ama pasiftir.
   look: c=mont rengi, hat: 0 yok · 1 bere · 2 kapüşon · 3 kasket · 4 başörtüsü · 5 takke, beard, old, small, hair */
const STORIES = [
  { id: 'baba', name: 'Murat Aydın', role: 'OYUNCAK İÇİN DÖNEN BABA', look: { c: 0x6a4a3a, hat: 1, beard: 1, hair: 0x2a2018 }, armed: 'axe', joinable: true, skill: 'guard', rel: 0,
    bio: 'Salgın gecesi karısını ve 6 yaşındaki kızı Elif\'i tahliye otobüsüne bindirdi. Elif\'in oyuncak tavşanı için eve döndü; kapılar kapandı, otobüs onsuz gitti. İki gündür Lale Apartmanı\'nda, merdivendeki enfektelerden dolayı mahsur.',
    likes: { konserve: 6, cay: 8, cikolata: 9 }, loc: { b: 'lale', f: 2, r: 1 },
    quest: { title: 'PAMUK', steps: [['murat_ask', 'Murat\'ın kızının oyuncak tavşanı Pamuk\'u bul — Lale Apartmanı, 3. kat.'], ['item:tavsan', 'Pamuk\'u bul.'], ['murat_toy', 'Pamuk\'u Murat\'a götür.'], ['murat_list', '(İsteğe bağlı) Tahliye otobüsü enkazındaki yolcu listesini Murat\'a göster.']] },
    plant: [{ item: 'tavsan', b: 'lale', f: 2 }],
    entry: [['murat_toy', 'after'], ['murat_ask', 'waiting'], ['met_murat', 'again']],
    camp: ["Elif her gece 'Bir masal daha baba' derdi. Ben de hep aynı masalı anlatırdım: otobüsle denize giden tavşanı.", "Kapı kapandığında elimi cama dayadım. Elif de elini dayadı. Camın iki yanında... Her gece o anı görüyorum.", "Bazen düşünüyorum: Pamuk için dönmeseydim? Ama dönmeseydim onun gözlerine bir daha bakamazdım."],
    n: {
      start: { t: "Kim var orada?! ...Sen insansın. Şükürler olsun. Merdivende üç tane var, iki gündür buradan inemiyorum.", o: [["Neden buraya döndün?", 'why', { flag: 'met_murat' }], ["Aşağısı temiz sayılır, gidebilirsin.", 'free', { flag: 'met_murat', rel: 3 }]] },
      free: { t: "Gidemem. Dönmemin sebebi hâlâ burada bir yerde.", o: [["Anlat.", 'why']] },
      why: { t: "Salgın gecesi tahliye otobüsleri geldi. Elif'i ve annesini bindirdim. Otobüs kalkarken Elif ağlamaya başladı: 'Pamuk evde kaldı baba!' Oyuncak tavşanı... 'Getiririm' dedim. Döndüm. Kapı kapandı, otobüs gitti.", o: [["Pamuk'u bulursam?", 'deal'], ["Bir oyuncak için mi? Bu delilik.", 'harsh', { rel: -8 }]] },
      harsh: { t: "Delilik mi? Belki. Ama kızıma verdiğim son söz o. Senin hiç tutamadığın bir sözün olmadı mı?", o: [["Haklısın. Bulmaya çalışırım.", 'deal', { rel: 6 }], ["Kendi derdim yeter.", 'end', { rel: -4 }]] },
      deal: { t: "Dairemiz bu katta, koridorun öbür ucunda. Dolapları, yatağın altını ara. Pembe kurdeleli, bir kulağı dikilmiş... Ben yaklaşamıyorum. Kapının önünde biri vardı. Eskiden komşumdu.", o: [["Bulacağım.", 'end', { flag: 'murat_ask', toast: 'GÖREV: PAMUK' }]] },
      again: { t: "Döndün. Pamuk'u aramaya niyetin var mı?", o: [["Evet, arayacağım.", 'deal'], ["Şimdi değil.", 'end']] },
      waiting: { t: "Buldun mu? ...Elif onsuz uyuyamazdı.", o: [["İşte Pamuk.", 'toy', { take: { tavsan: 1 }, flag: 'murat_toy', rel: 30, morale: 8 }, { item: { tavsan: 1 } }], ["Henüz değil.", 'end']] },
      toy: { t: "*tavşanı göğsüne bastırıyor* Kokusu hâlâ onun gibi... Teşekkür ederim. Artık nereye gideceğimi biliyorum: o otobüsün gittiği yere. Seninle gelebilir miyim? Baltam var, nöbet tutarım.", o: [["Otobüsümüzde yer var. Gel.", 'join', { join: true }], ["Burada güvendesin, sonra konuşuruz.", 'end']] },
      join: { t: "Söz veriyorum, kimseyi geride bırakmayacağım. Bir daha asla.", o: [["Biliyorum.", 'end']] },
      after: { t: "Pamuk çantamda. Elif'in otobüsünü bulmadan durmayacağım.", o: [
        ["Yolcu listesini buldum.", 'list', { flag: 'murat_list', rel: 15, morale: 12 }, { item: { yolcu_listesi: 1 }, noFlag: 'murat_list' }],
        ["Tahliye otobüsünü gördüm... içi boştu.", 'lie', { flag: 'murat_list', rel: 4 }, { noFlag: 'murat_list' }], ["Sadece uğradım.", 'end']] },
      list: { t: "'AYDIN, Elif (6) — Gölbaşı Kampı, SAĞ'... Sağ! *gülüyor, ağlıyor* Annesi de listede. Biliyor musun, bir haftadır ilk defa nefes alabiliyorum.", o: [["Onları bulacağız.", 'end']] },
      lie: { t: "Boş mu? ...Yani kurtulmuş olabilirler. Bu kadarı bile yeter bana.", o: [["Belki.", 'end']] },
    } },
  { id: 'eczaci', name: 'Hayri Tunç', role: 'YAŞLI ECZACI', look: { c: 0xd6d6cc, hat: 0, old: 1, hair: 0xc8c8c8 }, armed: null, joinable: false, skill: 'medic', rel: 0, hpStart: 40, sick: true,
    bio: 'Kırk yıl Şifa Eczanesi\'nin tezgâhında durdu; gece yarısı kapısını çalan kimseyi geri çevirmedi. Şimdi zatürre. İlaç deposunun anahtarını yağmacılardan saklıyor.',
    likes: { cay: 10, cikolata: 6, sicak_corba: 10 }, loc: { b: 'eczane', f: 0 },
    quest: { title: 'ECZACININ ANAHTARI', steps: [['hayri_ask', 'Hayri Bey için antibiyotik bul (Semt Polikliniği, hemşire odaları).'], ['hayri_cured', 'Antibiyotiği Hayri Bey\'e ver.']] },
    entry: [['hayri_dead', 'dead'], ['hayri_cured', 'after'], ['hayri_robbed', 'robbed'], ['hayri_ask', 'waiting'], ['met_hayri', 'again']],
    camp: ["Eskiden insanlar öksürük şurubu için gece yarısı kapımı çalardı. Hiç kızmadım. Şimdi kapı çalan herkesten korkuyoruz.", "Kızım Leyla büyük şehirde hemşire. Son konuştuğumuzda 'Baba, sakın dışarı çıkma' dedi. Ben de ona aynısını söyledim.", "İlaç dediğin bir umut kutusudur. İnsanlar kutuyu açınca iyileşeceklerine inanırdı. Bazen hap değil, o inanç iyileştirirdi."],
    n: {
      start: { t: "*öksürük* Gel evladım, korkma... Isırık değil bu, zatürre. Kırk yıl bu mahalleye ilaç verdim, şimdi kendime bir kutu bulamıyorum. Ne tuhaf.", o: [["İlaç deposu arkada değil mi?", 'depot', { flag: 'met_hayri' }], ["Size nasıl yardım edebilirim?", 'help', { flag: 'met_hayri', rel: 5 }]] },
      depot: { t: "Depo kilitli. Anahtar bende. İlaçlar kimin eline geçeceği bilinmeden dağıtılmaz. Yağmacılar ilk gün rafları boşalttı; ağrı kesicileri şekerleme gibi yediler.", o: [["Anahtarı ver, yoksa zorla alırım.", 'threat'], ["Size antibiyotik getirsem?", 'help']] },
      threat: { t: "*sana uzun uzun bakıyor* Al. Boynumda. Kırk yıl kimseye kapı kapatmadım, son günümde de kapatmayacağım. Ama şunu bil: Bu anahtarla bir hayat kurtarmazsan, iki hayat almış olursun.", o: [["*Anahtarı al*", 'end', { give: { depo_anahtari: 1 }, flag: ['depo', 'hayri_robbed'], rel: -60, morale: -15, timer: { sec: 240, ev: 'hayriDies' } }], ["Hayır... Antibiyotik getireceğim.", 'help', { rel: 4 }]] },
      help: { t: "Polikliniğin hemşire odalarında antibiyotik olmalı... Gülay Hanım hâlâ oradaysa ona da sorabilirsin. Ama dikkat et, orası düştü.", o: [["Getireceğim.", 'end', { flag: 'hayri_ask', toast: 'GÖREV: ECZACININ ANAHTARI' }]] },
      again: { t: "*nefesi hırıltılı* Yine sen... Hoş geldin evladım.", o: [["Size antibiyotik getireceğim.", 'help'], ["Anahtar nerede?", 'depot']] },
      waiting: { t: "*hırıltı* Buldun mu evladım?", o: [["Antibiyotik burada.", 'cured', { take: { antibiyotik: 1 }, flag: ['hayri_cured', 'depo'], rel: 45, healNpc: 60, give: { depo_anahtari: 1 }, morale: 10 }, { item: { antibiyotik: 1 } }], ["Henüz yok.", 'end']] },
      cured: { t: "Allah razı olsun... Al bu anahtarı. Depoda ilaç, bandaj, bir kutu kalp ilacı... bir de yarım kutu bebek maması var. Onu kendine harcama; ihtiyacı olan birine ver. Lale Apartmanı'nda Esra diye bir genç kadın vardı, bebeğiyle.", o: [["Söz.", 'after2']] },
      after2: { t: "Bir şey daha: Bana bir köşe verirsen yanında gelirim. Yaşlıyım ama yarayı sarmayı, ateşi düşürmeyi bilirim.", o: [["Otobüsümüzde yeriniz hazır.", 'join', { join: true }], ["Burada dinlenin.", 'end']] },
      join: { t: "Önce şu öksürük geçsin... şaka şaka. Hadi bakalım.", o: [["Hadi.", 'end']] },
      after: { t: "Nasılsın evladım? Bir yaran varsa bakayım.", o: [["Yaramı sar. (Can +25)", 'heal', { heal: 25, cd: 'heal' }], ["İyiyim.", 'end']] },
      heal: { t: "Kıpırdama. Böyle... Kırk yıldır aynı şeyi söylerim: Yaranı temiz tut.", o: [["Sağ olun.", 'end']] },
      robbed: { t: "*gözlerini açmıyor* Anahtar... sende. Bir hayat kurtardın mı evladım?", o: [["Kurtaracağım. Size de antibiyotik getirdim.", 'cured', { take: { antibiyotik: 1 }, flag: 'hayri_cured', rel: 70, healNpc: 60, morale: 18 }, { item: { antibiyotik: 1 } }], ["...", 'end']] },
      dead: { t: "...", o: [] },
    } },
  { id: 'tamirci', name: 'Kemal Usta', role: 'DIŞLANMIŞ TAMİRCİ', look: { c: 0x3d4a5a, hat: 3, beard: 1, hair: 0x2a2a2a }, armed: 'axe', held: 'welder', joinable: true, skill: 'mechanic', rel: -30,
    bio: 'Babasından kalma oto sanayi dükkânının ustası. Cemil\'in grubundaydı; kolundaki köpek ısırığını "ısırık" sanıp onu kapı dışarı ettiler. O günden beri kimseye güvenmiyor.',
    likes: { konserve: 6, cay: 7, pismis_et: 10 }, loc: { b: 'sanayi', f: 0 },
    quest: { title: 'DIŞLANAN USTA', steps: [['kemal_food', 'Kemal Usta\'ya yiyecek götür, silahını indirerek konuş.'], ['kemal_trust', 'Ona güvendiğini göster.']] },
    entry: [['kemal_trust', 'after'], ['kemal_food', 'trust'], ['met_kemal', 'again']],
    camp: ["Babamın dükkânıydı orası. On iki yaşında ilk bujimi değiştirdim. Şimdi o dükkânda tek başıma sekiz gün geçirdim.", "Cemil'in grubunda bir çocuk vardı, Mert. Beni kapı dışarı ederken ağlıyordu. Bir tek o ağladı.", "Motor kalbe benzer. Arıza yaparken önce öksürür, sonra susar. İnsanlar da öyle."],
    n: {
      start: { t: "Dur orada! Bir adım daha atarsan bu İngiliz anahtarı kafana iner. Ne istiyorsun?", o: [["Sadece konuşmak istiyorum. *Baltayı indir*", 'talk', { flag: 'met_kemal', rel: 8 }], ["Atölyendeki aletleri.", 'tools', { flag: 'met_kemal', rel: -8 }]] },
      tools: { t: "Hah! Herkes aynı. Önce aletler, sonra adam kapı dışarı. Git buradan.", o: [["Yanlış anladın. Konuşalım.", 'talk', { rel: 4 }], ["Peki.", 'end']] },
      talk: { t: "Konuşmak... Son konuştuğum insanlar beni kapının önüne attı. Sekiz kişiydik, Cemil'in benzinliğinde. Kolumdaki yarayı gördüler, 'Isırık' dediler. Köpek ısırığıydı, yemin ederim! Kimse dinlemedi.", o: [["Kolunu görebilir miyim?", 'arm', { rel: 5 }], ["Sana inanıyorum.", 'arm', { rel: 8 }]] },
      arm: { t: "*kolunu gösteriyor — iyileşmiş, küçük ve yuvarlak diş izleri* İki haftalık. Isırılsaydım şimdiye çoktan... Neyse. Aç mısın diye sormayacağım çünkü ben açım.", o: [
        ["Al, konserve.", 'fed', { take: { konserve: 1 }, flag: 'kemal_food', rel: 12 }, { item: { konserve: 1 } }], ["Kraker var.", 'fed', { take: { kraker: 1 }, flag: 'kemal_food', rel: 8 }, { item: { kraker: 1 } }], ["Bende de yok.", 'end']] },
      fed: { t: "*hızla yiyor* ...Sağ ol. Bak, ben insanlara güvenmiyorum artık. Sen de bana güvenmiyorsun. Bunu nasıl aşarız?", o: [["Sırtımı sana dönüyorum. *Arkanı dön*", 'turn', { flag: 'kemal_trust', rel: 30, morale: 4 }], ["Güven zamanla gelir.", 'slow', { rel: 4 }]] },
      trust: { t: "Yine geldin. Söyle bakalım, bana sırtını dönebilir misin?", o: [["*Arkanı dön*", 'turn', { flag: 'kemal_trust', rel: 30, morale: 4 }], ["Henüz değil.", 'end']] },
      slow: { t: "Zaman mı? Zamanımız yok. Ama haklısın.", o: [["...", 'end']] },
      turn: { t: "*uzun bir sessizlik, sonra anahtarın yere bırakılma sesi* ...Tamam. Tamam. Sen onlardan değilsin. Bak, şu masada bir kaynak makinesi var, maskesiyle. Bir otobüsün varmış diye duydum. O otobüsü tanka çeviririz. Beni de alırsan.", o: [["Gel Usta, otobüs seni bekliyor.", 'join', { join: true, give: { kaynak: 1, hurda: 3 } }], ["Kaynak makinesini ver, sonra düşünürüz.", 'give', { give: { kaynak: 1 }, rel: -5 }]] },
      give: { t: "Al. Ama ustası olmadan plakalar eğri durur, bilesin.", o: [["Biliyorum.", 'end']] },
      join: { t: "Hadi. Motoru dinleyince anlarım ne derdi var. İnsanları dinlemekten iyidir.", o: [["Hadi.", 'end']] },
      after: { t: "Ne lazım? Motor mu, zırh mı?", o: [["Zırh kaynaklamayı anlat.", 'tip'], ["Elinde hurda var mı?", 'scrap', { give: { hurda: 2 }, cd: 'scrap' }], ["Hiç.", 'end']] },
      tip: { t: "Kaynak makinesi ve 3 parça hurda metal. Aracın yanına git, kaynakla. Plaka arttıkça araç ağırlaşır ama zombi geçemez. Dörtten fazlası tekerlekleri yer. Hurdayı enkazlardan sökersin, baltanla.", o: [["Anladım.", 'end']] },
      scrap: { t: "Al, iki parça. Kenarlarına dikkat et, keser.", o: [["Sağ ol.", 'end']] },
      again: { t: "Yine mi sen? Söyle derdini.", o: [["Konuşmak istiyorum.", 'talk']] },
    } },
  { id: 'kacak', name: 'Selin Kara', role: '"HEMŞİREYİM" DİYEN KAÇAK', look: { c: 0x8a3a3a, hat: 2, hair: 0x3a2418 }, armed: 'pistol', joinable: true, skill: 'scavenger', rel: 10,
    bio: 'Hemşire olduğunu söylüyor. Aslında Kasap Cemil\'in grubundan kaçtı: Ateşler içindeki kardeşine ilaç verilmeyince grubun ilaç ve benzinini çaldı. Kardeşi yine de öldü. Cemil\'in adamları onu arıyor.',
    likes: { cikolata: 9, ilk_yardim: 8, cay: 6 }, loc: { b: 'market', f: 0 },
    quest: { title: 'KAÇAK', steps: [['selin_join', 'Selin otobüse binmek istiyor.'], ['selin_truth', 'Selin\'in gerçeğini öğren.'], ['selin_resolved', 'Cemil\'in adamlarıyla yüzleş.']] },
    onJoin: { sec: 260, ev: 'selinHunt', once: 'selin_hunt_set' },
    entry: [['selin_truth', 'truth_after'], ['selin_join', 'partyTalk'], ['met_selin', 'again']],
    camp: ["Kardeşim Cem on dört yaşındaydı. Ateşi kırk derece. Cemil 'İlaç savaşanlar için' dedi. Ben de gece çaldım. Geç kaldım.", "Bana hemşire misin diye sorduğunda neden doğruyu söyleyemedim biliyor musun? Bir hırsıza kimse kapı açmaz.", "Bazen gece çantamı tutarak uyuyorum. Kaçmaya hazır. Bu alışkanlığı hiç bırakamayacağım galiba."],
    n: {
      start: { t: "Sakin ol, sakin! Ben... hemşireyim. Hastaneden kaçtım, tek başımayım. Otobüsün olduğunu duydum. Beni de al, ne istersen yaparım. Yaralarınızı sararım.", o: [["Hangi hastanede çalıştın?", 'probe', { flag: 'met_selin' }], ["Tamam, gel.", 'join', { flag: ['met_selin', 'selin_join'], join: true }]] },
      probe: { t: "Ş-şehir hastanesi. Acil servis. ...Neden soruyorsun?", o: [["Ellerin titriyor. Hemşire değilsin, değil mi?", 'caught', { rel: -2 }], ["Önemli değil, gel.", 'join', { flag: 'selin_join', join: true }]] },
      caught: { t: "*susuyor, sonra* ...Hayır. Değilim. Cemil'in grubundaydım. Çantalarını çaldım: ilaç ve benzin. Kardeşim ateşler içindeydi, ilaç vermediler. Kardeşim yine de öldü. Şimdi beni arıyorlar.", o: [["Doğruyu söylediğin için teşekkürler. Gel.", 'join_truth', { flag: ['selin_join', 'selin_truth'], join: true, rel: 20 }], ["Peşindekileri bana getirme.", 'end', { rel: -10, flag: 'selin_truth' }]] },
      join: { t: "Teşekkür ederim. Pişman olmayacaksın.", o: [["Göreceğiz.", 'end']] },
      join_truth: { t: "Kimse beni bunu bilerek yanına almamıştı. Gelirlerse... kaçmayacağım. Söz.", o: [["Biliyorum.", 'end']] },
      partyTalk: { t: "Bir şey mi var? Bana öyle bakma.", o: [["Cemil'in adamları seni soruyor.", 'confess', {}, { flag: 'iz_seen' }], ["Hemşireliği nerede öğrendin?", 'confess'], ["Yok bir şey.", 'end']] },
      confess: { t: "...Biliyordum. Yalan söyledim. Hemşire değilim, onların hırsızıyım. Kardeşim için çaldım. Ne yaparsan yap, ama bana bir şans ver.", o: [["Seni onlara vermeyeceğim.", 'end', { rel: 25, flag: 'selin_truth' }], ["Kendi başının çaresine bak.", 'end', { leave: true, rel: -30, flag: 'selin_truth' }]] },
      truth_after: { t: "Hâlâ buradayım. Hâlâ bana güveniyorsun. Bunu bir gün ödeyeceğim.", o: [["Ödemene gerek yok.", 'end']] },
      again: { t: "Fikrini değiştirdin mi? Beni de götür.", o: [["Gel.", 'join', { flag: 'selin_join', join: true }], ["Hayır.", 'end']] },
    } },
  { id: 'ogretmen', name: 'Nermin Aksoy', role: 'HAYATA KÜSMÜŞ ÖĞRETMEN', look: { c: 0x4a5a6a, hat: 0, old: 1, hair: 0x9a9088 }, armed: null, held: 'book', joinable: true, skill: 'teacher', rel: 0, sit: true,
    bio: 'Otuz bir yıl Cumhuriyet İlkokulu\'nda öğretmenlik yaptı. Eşi Kadir karantinada, kapının önünde öldü. Sınıfındaki yirmi üç çocuğun akıbetini bilmiyor. Sönmüş sobanın başında, sınıfını terk etmeyi reddediyor.',
    likes: { kitap: 14, cay: 10, odun: 6 }, loc: { b: 'okul', f: 1, r: 2 },
    quest: { title: 'KÜSKÜN ÖĞRETMEN', steps: [['nermin_wood', 'Nermin Öğretmen\'in sobası için 2 odun getir.'], ['nermin_hope', 'Ona yaşamak için bir sebep ver — okulda bir öğrencinin resmini bul ya da Deniz\'i getir.']] },
    plant: [{ item: 'resim', b: 'okul', f: 0 }],
    entry: [['nermin_hope', 'after'], ['nermin_wood', 'talk2'], ['met_nermin', 'again']],
    camp: ["Kadir her sabah bana çay demlerdi. Ben de sınıfa giderken termosu alırdım. Termos hâlâ çantamda. Boş.", "Çocuklara hep 'Okuyun, okuyan insan yalnız kalmaz' derdim. Bunu kendime söylemeyi unutmuşum.", "Bir gün bu otobüs de bir okul olacak, görürsün. Tahtaya ilk ne yazacağımı biliyorum: Bugün, hayattayız."],
    n: {
      start: { t: "Zil çalmıyor artık. Fark ettin mi? Otuz bir yıl bu okulun zilini duydum. Şimdi sadece rüzgâr... Otur istersen. Sıralar soğuk ama.", o: [["Burada ne yapıyorsunuz, öğretmenim?", 'why', { flag: 'met_nermin' }], ["Sizi buradan götürebilirim.", 'refuse', { flag: 'met_nermin' }]] },
      refuse: { t: "Nereye? Eşim Kadir karantinada öldü, kapının önünde, ben camdan bakarken. Sınıfımdaki yirmi üç çocuktan hiçbirinin akıbetini bilmiyorum. Gidecek yer kalmadı evladım.", o: [["Yine de yaşamaya değer.", 'why', { rel: 3 }]] },
      why: { t: "Ben burada öğretmenim. Bir öğretmen sınıfını terk etmez. *soba sönmüş, elleri titriyor* Soba da söndü. Odun kalmadı.", o: [["Size odun getireyim.", 'end', { flag: 'nermin_ask', toast: 'GÖREV: KÜSKÜN ÖĞRETMEN' }], ["Al, iki odun.", 'wood', { take: { odun: 2 }, flag: ['nermin_ask', 'nermin_wood'], rel: 15, healNpc: 20 }, { item: { odun: 2 } }]] },
      again: { t: "Yine sen. Soba hâlâ soğuk.", o: [["Al, iki odun.", 'wood', { take: { odun: 2 }, flag: ['nermin_ask', 'nermin_wood'], rel: 15, healNpc: 20 }, { item: { odun: 2 } }], ["Neden gitmiyorsunuz?", 'refuse']] },
      wood: { t: "*sobayı yakıyor, ellerini ısıtıyor* Sağ ol. Ellerim bir haftadır ilk defa ısınıyor. Ama yüreğim... onu odun ısıtmaz.", o: [
        ["Size bir şey getirdim. Bir resim.", 'drawing', { take: { resim: 1 }, flag: 'nermin_hope', rel: 30, morale: 10 }, { item: { resim: 1 } }],
        ["Deniz Demir bizimle. Ablasıyla birlikte.", 'kids', { flag: 'nermin_hope', rel: 30, morale: 8 }, { flag: 'deniz_party' }], ["Biraz dinlenin.", 'end']] },
      talk2: { t: "Soba yanıyor ama içim hâlâ üşüyor.", o: [
        ["Size bir şey getirdim. Bir resim.", 'drawing', { take: { resim: 1 }, flag: 'nermin_hope', rel: 30, morale: 10 }, { item: { resim: 1 } }],
        ["Deniz Demir bizimle. Ablasıyla birlikte.", 'kids', { flag: 'nermin_hope', rel: 30, morale: 8 }, { flag: 'deniz_party' }], ["Sonra gelirim.", 'end']] },
      drawing: { t: "*resme uzun uzun bakıyor* Deniz... Deniz Demir. En arka sırada otururdu, hep otobüs çizerdi. 'Öğretmenim, büyüyünce şoför olacağım, herkesi denize götüreceğim.' Yaşıyor mu? ...Bunu bilmeden ölemem artık. Seninle geleyim.", o: [["Gelin, öğretmenim.", 'join', { join: true }]] },
      kids: { t: "Deniz mi? Benim Deniz'im mi? *ayağa kalkıyor* Götür beni ona. Hemen.", o: [["Gelin.", 'join', { join: true }]] },
      join: { t: "Çantamda iki kitap var. Akşamları ateş başında okuruz. Bir öğretmen sınıfını terk etmez demiştim; sınıfım artık o otobüs.", o: [["Hoş geldiniz.", 'end']] },
      after: { t: "Akşam ders var: Okuma saati. Gelirsin değil mi?", o: [["Bir kitap önerin.", 'book', { give: { kitap: 1 }, cd: 'book' }], ["Sonra.", 'end']] },
      book: { t: "Al. Kenarına not düştüm. Okurken yalnız olmadığını hissedersin.", o: [["Teşekkürler.", 'end']] },
    } },
  { id: 'ayse', name: 'Ayşe Demir', role: 'ZORBALARDAN KAÇAN ABLA (14)', look: { c: 0x5a6a4a, hat: 2, small: 0.86, hair: 0x2a1a12 }, armed: null, joinable: false, child: true, rel: -20,
    bio: 'On dört yaşında. Annesi Cemil\'in kampında hastalıktan öldü; Cemil "Çocuklar iş görmez" deyince kardeşi Deniz\'i alıp kaçtı. Kimseye güvenmiyor, kardeşinin elini uykusunda bile bırakmıyor.',
    likes: { cikolata: 14, konserve: 8, recel: 10 }, loc: { b: 'okul', f: 0, r: 3 },
    quest: { title: 'İKİ KARDEŞ', steps: [['kids_food', 'Ayşe ile Deniz açlar. Yiyecek götür.'], ['kids_trust', 'Söz ver ve sözünün arkasında dur.'], ['deniz_party', 'Kardeşleri otobüse al.']] },
    entry: [['deniz_party', 'after'], ['kids_food', 'trust'], ['met_kids', 'again']],
    camp: ["Annem ölmeden önce 'Deniz'in elini bırakma' dedi. Bırakmadım. Uykumda bile tutuyorum.", "Okulda en sevdiğim ders resimdi. Şimdi tek çizdiğim şey kaçış yolları.", "Bazen on dört yaşında olduğumu unutuyorum. Galiba artık değilim."],
    n: {
      start: { t: "Bir adım daha yaklaşırsan bağırırım! Bağırırsam onlar gelir, biliyorsun. *arkasında küçük bir çocuk saklanıyor*", o: [["Size zarar vermeyeceğim.", 'calm', { flag: 'met_kids', rel: 5 }], ["Cemil'in yanından mı kaçtınız?", 'cemil', { flag: 'met_kids', rel: -5 }]] },
      cemil: { t: "*irkiliyor* Onu nereden tanıyorsun? Onlardan mısın? Deniz, arkama geç!", o: [["Hayır. Ben de ondan uzak duruyorum.", 'calm', { rel: 6 }]] },
      calm: { t: "...Ben Ayşe. Bu Deniz, kardeşim. Annemiz Cemil'in kampında öldü, hastaydı. Cemil 'Çocuklar iş görmez, yiyecek de hak etmez' dedi. Biz de kaçtık. İki gündür bir şey yemedik.", o: [
        ["Al, iki konserve.", 'fed', { take: { konserve: 2 }, flag: 'kids_food', rel: 22 }, { item: { konserve: 2 } }], ["Al, çikolata ve kraker.", 'fed', { take: { cikolata: 1, kraker: 1 }, flag: 'kids_food', rel: 22 }, { item: { cikolata: 1, kraker: 1 } }],
        ["Yiyecek bulup döneceğim.", 'end', { toast: 'GÖREV: İKİ KARDEŞ' }]] },
      fed: { t: "*önce Deniz'e veriyor, kendisi sonra yiyor* ...Teşekkürler. Deniz, teşekkür et. — Ama nereden bileyim, belki sen de bizi Cemil'e satarsın. Selin abla da bizi bırakmıştı.", o: [["Sana söz veriyorum: kimse sizi satmayacak. Otobüsümde yeriniz var.", 'trustq'], ["Haklısın, güvenmek zor. Zamanla.", 'end', { rel: 5 }]] },
      trust: { t: "Yine geldin. Deniz seni sordu. 'O amca otobüslü' diyor.", o: [["Sizi otobüse götürmek istiyorum.", 'trustq']] },
      trustq: { t: "Söz mü? Gerçek söz? Annem 'Söz veren adama bak; gözünü kaçırıyorsa yalan söylüyordur' derdi. *gözlerine bakıyor*", o: [["*Gözünü kaçırmadan* Söz.", 'joined', { flag: ['kids_trust', 'deniz_party'], ev: 'kidsJoin', rel: 25, morale: 8 }, { rel: 15 }], ["*Gözlerini kaçırırsın*", 'end', { rel: -15 }]] },
      joined: { t: "Tamam. Deniz, eşyalarını topla. ...Bir şey daha: Deniz'in öğretmeni bu okuldaydı. Nermin Hoca. Yukarıda mı bilmiyorum, oraya çıkmaya korktuk.", o: [["Ona bakarım.", 'end']] },
      after: { t: "Deniz uyudu. İlk defa ağlamadan uyudu.", o: [["Sen de dinlen Ayşe.", 'end', { rel: 2, cd: 'rest' }]] },
      again: { t: "Yine sen. Yiyecek getirdin mi?", o: [
        ["Al, iki konserve.", 'fed', { take: { konserve: 2 }, flag: 'kids_food', rel: 22 }, { item: { konserve: 2 } }], ["Al, çikolata ve kraker.", 'fed', { take: { cikolata: 1, kraker: 1 }, flag: 'kids_food', rel: 22 }, { item: { cikolata: 1, kraker: 1 } }], ["Henüz değil.", 'end']] },
    } },
  { id: 'deniz', name: 'Deniz Demir', role: 'KÜÇÜK KARDEŞ (9)', look: { c: 0xd8a040, hat: 1, small: 0.7, hair: 0x2a1a12 }, armed: null, joinable: false, child: true, rel: 10,
    bio: 'Dokuz yaşında. Büyüyünce şoför olup herkesi denize götürmek istiyor. Nermin Öğretmen\'in en arka sıradaki öğrencisi; defterinin her sayfasında bir otobüs var. Kaçarken resim defterini ve boyalarını sınıfında bıraktı.',
    likes: { cikolata: 16, recel: 12, boya: 20 }, loc: { b: 'okul', f: 0, r: 3 },
    quest: { title: 'OTOBÜS DEFTERİ', steps: [['deniz_ask', 'Deniz\'in resim defteri okulda, 3. kattaki sınıfında kaldı.'], ['item:defter', 'Cumhuriyet İlkokulu 3. kat: Resim defterini bul.'], ['deniz_done', 'Defteri Deniz\'e götür.'], ['deniz_boya', '(İsteğe bağlı) Okuldan mum boyaları da bul, Deniz otobüse resim yapsın.']] },
    plant: [{ item: 'defter', b: 'okul', f: 2 }, { item: 'boya', b: 'okul', f: 1 }],
    entry: [['deniz_boya', 'painted'], ['deniz_done', 'after'], ['deniz_ask', 'waiting'], ['deniz_party', 'talk']],
    camp: ["Nermin öğretmenim bana hep yıldız verirdi. Otobüs resimlerim için.", "Ablam gece uyumuyor, biliyorum. Ben uyuyormuş gibi yapıyorum ki o rahat etsin.", "Bir gün denize gideriz değil mi? Otobüsle?", "Defterime herkesi çizdim. Sen en öndesin, direksiyonda."],
    n: {
      start: { t: "Senin otobüsün mü var? Gerçek otobüs mü? Ben büyüyünce şoför olacağım! ...Ama defterim sınıfta kaldı. Bütün otobüslerim orada.", o: [["Hangi defter?", 'book'], ["Ablana sor bakalım.", 'end']] },
      talk: { t: "Ablam diyor ki artık çocuk değilmişim. Ama defterim sınıfta kaldı... Çocuk değilsem neden hâlâ onu düşünüyorum?", o: [["Anlat, ne defteri?", 'book'], ["Sonra konuşuruz.", 'end']] },
      book: { t: "Resim defterim! Kapağında yıldızlar var. Üçüncü kattaki sınıfımızda, en arka sıradaki sırada. Kaçarken bıraktım. Orada şimdi... onlar var mı?", o: [["Ben getiririm. Sen burada kal.", 'end', { flag: 'deniz_ask', rel: 8, toast: 'GÖREV: OTOBÜS DEFTERİ' }], ["Çok tehlikeli, Deniz.", 'end', { rel: -4 }]] },
      waiting: { t: "Defterimi buldun mu? Kapağında yıldızlar vardı!", o: [["İşte defterin.", 'gave', { take: { defter: 1 }, flag: 'deniz_done', rel: 30, morale: 12 }, { item: { defter: 1 } }], ["Henüz bulamadım.", 'end']] },
      gave: { t: "*sayfaları hızla çeviriyor* Hepsi burada! Bak — bu Mavi Gelin! Bunu sana yaptım. *bir sayfayı dikkatle koparıp uzatıyor* Nermin öğretmenime de göster, olur mu? Belki yine yıldız verir.", o: [["Göstereceğim.", 'end', { give: { resim: 1 } }]] },
      after: { t: "Boyalarım da olsaydı otobüsün yanına güneş çizerdim. Okulda, ikinci kattaki dolapta bir kutu vardı...", o: [["Mum boyaları getirdim.", 'paint', { take: { boya: 1 }, flag: 'deniz_boya', rel: 15, morale: 10 }, { item: { boya: 1 } }], ["Bakarız.", 'end']] },
      paint: { t: "*otobüsün yan camına buğu yapıp parmağıyla, sonra boyayla güneş çiziyor* Artık bizim otobüsün güneşi var. Kışın bile batmaz!", o: [["Çok güzel olmuş, şoför bey.", 'end', { morale: 6 }]] },
      painted: { t: "Güneşimiz hâlâ orada mı? ...Orada. Ben baktım.", o: [["Hep orada olacak.", 'end', { morale: 3, cd: 'smile' }]] },
    } },
  { id: 'zorba', name: 'Kasap Cemil', role: 'ZORBA GRUBUN LİDERİ', look: { c: 0x2a2a2a, hat: 3, beard: 1, hair: 0x1a1a1a }, armed: 'shotgun', joinable: false, group: 'zorba', rel: -20,
    bio: 'Eski benzinliği kaleye çevirdi. Oğlu Burak, yağmacılara ekmek uzattığı gün bıçaklandı. O günden beri tek kuralı var: "İşe yaramayan gider." Acımasız — ama insanlarını hayatta tutuyor.',
    likes: { benzin: 15, a12: 3 }, loc: { spot: 'cemil' },
    quest: { title: 'KASAP CEMİL', steps: [['met_cemil', 'Kasap Cemil\'le anlaş ya da ona karşı dur.']] },
    entry: [['cemil_ok', 'after'], ['met_cemil', 'again']],
    n: {
      start: { t: "Benzinliğime hoş geldin, yabancı. Kurallar basit: Burada benim sözüm geçer. Herkes bir şey getirir, herkes bir şey alır. Sen ne getirdin?", o: [["Ticaret mi yapıyorsun?", 'trade', { flag: 'met_cemil' }], ["Çocukları aç bıraktığını duydum.", 'kids', { flag: 'met_cemil' }], ["Kemal Usta'yı neden attınız?", 'kemal', { flag: 'met_cemil' }, { flag: 'met_kemal' }]] },
      trade: { t: "Ben iş adamıyım. İki bidon benzin karşılığı zulamı açarım: hurda, tel, fişek. Ya da sadakat. Benimle çalış, kimse sana dokunmaz.", o: [["Al, iki benzin bidonu.", 'deal', { take: { benzin: 2 }, flag: 'cemil_ok', rel: 20 }, { item: { benzin: 2 } }], ["Senin için çalışmam.", 'end', { rel: -5 }]] },
      deal: { t: "Anlaştık. Zula senin. Bir de tavsiye: Burada iyilik yapan ölür. Benim oğlum iyilik yapardı.", o: [["...", 'end']] },
      kids: { t: "Çocuklar mı? *gülüyor, ama gözleri gülmüyor* Oğlum Burak on altı yaşındaydı. Yağmacılara ekmek uzattı, karşılığında bıçak yedi. O günden beri kural koydum: Herkes işe yarayacak. Yaramayan gider. Acımasız mı? Hayatta mıyız? Evet.", o: [["Bu bir hayat değil, Cemil.", 'challenge', { rel: -15 }], ["Acını anlıyorum. Ama yanlış.", 'challenge', { rel: -5 }]] },
      challenge: { t: "Bana ahlak dersi verme. Senin otobüsünde kaç ağız besleyebiliyorsun? Bir gün sen de seçmek zorunda kalacaksın. O gün beni hatırla.", o: [["Belki. Ama seçimim farklı olacak.", 'end'], ["Bu son konuşmamız. *Silahını doğrult*", 'end', { hostile: true, morale: -5 }]] },
      kemal: { t: "Usta mı? Koluna baktık, ısırık sandık. Sekiz kişiyi riske atamazdım. ...Isırık değil miydi? Hm. Ona söyle, dönerse yeri var. Ama özür beklemesin.", o: [["Ona söylerim.", 'end', { flag: 'cemil_kemal' }]] },
      after: { t: "İşler nasıl otobüsçü? Zula senin. Ama benim bölgemde gece ateş yakma.", o: [["Satacak bir şey var mı?", 'sell'], ["Görüşürüz.", 'end']] },
      sell: { t: "Tel ve hurda. Bir ilk yardım çantası karşılığı.", o: [["Al.", 'end', { take: { ilk_yardim: 1 }, give: { tel: 2, hurda: 3 } }, { item: { ilk_yardim: 1 } }], ["Sonra.", 'end']] },
      again: { t: "Yine mi sen? Ne getirdin?", o: [["Ticaret yapalım.", 'trade'], ["Çocuklar hakkında konuşalım.", 'kids']] },
    } },
  { id: 'asker', name: 'Er Tolga Şen', role: 'ATEŞ ETMEYEN ASKER', look: { c: 0x5a604e, hat: 1, hair: 0x2a2218 }, armed: 'rifle', joinable: true, skill: 'guard', rel: 5, sit: true,
    bio: 'Yirmi yaşında bir erdi. Karantinanın son gecesi çitin önündeki kalabalığa "ateş serbest" emri verildiğinde silahını yere koyup kaçtı. Arkadaşları emri uyguladı. Kendini hâlâ suçlu sayıyor.',
    likes: { cay: 8, konserve: 6, a762: 3 }, loc: { spot: 'tolga' },
    quest: { title: 'ÇİTİN DİBİ', steps: [['tolga_ask', 'Tolga\'yı dinle.'], ['item:ayakkabi', 'Karantina çitinin dibindeki kırmızı ayakkabıyı bul.'], ['tolga_done', 'Ayakkabıyı Tolga\'ya götür.']] },
    entry: [['tolga_done', 'after'], ['tolga_ask', 'waiting'], ['met_tolga', 'again']],
    camp: ["Annem beni askere uğurlarken 'Oğlum, insan ol' dedi. 'Kahraman ol' demedi. Galiba bunun için kaçtım.", "Bölüğümden Hakan'ı düşünüyorum. Emri ilk o uyguladı. Sonra bana baktı. Hiç bu kadar korkmuş bir yüz görmemiştim.", "Gece nöbetinde karın sesini dinliyorum. Kar sesi diye bir şey var, biliyor musun? Çok sessiz bir çıtırtı."],
    n: {
      start: { t: "Sivil misin? ...Korkma, ateş etmem. Etmedim zaten. Bütün mesele de bu.", o: [["Ne oldu burada?", 'story', { flag: 'met_tolga' }], ["Asker misin, kaçak mı?", 'story', { flag: 'met_tolga', rel: -3 }]] },
      story: { t: "Karantinanın son gecesi. Çitin önünde iki yüz kişi. 'Ateş serbest' emri geldi. Arkadaşlarım ateş etti. Ben silahımı yere koydum ve kaçtım. Sabah döndüğümde... çitin dibi... *susuyor*", o: [["Doğru olanı yaptın.", 'comfort', { rel: 10 }], ["Kaçmak bir seçimdi. Ama yetmedi.", 'hard', { rel: -2 }]] },
      comfort: { t: "Doğru olan mı? Ben sadece ateş etmedim. Kimseyi de kurtarmadım. Çitin dibinde küçük bir kırmızı ayakkabı gördüm. Gidip alamadım. Her gece onu görüyorum.", o: [["Ayakkabıyı ben getiririm.", 'end', { flag: 'tolga_ask', toast: 'GÖREV: ÇİTİN DİBİ' }]] },
      hard: { t: "Biliyorum. Yetmedi. Hiçbir şey yetmez. Çitin dibinde küçük bir kırmızı ayakkabı gördüm. Gidip alamadım.", o: [["Ayakkabıyı ben getiririm.", 'end', { flag: 'tolga_ask', toast: 'GÖREV: ÇİTİN DİBİ' }]] },
      waiting: { t: "Gördün mü? Oradaydı, değil mi?", o: [["İşte ayakkabı.", 'shoe', { take: { ayakkabi: 1 }, flag: 'tolga_done', rel: 30 }, { item: { ayakkabi: 1 } }], ["Henüz bakmadım.", 'end']] },
      shoe: { t: "*ayakkabıyı avucunda uzun süre tutuyor* ...Bunu çitin önüne, karın üstüne koyacağım. Bir isim bilseydim yazardım. Teşekkür ederim. Bana bir şans ver; bu sefer silahımı doğru yöne çevireceğim.", o: [["Gel, Tolga.", 'join', { join: true }], ["Burada kal, yasını tut.", 'end']] },
      join: { t: "Tüfeğim temiz. Nöbeti bana bırak, uyuyabilirsin.", o: [["Sağ ol.", 'end']] },
      after: { t: "Çitin önüne koydum ayakkabıyı. Kar örttü bile.", o: [["Nöbette bir şey gördün mü?", 'watch'], ["Hoşça kal.", 'end']] },
      watch: { t: "Gece fener yakan herkesi uzaktan görüyorlar. Fenerini yere doğru tut. Bir de... silah sesi tüm mahalleyi uyandırır. Baltan sessizdir, onu kullan.", o: [["Not aldım.", 'end']] },
      again: { t: "Yine sen. Otur istersen.", o: [["Ne oldu burada?", 'story']] },
    } },
  { id: 'hemsire', name: 'Gülay Öztürk', role: 'KOĞUŞUNU KİLİTLEYEN HEMŞİRE', look: { c: 0xbfd0da, hat: 0, hair: 0x4a2a1a }, armed: null, joinable: true, skill: 'medic', rel: 0,
    bio: 'Semt Polikliniği\'nde on yedi gün hastalarının başında kaldı. Bir sabah hastaları "döndü"; koğuşun kapısını kilitledi. Onları hâlâ adlarıyla anıyor ve bırakamıyor.',
    likes: { cay: 8, bandaj: 6, cikolata: 7 }, loc: { b: 'hastane', f: 1, r: 0 },
    quest: { title: 'KOĞUŞ 3', steps: [['gulay_ask', 'Gülay\'ı dinle.'], ['kogus_temiz', 'Polikliniğin 3. katındaki enfekteleri huzura kavuştur.'], ['gulay_done', 'Gülay\'a dön.']] },
    entry: [['gulay_done', 'after'], ['kogus_temiz', 'report'], ['gulay_ask', 'waiting'], ['met_gulay', 'again']],
    camp: ["Hemşirelik okulunda ilk öğrendiğimiz şey: Hastanın adını söyle. Numara değil, ad. Hepsinin adını hâlâ hatırlıyorum.", "Bay Rıfat her sabah 'Gülay kızım, bugün taburcu mu oluyorum?' diye sorardı. Hep 'Yarın' derdim.", "Ellerim bir gün titremeyi bırakacak mı bilmiyorum. Ama yara sararken titremiyor. Garip."],
    n: {
      start: { t: "Yukarı çıkma. Lütfen. Üçüncü kat benim koğuşum. Kapıyı kilitledim. Onlar... hâlâ benim hastalarım.", o: [["Hâlâ hasta olduklarını mı düşünüyorsun?", 'deny', { flag: 'met_gulay' }], ["Sana yardım etmek istiyorum.", 'deny', { flag: 'met_gulay', rel: 5 }]] },
      deny: { t: "Düşünmüyorum. Biliyorum ki değiller. Ama on yedi gün onlara su verdim, ateşlerini ölçtüm. Kapıyı kilitlemek kolaydı. Onları bırakmak değil.", o: [["Onları huzura kavuşturabilirim.", 'ask'], ["Kapıyı açmayacağım.", 'end', { rel: 5 }]] },
      ask: { t: "*uzun bir sessizlik* ...Evet. Lütfen. Bay Rıfat, yatak 4. Küçük Elçin'in annesi, yatak 7. Onları... saygıyla. Bana söz ver.", o: [["Söz veriyorum.", 'end', { flag: 'gulay_ask', toast: 'GÖREV: KOĞUŞ 3' }]] },
      waiting: { t: "Çıktın mı yukarı? ...Seslerini hâlâ duyuyorum.", o: [["Henüz değil.", 'end']] },
      report: { t: "Sesler kesildi. Sen yaptın, değil mi? *gözlerini siliyor* Teşekkür ederim. Bunu ben yapamazdım. Al, bunlar koğuşun son ilaçları. Ve... bir hemşireye ihtiyacın varsa, gelirim.", o: [
        ["Seninle gurur duyuyorum Gülay. Gel.", 'join', { flag: 'gulay_done', give: { ilk_yardim: 2, bandaj: 3, antibiyotik: 1 }, join: true, rel: 30, morale: 5 }], ["İlaçlar yeter, burada kal.", 'end', { flag: 'gulay_done', give: { ilk_yardim: 2, bandaj: 3, antibiyotik: 1 }, rel: 10 }]] },
      join: { t: "Yaralandığında beni çağır. Ve lütfen, ısırılırsan bana söyle. Bir daha kapı kilitlemek istemiyorum.", o: [["Söz.", 'end']] },
      after: { t: "Yaran var mı? Bakayım.", o: [["Evet. (Can +30)", 'heal', { heal: 30, cd: 'heal' }], ["İyiyim.", 'end']] },
      heal: { t: "Tamam... dikiş tuttu. Bir dahaki sefere kolunu öne uzatma, baltayı uzat.", o: [["Haha. Peki.", 'end']] },
      again: { t: "Yine mi sen? Yukarı çıkmadın, değil mi?", o: [["Koğuşu anlat.", 'deny']] },
    } },
  { id: 'imam', name: 'Halil Hoca', role: 'KAPISINI KAPATMAYAN İMAM', look: { c: 0x3a3a40, hat: 5, beard: 1, old: 1, hair: 0xb0b0b0 }, armed: null, joinable: false, rel: 10,
    bio: 'Mahallenin imamı. Kapısı herkese açık; dün gece ekmeğini çalan adama bu sabah çay verdi. İnancı her gün sınanıyor, bazen kaybediyor — ama kapıyı kapatırsa karanlığın onu da yutacağına inanıyor.',
    likes: { konserve: 8, kraker: 6, cay: 5 }, loc: { b: 'cami', f: 0 },
    quest: { title: 'SON SOFRA', steps: [['halil_ask', 'Halil Hoca, yalnız yaşayan Nadide Nine\'ye erzak götürmeni istiyor.'], ['nadide_fed', 'Nadide Nine\'ye yiyecek götür.']] },
    entry: [['nadide_fed', 'after'], ['halil_ask', 'waiting'], ['met_halil', 'again']],
    n: {
      start: { t: "Esselamü aleyküm evlat. Gel, ısın. Kapım herkese açık — eskiden de öyleydi, şimdi de. Kim olursan ol.", o: [["Bu kadar insan gelip giderken korkmuyor musunuz?", 'fear', { flag: 'met_halil' }], ["Teşekkürler hocam.", 'warm', { flag: 'met_halil', warm: 25, rel: 3 }]] },
      fear: { t: "Korkuyorum tabii. Dün gece bir adam ekmeğimi çaldı, bıçak gösterdi. Bu sabah aynı adama çay verdim. Çünkü kapıyı kapatırsam, bu karanlık beni de içine alır. İnancım sınanıyor evlat. Bazen... kaybediyorum.", o: [["Neden hâlâ devam ediyorsunuz?", 'why'], ["Biraz yiyecek bırakayım.", 'gift', { take: { konserve: 1 }, rel: 15, morale: 6 }, { item: { konserve: 1 } }]] },
      why: { t: "Çünkü iyilik bulaşıcıdır, kötülük gibi. Biri başlatmalı. ...Bir ricam var: Nadide Nine yolun karşısında yalnız yaşıyor, seksen iki yaşında. Kimseyi içeri almıyor ama yiyeceği bitmiştir. Ona bir şey götürür müsün?", o: [["Götürürüm.", 'end', { flag: 'halil_ask', toast: 'GÖREV: SON SOFRA' }]] },
      warm: { t: "Ateşin başına otur. Burada kimse sana adını sormaz.", o: [["...", 'fear']] },
      gift: { t: "Allah razı olsun. Bunu bir sonraki gelene veririm. Dünya böyle döner.", o: [["Hoşça kalın.", 'end']] },
      waiting: { t: "Nine'ye uğradın mı?", o: [["Henüz değil.", 'end']] },
      after: { t: "Nine'ye götürdüğün yemeği duydum. 'Bir genç geldi, kapıda ağladım' demiş. Bu şehirde hâlâ ağlayabiliyorsak, umut var.", o: [["Size de bir şey getirdim.", 'gift', { take: { kraker: 1 }, rel: 8 }, { item: { kraker: 1 } }], ["Dua edin bize hocam.", 'end', { morale: 5, cd: 'blessing' }]] },
      again: { t: "Yine buyur evlat. Çay ister misin?", o: [["Evet, lütfen.", 'tea', { give: { cay: 1 }, cd: 'tea', rel: 2 }], ["Bir ricanız olduğunu söylemiştiniz.", 'why']] },
      tea: { t: "Demli. Şekeri yok ama dualı.", o: [["Sağ olun.", 'end']] },
    } },
  { id: 'nine', name: 'Nadide Nine', role: 'EVİNDEN AYRILMAYAN NİNE (82)', look: { c: 0x6a4a5a, hat: 4, old: 1, small: 0.92 }, armed: null, joinable: false, rel: -12,
    bio: 'Seksen iki yaşında. Elli üç yıllık eşi Recep bahçede yatıyor. Kimseyi içeri almıyor, evinden ayrılmayı reddediyor. Yün atkılar örüyor ve tarhana çorbası her şeye iyi gelir diyor.',
    likes: { konserve: 10, cay: 8, kalp_ilaci: 20 }, loc: { b: 'h1', f: 0 },
    quest: { title: 'KALP İLACI', steps: [['nine_pills', 'Nine\'nin kalp ilacı bitmiş. Eczane deposuna ya da polikliniğe bak.'], ['nine_done', 'İlacı Nine\'ye götür.']] },
    entry: [['nine_done', 'after'], ['nadide_fed', 'fed_after'], ['met_nine', 'again']],
    n: {
      start: { t: "Kim o?! Kapıdan uzak dur! Buranın her köşesinde Recep'imin hatırası var, kimseye vermem!", o: [["Halil Hoca gönderdi. Yiyecek getirdim.", 'food', { take: { konserve: 1 }, flag: ['met_nine', 'nadide_fed'], rel: 35, morale: 10 }, { item: { konserve: 1 } }], ["Sadece selam vermek istedim, nine.", 'hello', { flag: 'met_nine', rel: 6 }]] },
      hello: { t: "Selam mı? Kimse selam vermiyordu bir aydır. *kapı aralanıyor* Recep'im bahçede yatıyor, gördün mü taşını? Elli üç yıl. Gitmem buradan.", o: [["Anlıyorum. Bir şeye ihtiyacın var mı?", 'need']] },
      food: { t: "*gözleri doluyor* Halil Hoca... O hep böyleydi. Gel evladım gel, içerisi sıcak. Sana tarhana yapayım. Bak, şu atkıyı da al; boynun açıkta.", o: [["Teşekkürler nine.", 'need', { give: { tarhana: 1, atki: 1 } }]] },
      need: { t: "İhtiyaç mı? Kalp ilacım bitti, üç gündür. Göğsüm sıkışıyor geceleri. Eczacı Hayri'de olurdu ama o da hastaymış.", o: [["İlacı bulurum.", 'end', { flag: 'nine_pills', toast: 'GÖREV: KALP İLACI' }], ["İşte, kalp ilacı.", 'pills', { take: { kalp_ilaci: 1 }, flag: ['nine_pills', 'nine_done'], rel: 30, morale: 8 }, { item: { kalp_ilaci: 1 } }]] },
      fed_after: { t: "Gel evladım. Tarhana hâlâ sıcak.", o: [["İşte, kalp ilacın.", 'pills', { take: { kalp_ilaci: 1 }, flag: ['nine_pills', 'nine_done'], rel: 30, morale: 8 }, { item: { kalp_ilaci: 1 } }], ["İlacı arıyorum.", 'end', { flag: 'nine_pills' }]] },
      pills: { t: "*ilacı bağrına basıyor* Bu yaşta bir genç bana ilaç getirir mi? Getirirmiş. Recep'im görse sevinirdi. Her geldiğinde bir tas çorba var sana.", o: [["Hoşça kal nine.", 'end', { give: { tarhana: 1 } }]] },
      after: { t: "Kar yine bastırdı. Tarhana pişti, bir tas al.", o: [["Sağ ol nine.", 'end', { give: { tarhana: 1 }, cd: 'soup', rel: 2 }], ["Bizimle gelir misin?", 'stay']] },
      stay: { t: "Gelmem evladım. Recep'imi bırakamam. Benim yolculuğum bitti; seninki yeni başlıyor.", o: [["Anlıyorum.", 'end', { morale: 3 }]] },
      again: { t: "Yine mi sen? Ne istiyorsun?", o: [["Halil Hoca gönderdi. Yiyecek getirdim.", 'food', { take: { konserve: 1 }, flag: 'nadide_fed', rel: 35, morale: 10 }, { item: { konserve: 1 } }], ["İyi misin nine?", 'hello']] },
    } },
  { id: 'polis', name: 'Komiser Yavuz Ateş', role: 'GÖREVİ BIRAKMAYAN KOMİSER', look: { c: 0x2a3550, hat: 3, hair: 0x3a3a3a }, armed: 'pistol', joinable: true, skill: 'guard', rel: -10,
    bio: 'Yirmi iki yıllık polis. Eşi Hülya ikinci gün öldü. "Ateş serbest" emrini uygulamadı ama rozetini de çıkarmadı. Devriyeye çıkıp dönmeyen ortağı Selim\'i bekliyor.',
    likes: { cay: 10, konserve: 6 }, loc: { b: 'karakol', f: 0, r: 1 },
    quest: { title: 'SİCİL 1187', steps: [['yavuz_ask', 'Komiser\'in ortağı Selim\'i bul — market tarafında devriyeye çıkmıştı.'], ['item:rozet', 'Selim\'in rozetini bul.'], ['yavuz_done', 'Rozeti Komiser\'e götür.']] },
    entry: [['yavuz_done', 'after'], ['yavuz_ask', 'waiting'], ['met_yavuz', 'again']],
    camp: ["Yirmi iki yıl polislik yaptım. Hiç silah çekmedim. Son bir ayda dört kere çektim.", "Eşim Hülya kahvesini hep bana yaptırırdı, 'Sen köpüğünü tutturuyorsun' derdi. Bir kahve olsa şimdi...", "Selim bana hep 'Abi' derdi. Rütbe yoktu aramızda. Rozetini çantamda taşıyorum, ağırlığını hissetmek için."],
    n: {
      start: { t: "Polis! Ellerini görebileceğim yerde tut. Bu karakol hâlâ devletin malı ve ben hâlâ görevdeyim.", o: [["Devlet kalmadı, komiserim.", 'state', { flag: 'met_yavuz' }], ["Yardım istemeye geldim.", 'help', { flag: 'met_yavuz', rel: 4 }]] },
      state: { t: "*uzun süre susuyor* Biliyorum. Telsizdeki son anons 'Ateş serbest' idi. Uygulamadım. Rozetimi çıkarmadım ama. Rozet olmazsa geriye ne kalır? Yağmacı mı?", o: [["İnsan kalır.", 'help', { rel: 8 }], ["Haklısın, bir düzen lazım.", 'help', { rel: 4 }]] },
      help: { t: "Eşimi ikinci gün kaybettim. Ortağım Selim beni ikna etti: 'Komiserim, şehir bize emanet.' Market tarafında devriyeye çıktı, dönmedi. Onu bul. Rozetini getir. O zaman silah dolabını açarım.", o: [["Rozeti getireceğim.", 'end', { flag: 'yavuz_ask', toast: 'GÖREV: SİCİL 1187' }]] },
      waiting: { t: "Selim'den haber var mı?", o: [["Bu rozet... Selim'in.", 'badge', { take: { rozet: 1 }, flag: ['yavuz_done', 'armory'], rel: 35, morale: -3 }, { item: { rozet: 1 } }], ["Henüz yok.", 'end']] },
      badge: { t: "*rozeti eline alıyor, başparmağıyla siliyor* Sicil 1187... Selim... Seni ben gönderdim. — Silah dolabı açık. Tabanca, pompalı, zırhlı kamyonetin anahtarı. Al. Selim de böyle isterdi. Bir de... beni de al. Burada tek başıma bir rozete bakarak delireceğim.", o: [["Gelin komiserim.", 'join', { join: true }], ["Karakolu koruyun.", 'end']] },
      join: { t: "Bundan sonra kural şu: Kimseyi sebepsiz vurmuyoruz. Kimseyi de geride bırakmıyoruz.", o: [["Anlaştık.", 'end']] },
      after: { t: "Dolap açık. Bana artık rütbemle hitap etme; sadece Yavuz'um.", o: [["Peki Yavuz.", 'end', { rel: 3, cd: 'name' }]] },
      again: { t: "Yine sen. Ellerin görünsün.", o: [["Yardım istemeye geldim.", 'help']] },
    } },
  { id: 'avci', name: 'Bekir Uslu', role: 'KÖPEĞİNİ ARAYAN AVCI', look: { c: 0x5a4a30, hat: 1, beard: 1, hair: 0x4a3a2a }, armed: 'rifle', joinable: true, skill: 'scavenger', rel: 0, sit: true,
    bio: 'Ormanın kıyısında yaşayan bir avcı. On yıllık köpeği Karabaş üç gün önce bir şeyin peşinden kuzeydoğuya koştu ve dönmedi. Babasının sözü: "Av sadece karnın kadar."',
    likes: { cay: 8, konserve: 5, a762: 3 }, loc: { spot: 'bekir' },
    quest: { title: 'KARABAŞ', steps: [['bekir_ask', 'Bekir\'in köpeği Karabaş kayıp. Kuzeydoğuda, benzinlik tarafında ara.'], ['item:tasma', 'Karabaş\'ın izini bul.'], ['bekir_done', 'Bekir\'e dön.']] },
    entry: [['bekir_done', 'after'], ['bekir_ask', 'waiting'], ['met_bekir', 'again']],
    camp: ["Karabaş'ı yavruyken bir dere kenarında buldum. Çuvala koymuşlar, suya atmışlar. On yıl yanımdan ayrılmadı.", "Babam avcıydı, 'Av sadece karnın kadar' derdi. Şimdi herkes karnından fazlasını istiyor.", "Gece orman sessiz değil artık. Kuşlar bile susmayı öğrendi."],
    n: {
      start: { t: "Karabaş? ...Ah, insansın. Köpeğimi gördün mü? Siyah, kocaman, bir kulağı yırtık. Üç gün önce bir şeyin peşinden kuzeydoğuya koştu.", o: [["Görmedim. Ararım.", 'ask', { flag: ['met_bekir', 'bekir_ask'], toast: 'GÖREV: KARABAŞ', rel: 8 }], ["Köpek için hayatımı riske atmam.", 'end', { flag: 'met_bekir', rel: -8 }]] },
      ask: { t: "Sağ ol. Benzinliğin oralara bak. Cemil'in adamları köpeklerden nefret eder.", o: [["Tamam.", 'end']] },
      waiting: { t: "Bir iz var mı?", o: [
        ["Bu tasmayı buldum. Yanında bir ceset vardı... Karabaş birini korumaya çalışmış.", 'truth', { take: { tasma: 1 }, flag: 'bekir_done', rel: 32, morale: -4 }, { item: { tasma: 1 } }],
        ["Sadece tasma vardı. Belki kaçmıştır.", 'hope', { take: { tasma: 1 }, flag: 'bekir_done', rel: 22 }, { item: { tasma: 1 } }], ["Henüz yok.", 'end']] },
      truth: { t: "*tasmayı alıyor, uzun süre bakıyor* ...Karabaş hep böyleydi. Önce başkaları. Gerçeği söylediğin için sağ ol. Al, bu av tüfeği artık sende. Ben... seninle geleyim. Ormanda tek başıma kalırsam Karabaş'ı bekleyip dururum.", o: [["Gel Bekir.", 'join', { join: true, give: { tufek_w: 1, a762: 6 } }], ["Tüfek için sağ ol.", 'end', { give: { tufek_w: 1, a762: 6 } }]] },
      hope: { t: "Kaçmıştır, değil mi? Evet... Karabaş akıllıdır. Bir gün kapıma gelir. *tasmayı cebine koyuyor* Al bu tüfeği, bana artık lazım değil.", o: [["Seninle gelmek ister misin?", 'join', { join: true, give: { tufek_w: 1, a762: 6 } }], ["Sağ ol.", 'end', { give: { tufek_w: 1, a762: 6 } }]] },
      join: { t: "Erzak bulmayı bana bırak. Bu ormanda tavşan bile bulurum.", o: [["Biliyorum.", 'end']] },
      after: { t: "Ormanı ben bilirim. Erzak lazımsa söyle, giderim.", o: [["Avdan bir şey var mı?", 'meat', { give: { cig_et: 2 }, cd: 'hunt' }], ["Yok.", 'end']] },
      meat: { t: "Al, taze. Pişirmeyi unutma; çiğ et mideni bozar.", o: [["Sağ ol.", 'end']] },
      again: { t: "Karabaş'ı gördün mü?", o: [["Ararım.", 'ask', { flag: 'bekir_ask', toast: 'GÖREV: KARABAŞ' }]] },
    } },
  { id: 'muhendis', name: 'Orhan Kaya', role: 'RADYO KULESİNİN MÜHENDİSİ', look: { c: 0x9a6a22, hat: 1, hair: 0x6a6a6a }, armed: null, joinable: true, skill: 'engineer', rel: 5,
    bio: 'Elektrik mühendisi. Elektriğin kesildiği gece trafonun patlayışını izledi. Radyo kulesini konuşturabileceğine inanıyor: Güneyde, sahilde bir sığınak kurulduğunu duymuştu.',
    likes: { pil: 12, cay: 6, konserve: 5 }, loc: { spot: 'orhan' },
    quest: { title: 'SON FREKANS', steps: [['orhan_ask', 'Orhan\'a karakol telsiz odasından verici modülü ve 2 pil getir.'], ['radio_fixed', 'Kulenin vericisini onar.']] },
    entry: [['radio_fixed', 'after'], ['orhan_ask', 'waiting'], ['met_orhan', 'again']],
    camp: ["İnsanlık iki şeyle hayatta kaldı: Ateş ve haber. Ateşi yaktık. Haberi ben getireceğim.", "Kızım radyoculuk okuyordu. 'Baba, sesin dünyanın öbür ucuna gidebilir' derdi. Şimdi tek dileğim sesimin ona gitmesi.", "Elektrik kesildiği gece şehir karanlığa gömüldü ama gökyüzü... yıllardır görmediğim kadar yıldız vardı."],
    n: {
      start: { t: "Dikkat et, kabloya basma! ...Sen kimsin? Neyse, önemi yok. Bu kule hâlâ çalışabilir. Bir verici modülü ve biraz güç. O kadar.", o: [["Ne işe yarar?", 'why', { flag: 'met_orhan' }], ["Yardım edebilirim.", 'ask', { flag: 'met_orhan', rel: 5 }]] },
      why: { t: "Dinlemek. Konuşmak. Belki birileri hâlâ yayın yapıyordur. Karantina başlamadan önce güney sahilinde bir sığınak kurulduğunu duymuştum. Hâlâ oradalarsa bilmeliyiz.", o: [["Neye ihtiyacın var?", 'ask']] },
      ask: { t: "Karakolun üst katında telsiz odası var; orada bir verici modülü olmalı. Bir de iki pil paketi. Getirirsen kuleyi konuştururum.", o: [["Getireceğim.", 'end', { flag: 'orhan_ask', toast: 'GÖREV: SON FREKANS' }]] },
      waiting: { t: "Modül? Piller?", o: [["İşte modül ve iki pil.", 'fix', { take: { telsiz_parcasi: 1, pil: 2 }, flag: ['radio_fixed', 'guney'], rel: 35, ev: 'radioFixed' }, { item: { telsiz_parcasi: 1, pil: 2 } }], ["Henüz yok.", 'end']] },
      fix: { t: "*lehimliyor, cızırtı, sonra bir ses* '...burası Akliman Sığınağı... güney sahil yolu... kapılar sabah açılıyor... araçla gelenler köprüden değil, eski sahil yolundan...' Biri var! Hâlâ biri var! Otobüsün o yolu yapabilir: dolu bir depo, sağlam bir motor ve zırh lazım.", o: [["Benimle gel, Orhan.", 'join', { join: true }], ["Kulede kal, dinlemeye devam et.", 'end']] },
      join: { t: "Işık direklerini ben kurarım. Pil ömrünü de uzatırım; mühendislik dediğin bu.", o: [["Hadi.", 'end']] },
      after: { t: "Akliman hâlâ yayında. Her saat başı. Yolu açık tut.", o: [["Yayını tekrar dinle.", 'listen', { cd: 'listen', morale: 6 }], ["Görüşürüz.", 'end']] },
      listen: { t: "'...Akliman Sığınağı. Güvenli bölge. Yanınızda yaralı varsa getirin. Kimseyi geri çevirmiyoruz...'", o: [["...", 'end']] },
      again: { t: "Kule seni bekliyor. Ben de.", o: [["Neye ihtiyacın var?", 'ask']] },
    } },
  { id: 'gazeteci', name: 'Zeynep Arslan', role: 'ALT KAT KOMŞUSU · GAZETECİ', look: { c: 0x3a5a4a, hat: 0, hair: 0x1a1410 }, armed: null, joinable: true, skill: 'scavenger', rel: 5,
    bio: 'Gül Apartmanı\'nda bir alt katta oturan gazeteci. Karantinanın son gecesini, çitte olanları kaydetti; kaçarken kamerasını sağlık çadırında bıraktı. Defterinde 214 isim var.',
    likes: { kitap: 10, cay: 8, pil: 6 }, loc: { b: 'gul', f: 1, r: 4 },
    quest: { title: 'GERÇEĞİN GÖRÜNTÜSÜ', steps: [['zeynep_ask', 'Zeynep\'in kamerası karantina noktasındaki sağlık çadırında kaldı.'], ['item:kamera', 'Kamerayı bul.'], ['zeynep_done', 'Kamerayı Zeynep\'e ver ve görüntülerin kaderine karar ver.']] },
    entry: [['zeynep_done', 'after'], ['zeynep_ask', 'waiting'], ['met_zeynep', 'again']],
    camp: ["Gazeteciliğe başladığımda hocam 'Haber, birinin saklamak istediği şeydir' demişti. Bu kadar çok saklanan şey görmemiştim.", "Defterimde 214 isim var. Çitte olanlar, kaybolanlar, hayatta kalanlar. Sen de varsın.", "Bazen düşünüyorum: Bu görüntüleri kimse görmezse? O zaman ben görmüş olacağım. Yeter mi? Bilmiyorum."],
    n: {
      start: { t: "Komşu?! Üst kattaki sen misin? Üç haftadır adımlarını duyuyorum. Gel, gel... Ben Zeynep. Gazeteciyim. Daha doğrusu öyleydim.", o: [["Hâlâ gazetecisin.", 'why', { flag: 'met_zeynep', rel: 5 }], ["Burada ne yapıyorsun?", 'why', { flag: 'met_zeynep' }]] },
      why: { t: "Karantinanın son gecesini çektim. Çitte olanları. Kaçarken kameramı sağlık çadırında bıraktım. O görüntüler dünyaya ulaşmalı. Kimse bizi burada bırakıp unutamaz.", o: [["Kamerayı getiririm.", 'end', { flag: 'zeynep_ask', toast: 'GÖREV: GERÇEĞİN GÖRÜNTÜSÜ' }]] },
      waiting: { t: "Kamera?", o: [["İşte kameran.", 'cam', { take: { kamera: 1 }, flag: 'zeynep_done', rel: 20 }, { item: { kamera: 1 } }], ["Henüz yok.", 'end']] },
      cam: { t: "*görüntüleri izliyor* İşte... çit. İşte emir. Bak bu asker — silahını yere koyuyor. *duraksıyor* Bu çocuğun yüzü net görünüyor. Bunu yayınlarsam onu da suçlu gösterebilirler... ama gerçek bu.", o: [
        ["Gerçek yayınlanmalı. Hepsi.", 'pub', { flag: 'zeynep_publish', rel: 15 }], ["Silahını bırakan askerin yüzünü bulanıklaştır. O suçlu değil.", 'cut', { flag: 'zeynep_cut', rel: 10, morale: 4 }], ["Kaydı yok et. Kimseye faydası yok.", 'del', { flag: 'zeynep_delete', rel: -30 }]] },
      pub: { t: "Haklısın. Kurgu yapmayacağım. Kule konuşursa ilk yayın bu olacak. Seninle gelebilir miyim? Bir gazetecinin hikâyesi bitmez.", o: [["Gel.", 'join', { join: true }], ["Burada kal.", 'end']] },
      cut: { t: "Tek bir kare... onun yüzünü bulanıklaştıracağım. Gerçeği değiştirmiyorum; sadece masum birini koruyorum. Bu otobüste yerim var mı?", o: [["Var.", 'join', { join: true }], ["Burada kal.", 'end']] },
      del: { t: "*kamerayı elinden alıyor* Faydası yok mu? Bunu diyenler bizi buraya kilitledi. Git.", o: [["...", 'end']] },
      join: { t: "Not defterim yanımda. Her ismi yazıyorum. Hiçbiri kaybolmayacak.", o: [["Güzel.", 'end']] },
      after: { t: "Defterime bugün ne yazayım?", o: [["'Hayattayız' yaz.", 'end', { morale: 5, cd: 'note', rel: 2 }]] },
      again: { t: "Komşu! Gel, çay yok ama sohbet var.", o: [["Neler oldu?", 'why']] },
    } },
  { id: 'sofor', name: 'Şoför Yusuf Usta', role: 'MAVİ GELİN\'İN ŞOFÖRÜ', look: { c: 0x2a4a6a, hat: 3, beard: 1, old: 1, hair: 0xa0a0a0 }, armed: null, joinable: false, rel: 15, hpStart: 30, sick: true, sit: true,
    bio: 'Yirmi iki yıl Hat 7\'yi sürdü. Otobüsüne "Mavi Gelin" diyor; ön camdaki nazar boncuğunu rahmetli eşi takmış. Dün gece otobüsünü korurken ısırıldı. Ne olacağını biliyor.',
    loc: { spot: 'yusuf' }, drop: { otobus_anahtari: 1 }, dropFlag: 'yusuf_key',
    quest: { title: 'MAVİ GELİN', steps: [['met_yusuf', 'Duraktaki şoför Yusuf Usta\'yla konuş.'], ['yusuf_key', 'Otobüsün anahtarını al.']] },
    entry: [['yusuf_key', 'after'], ['met_yusuf', 'again']],
    n: {
      start: { t: "Gel evlat, otur şöyle. Hat 7. Otogar — Merkez. Yirmi iki yıl bu hattı sürdüm. Bak şu otobüs... Mavi Gelin derim ona. *öksürüyor, kolunu saklıyor*", o: [["Kolunda ne var Usta?", 'arm', { flag: 'met_yusuf' }], ["Otobüs çalışıyor mu?", 'bus', { flag: 'met_yusuf' }]] },
      bus: { t: "Çalışır. Motor nazlıdır, mazotu az. Ama yürür. Tamir kiti lazım sana, bir de benzin. Anahtar bende.", o: [["Kolunda ne var?", 'arm']] },
      arm: { t: "*kolunu gösteriyor — sargının altı morarmış* Dün gece. Otobüsü korurken. Saklamayacağım evlat, biliyorum ne olacağını. Bir saat mi, iki mi... Al bu anahtarı. Mavi Gelin'i sen sür. İnsanları götür buradan.", o: [
        ["Anahtarı al, yanında kal.", 'stay', { give: { otobus_anahtari: 1 }, flag: 'yusuf_key', rel: 20, timer: { sec: 420, ev: 'yusufTurn' } }], ["Anahtarı al. *Baltayı sıkıca kavra*", 'mercyq', { give: { otobus_anahtari: 1 }, flag: 'yusuf_key' }]] },
      stay: { t: "Sağ ol... Bir şey isteyeceğim: Döndüğümü görürsen... tereddüt etme. Mavi Gelin'e dokunmasınlar.", o: [["Söz veriyorum.", 'end']] },
      mercyq: { t: "*sana bakıyor, gülümsüyor* Anladım. Korkma, ben de istiyorum. Dönmek istemiyorum. Ama önce son bir şey: Ön camda nazar boncuğu asılı. Eşim takmıştı. Onu çıkarma. Şimdi... hazırım.", o: [["Huzur içinde uyu, Usta.", 'end', { ev: 'yusufMercy', morale: -10 }], ["Yapamam. Biraz daha bekle.", 'stay', { timer: { sec: 420, ev: 'yusufTurn' } }]] },
      after: { t: "Sen misin evlat... Mavi Gelin nasıl? Motorunu dinle, sana derdini söyler.", o: [["Huzur içinde uyu, Usta.", 'end', { ev: 'yusufMercy', morale: -10 }], ["Dinlen Usta.", 'end']] },
      again: { t: "Gel evlat. Otobüs seni bekliyor.", o: [["Kolunda ne var Usta?", 'arm']] },
    } },
  { id: 'muzisyen', name: 'Can Doğan', role: 'GECE SAZ ÇALAN MÜZİSYEN', look: { c: 0x6a3a5a, hat: 1, beard: 1, hair: 0x2a1a12 }, armed: null, held: 'saz', joinable: true, skill: 'music', rel: 10, sit: true,
    bio: 'Sokak müzisyeni. Dedesinden kalma bağlamasıyla her gece annesinin türküsünü çalıyor; zombilerin sese toplandığını bile bile. Susarsa annesinin sesini unutacağından korkuyor. Telleri kopmuş.',
    likes: { cay: 10, cikolata: 6, saz_teli: 20 }, loc: { b: 'h4', f: 1 },
    quest: { title: 'SON TÜRKÜ', steps: [['can_ask', 'Can\'ın sazının telleri koptu. Kardeşler Market\'te saz teli ara.'], ['can_done', 'Telleri Can\'a götür.']] },
    plant: [{ item: 'saz_teli', b: 'market', f: 0 }],
    entry: [['can_done', 'after'], ['can_ask', 'waiting'], ['met_can', 'again']],
    camp: ["Annem Erzurumluydu. Kışın dokuz ay kar yağar derdi, insanlar türküyle ısınırdı. Şimdi anlıyorum.", "Meydanda çalardım. İnsanlar geçip giderdi. Biri durup dinlerse günüm güzel geçerdi. Şimdi hepiniz duruyorsunuz.", "Bu saz dedemden kalma. Üç savaş, iki deprem görmüş. Bir kıyameti de görsün."],
    n: {
      start: { t: "Şşş... Dinle. *tek telli bir ezgi* Annemin türküsü. Diğer teller koptu. Her gece çalıyorum; aşağıda toplanıyorlar, biliyorum. Ama susarsam annemin sesini de unutacağım.", o: [["Gece çalmak tehlikeli, Can.", 'danger', { flag: 'met_can' }], ["Güzel çalıyorsun.", 'nice', { flag: 'met_can', rel: 8, morale: 4 }]] },
      danger: { t: "Tehlikeli. Biliyorum. Ama bazı şeyler hayatta kalmaktan önemli. Değil mi? ...Belki değil. Bilmiyorum.", o: [["Sana yeni tel bulursam, alçak sesle çalar mısın?", 'ask']] },
      nice: { t: "Sağ ol. Annem 'Saz susarsa ev ölür' derdi. Telleri bulabilsem...", o: [["Bulurum.", 'ask']] },
      ask: { t: "Kardeşler Market'in arka rafında müzik malzemesi satarlardı. Bulursan sana en güzel türküyü çalarım.", o: [["Anlaştık.", 'end', { flag: 'can_ask', toast: 'GÖREV: SON TÜRKÜ' }]] },
      waiting: { t: "Teller?", o: [["İşte saz teli.", 'strings', { take: { saz_teli: 1 }, flag: 'can_done', rel: 30, morale: 12 }, { item: { saz_teli: 1 } }], ["Henüz yok.", 'end']] },
      strings: { t: "*telleri takıyor, akort ediyor, sonra çalmaya başlıyor — sıcak, hüzünlü bir türkü* ...Bunu sana borçluyum. Ateş başında çalarım, alçak sesle, söz. Otobüsünde bir sazcıya yer var mı?", o: [["Her akşam bir türkü karşılığı.", 'join', { join: true }], ["Burada güvende kal.", 'end']] },
      join: { t: "Anlaştık. Bir türkü, bir ekmek.", o: [["Anlaştık.", 'end']] },
      after: { t: "Bir türkü ister misin?", o: [["Çal Can.", 'song', { morale: 10, cd: 'song' }], ["Sonra.", 'end']] },
      song: { t: "*alçak sesle bir uzun hava çalıyor; kimse konuşmuyor, sadece kar ve tel sesi*", o: [["...", 'end']] },
      again: { t: "Yine sen. Bir dinleyicim var demek.", o: [["Gece çalmak tehlikeli.", 'danger']] },
    } },
  { id: 'asci', name: 'Fadime Hanım', role: 'SIRRINI SAKLAYAN AŞÇI', look: { c: 0x8a5a3a, hat: 4, old: 1 }, armed: null, joinable: true, skill: 'cook', rel: 0,
    bio: 'Kocası Ahmet\'le otuz yıl lokanta işletti: "Kapımızdan aç çıkan olmaz." Yağmacılar Ahmet\'i öldürdü ve ondan yemek istedi. O da ormandan mantar topladı. Hangisinin zehirli olduğunu biliyordu.',
    likes: { odun: 6, cig_et: 8, patates: 6, cay: 6 }, loc: { b: 'h2', f: 0 },
    quest: { title: 'FADİME\'NİN SIRRI', steps: [['fadime_wood', 'Fadime Hanım\'a 3 odun götür.'], ['fadime_secret', 'Fadime Hanım\'ın hikâyesini dinle.']] },
    entry: [['fadime_secret', 'after'], ['fadime_wood', 'talk2'], ['met_fadime', 'again']],
    camp: ["Ahmet ilk tanıştığımızda bana kuru fasulye yapmıştı. Berbattı! Kırk yıl mutfağa onu sokmadım.", "Mantarı bana anneannem öğretti. 'Bilmediğini toplama' derdi. Bilmek iyiydi... Bilmemek belki daha iyi olurdu.", "Yemek yapmak dua gibidir. Kimin için yaptığını düşünürsen tadı değişir."],
    n: {
      start: { t: "Lokanta kapalı! ...Eh, aç mısın? Herkes aç. Odun getirirsen çorba yaparım. Bedava yemek yok, iyilik yok, iş var.", o: [["Al, 3 odun.", 'wood', { take: { odun: 3 }, flag: ['met_fadime', 'fadime_wood'], give: { sicak_corba: 2 }, rel: 15 }, { item: { odun: 3 } }], ["Odun bulup gelirim.", 'end', { flag: 'met_fadime' }]] },
      wood: { t: "*kazanı ateşe koyuyor* Kocam Ahmet bu lokantayı otuz yıl işletti. 'Kapımızdan aç çıkan olmaz' derdi. Şimdi ben 'Odunsuz giren olmaz' diyorum. Dünya değişti.", o: [["Kocana ne oldu?", 'husband'], ["Teşekkürler.", 'end']] },
      talk2: { t: "Yine mi aç geldin? Otur.", o: [["Kocana ne oldu?", 'husband'], ["Odun getirdim (3).", 'wood', { take: { odun: 3 }, give: { sicak_corba: 2 }, rel: 8 }, { item: { odun: 3 } }]] },
      husband: { t: "Yağmacılar geldi. Üç kişi. Ahmet kasayı vermedi; kasa değil ki, içinde üç kuruş... Onu bıçakladılar. Bana da 'Yemek yap' dediler. *susuyor* Yaptım. Ormandan mantar topladım. Hangisi zehirli bilirim ben. ...Hepsini yediler.", o: [["Hayatta kalmak için yaptın.", 'accept', { flag: 'fadime_secret', rel: 25 }], ["Bu bir cinayet, Fadime Hanım.", 'judge', { flag: 'fadime_secret', rel: -20 }]] },
      accept: { t: "Hayatta kalmak için mi? Hayır evladım. Ahmet için. Ama sen beni anlamaya çalıştın. Kimseye söylemedim bunu. Al, bir kavanoz reçel. Seninle gelebilir miyim? Bir aşçıya ihtiyacın olur.", o: [["Gelin Fadime Hanım.", 'join', { join: true, give: { recel: 1 } }], ["Burada kalın.", 'end', { give: { recel: 1 } }]] },
      judge: { t: "Cinayet. Evet. Her gece rüyamda o tabaklar. Ama Ahmet'in yüzünü de görüyorum. Git şimdi. Çorban hâlâ sıcak; onu yine de iç.", o: [["...", 'end']] },
      join: { t: "Benim olduğum yerde kimse aç yatmaz. Bir et iki öğün olur, bilene.", o: [["Hoş geldiniz.", 'end']] },
      after: { t: "Ne pişireyim?", o: [["Bu eti pişirir misin?", 'cook', { take: { cig_et: 1 }, give: { pismis_et: 2 } }, { item: { cig_et: 1 } }], ["Patatesleri haşla.", 'cook', { take: { patates: 2 }, give: { haslama: 3 } }, { item: { patates: 2 } }], ["Hiç.", 'end']] },
      cook: { t: "Al. Sıcak sıcak ye; soğuk yemek insanın içini de soğutur.", o: [["Ellerinize sağlık.", 'end']] },
      again: { t: "Odun getirdin mi?", o: [["Al, 3 odun.", 'wood', { take: { odun: 3 }, flag: 'fadime_wood', give: { sicak_corba: 2 }, rel: 15 }, { item: { odun: 3 } }], ["Henüz değil.", 'end']] },
    } },
  { id: 'mahkum', name: 'Kara İsmail', role: 'CEZAEVİNDEN ÇIKAN ADAM', look: { c: 0x2a2a28, hat: 2, beard: 1, hair: 0x1a1a1a }, armed: 'axe', joinable: true, skill: 'scavenger', rel: -15, sit: true,
    bio: 'On iki yıl yattı: Kız kardeşini döven kocası bir gece bıçakla gelince onu öldürdü; mahkeme "kasten" dedi. Kapılar açıldığında bir saat hücresinde oturdu, nereye gideceğini bilemedi. Herkes ondan korkuyor.',
    likes: { konserve: 6, cay: 8, kitap: 9 }, loc: { b: 'gar', f: 0 },
    quest: { title: 'KARA İSMAİL', steps: [['ismail_talk', 'İsmail\'in hikâyesini dinle.'], ['ismail_trust', 'Ona bir şans ver — ya da verme.']] },
    onJoin: { sec: 1100, ev: 'ismailCheck', once: 'ismail_check_set' },
    entry: [['ismail_trust', 'after'], ['met_ismail', 'again']],
    camp: ["Cezaevinde bir yaşlı vardı, Hasan Dayı. Bana okumayı o öğretti. Kırk yaşında okumayı öğrendim. İlk okuduğum şey kardeşimin mektubuydu. 'Affet' yazıyordu.", "Kapılar açıldığında herkes kaçtı. Ben bir saat oturdum hücremde. Nereye gideceğimi bilmiyordum.", "Bu otobüs hücreye benzemiyor. Kapısı içeriden açılıyor."],
    n: {
      start: { t: "Ne bakıyorsun? Kara İsmail. Duydun mu adımı? Cezaevinden çıktım. Kapılar açıldı, gardiyanlar kaçtı. Korkuyor musun?", o: [["Neden yattın?", 'why', { flag: 'met_ismail' }], ["Herkes bir şeyden kaçıyor.", 'why', { flag: 'met_ismail', rel: 5 }]] },
      why: { t: "Bir adam öldürdüm. On iki yıl önce. Kız kardeşimi döverdi kocası. Bir gece bıçakla geldi. Ben de... Mahkeme 'kasten' dedi. Kardeşim ifade vermedi, korktu. On iki yıl.", o: [["Sana inanıyorum.", 'believe', { rel: 15, flag: 'ismail_talk' }], ["Bunu herkes söyler.", 'doubt', { rel: -10, flag: 'ismail_talk' }]] },
      believe: { t: "İnanıyor musun? *güler, sonra güldüğünü unutur* On iki yılda bunu diyen ilk insan sensin. Bak, ben işe yararım. Güçlüyüm, gece yürürüm, kilit açarım. Beni otobüsüne al. Bir şans ver.", o: [["Bir şans. Kural basit: Grubu kollarsın.", 'join', { join: true, flag: 'ismail_trust', rel: 10 }], ["Önce kendini kanıtla.", 'prove']] },
      doubt: { t: "Herkes söyler, evet. Ve herkesin söylediği bazen doğrudur. Git yoluna.", o: [["Bekle. Anlat.", 'believe', { rel: 5 }]] },
      prove: { t: "Kanıtlamak mı? Al o zaman: Cemil'in zulasının yerini biliyorum, kilidini de açarım. Bir sözüne bakar.", o: [["Zulayı aç.", 'end', { flag: ['cemil_ok', 'ismail_trust'], rel: 10, toast: 'İSMAİL, CEMİL\'İN ZULASININ KİLİDİNİ AÇTI' }], ["Gerek yok.", 'end']] },
      join: { t: "Grubu kollarım. Ama biri bana 'katil' derse, çenesini kapatırım. Bil.", o: [["Kimse demeyecek.", 'end']] },
      after: { t: "Erzak lazımsa gece çıkarım. Kimse görmez beni.", o: [["Teşekkürler İsmail.", 'end', { rel: 2, cd: 'thanks' }], ["Bir kitap ister misin?", 'book', { take: { kitap: 1 }, rel: 10 }, { item: { kitap: 1 } }]] },
      book: { t: "*kitabı iki eliyle alıyor* Hasan Dayı görse... Sağ ol.", o: [["Rica ederim.", 'end']] },
      again: { t: "Yine mi sen? Ne istiyorsun?", o: [["Hikâyeni anlat.", 'why']] },
    } },
  { id: 'bekci', name: 'Bekçi Rıza', role: 'IŞIK ARAYAN MAHALLE BEKÇİSİ', look: { c: 0x3a4030, hat: 3, beard: 1, old: 1, hair: 0x9a9a9a }, armed: 'shotgun', joinable: true, skill: 'guard', rel: 10,
    bio: 'Otuz yıl bu sokaklarda düdük öttürdü. Sokak lambaları söndüğünden beri karanlığın mahalleyi yediğine inanıyor. Tek dileği bir ışık: "Bir tane bile yeter."',
    likes: { cay: 10, pil: 8, konserve: 5 }, loc: { spot: 'riza' },
    quest: { title: 'BEKÇİNİN IŞIĞI', steps: [['riza_ask', 'Kampında bir aydınlatma direği kur (tezgâh, hurda, pil, odun).'], ['riza_light', 'Işığı yak ve Rıza\'ya söyle.']] },
    entry: [['riza_light', 'after'], ['riza_ask', 'waiting'], ['met_riza', 'again']],
    camp: ["Eskiden gece ikide düdüğü öttürünce bir pencereden 'Kolay gelsin Rıza Abi' derlerdi. O ses... Şimdi rüzgârdan başka cevap yok.", "Bekçilikte ilk öğrendiğim: Karanlıkta en tehlikeli şey sessizlik değil, telaştır.", "Kızım düğününde 'Babam bütün mahallenin babası' demişti. Mahalle gitti, ben kaldım."],
    n: {
      start: { t: "Hoop! Kim var orada? Ha, sen misin... Bekçi Rıza, mahallenin bekçisi. Otuz yıl bu sokaklarda düdük öttürdüm. Işıklar söndüğünden beri karanlık beni yiyip bitiriyor.", o: [["Hâlâ nöbet mi tutuyorsun?", 'why', { flag: 'met_riza' }], ["Elektrik bir daha gelmeyecek.", 'why', { flag: 'met_riza', rel: -2 }]] },
      why: { t: "Tutuyorum. Kim tutacak? Karanlık olunca insanlar umudunu kaybediyor; umut kaybolunca kapılar kilitleniyor. Bir ışık yak evlat. Bir tane bile yeter. Pil, biraz hurda, odun; tezgâhta kurarsın.", o: [["Kampımızda bir ışık direği kuracağım.", 'end', { flag: 'riza_ask', toast: 'GÖREV: BEKÇİNİN IŞIĞI' }]] },
      waiting: { t: "Işık yandı mı?", o: [["Yandı Rıza Amca. Kampa bak.", 'lit', { flag: 'riza_light', rel: 30, morale: 8 }, { flag: 'light_built' }], ["Henüz değil.", 'end']] },
      lit: { t: "Gördüm! Uzaktan, karanlığın ortasında... Otuz yıldır gördüğüm en güzel lamba. Gelirim seninle, nöbeti bana bırak.", o: [["Gel Rıza Amca.", 'join', { join: true }], ["Burada mahalleni koru.", 'end', { give: { a12: 5 } }]] },
      join: { t: "*düdüğünü iki kez kısa öttürüyor* Bu 'her şey yolunda' demek.", o: [["Her şey yolunda.", 'end']] },
      after: { t: "Işığın hâlâ yanıyor. Pilini kontrol et, karanlık sinsi gelir.", o: [["Tamam.", 'end']] },
      again: { t: "Yine sen. Karanlık yine geldi.", o: [["Neden hâlâ nöbettesin?", 'why']] },
    } },
  { id: 'kuyumcu', name: 'Kuyumcu Sabri', role: 'ERZAĞINI SAKLAYAN KUYUMCU', look: { c: 0x5a5040, hat: 0, old: 1, hair: 0x6a6a6a }, armed: 'pistol', joinable: false, group: 'sabri', rel: -10,
    bio: 'Kırk yıl altın biriktirdi; şimdi bir kutu konserve etmiyor. Bodrumu erzak dolu ama kimseye vermiyor. Korkudan titreyen elleriyle tabancasını kasasının üstünde tutuyor.',
    likes: { a9: 2, pil: 6 }, loc: { b: 'h5', f: 1 },
    quest: { title: 'SABRİ\'NİN KAPISI', steps: [['sabri_ask', 'Sabri\'nin evinin kapısına ahşap barikat kur.'], ['sabri_done', 'Ödülünü almak için Sabri\'yle konuş.']] },
    entry: [['sabri_done', 'after'], ['sabri_ask', 'waiting'], ['met_sabri', 'again']],
    n: {
      start: { t: "Dur! Kasaya yaklaşma! ...Yağmacı değil misin? Ben Sabri, kuyumcu. Bak, altınım var. Bol. Beni korursan sana altın veririm.", o: [["Altın kimin işine yarar şimdi?", 'gold', { flag: 'met_sabri' }], ["Erzağın var mı?", 'food', { flag: 'met_sabri' }]] },
      gold: { t: "*şaşkın* Yarar... yaramalı. Kırk yıl biriktirdim. Bir şeye yaramalı, yoksa ben neye yaradım?", o: [["Erzağın var mı?", 'food']] },
      food: { t: "Var. Konserveler, un... Kimseye vermem. Herkes gelip yalvarıyor. Sana bir teklif: Evimin kapısına sağlam bir barikat kur, sana üç konserve veririm.", o: [["Anlaştık.", 'end', { flag: 'sabri_ask', toast: 'GÖREV: SABRİ\'NİN KAPISI' }], ["Erzağını açlarla paylaş, Sabri.", 'share', { rel: -5 }], ["Erzağını ver, yoksa alırım.", 'rob']] },
      share: { t: "Paylaşmak mı? Paylaşırsam bana ne kalır? ...Hayır. Hayır.", o: [["Düşün bunu.", 'end']] },
      rob: { t: "*tabancasını çekiyor, eli titriyor* Yaklaşma! Yaklaşma diyorum!", o: [["Tamam, sakin. Gidiyorum.", 'end', { rel: -10 }], ["*Üstüne yürü*", 'end', { hostile: true, morale: -8 }]] },
      waiting: { t: "Barikat? Kapımın önü hâlâ açık!", o: [["Barikatı kurdum, bak.", 'paid', { flag: 'sabri_done', rel: 20 }, { flag: 'sabri_barricade' }], ["Henüz değil.", 'end']] },
      paid: { t: "Sağlam. Gerçekten sağlam. Al, söz söz: üç konserve. ...Bir de şu bileziği al. Belki bir gün yine bir şeye yarar. Belki de sen bana bir şey öğrettin.", o: [["Sağ ol Sabri.", 'end', { give: { konserve: 3, altin: 1 } }]] },
      after: { t: "Barikatın sayesinde iki gecedir uyuyabiliyorum. Al, bir konserve daha.", o: [["Sağ ol.", 'end', { give: { konserve: 1 }, cd: 'gift', rel: 2 }], ["Erzağını Halil Hoca'yla paylaş.", 'share2', { rel: -2 }]] },
      share2: { t: "...Hoca'ya bir koli yollarım. Bir koli. Kimse duymasın.", o: [["Duymaz.", 'end', { morale: 5, flag: 'sabri_shared' }]] },
      again: { t: "Yine mi sen? Teklifim geçerli: Barikat karşılığı erzak.", o: [["Anlaştık.", 'end', { flag: 'sabri_ask' }], ["Altının hikâyesini anlat.", 'gold']] },
    } },
  { id: 'esra', name: 'Esra Yılmaz', role: 'BEBEĞİYLE YALNIZ ANNE', look: { c: 0x9a7a8a, hat: 2, hair: 0x4a2a1a }, armed: null, held: 'baby', joinable: true, noTarget: true, rel: 5,
    bio: 'Dört aylık bebeği Umut\'la Lale Apartmanı\'nın zemin katında saklanıyor. Eşi ilaç almak için karantina noktasına gitti, dönmedi. Sütü kesildi; iki gündür bebeğe şekerli su veriyor.',
    likes: { cikolata: 6, su: 8, cay: 8, mama: 30 }, loc: { b: 'muhtar', f: 1 },
    quest: { title: 'UMUT', steps: [['esra_ask', 'Esra\'nın bebeği aç. Bebek maması bul — Şifa Eczanesi deposu.'], ['esra_done', 'Mamayı Esra\'ya götür.']] },
    entry: [['esra_done', 'after'], ['esra_ask', 'waiting'], ['met_esra', 'again']],
    camp: ["Doğum gecesi hastane elektriksizdi. Hemşireler telefon ışığıyla doğurttu beni. Umut ilk ışığı bir telefon ekranında gördü.", "Bazen gece kalkıp nefes alıyor mu diye bakıyorum. Her gece. Bütün anneler böyle midir?", "Babası 'Umut, adı gibi olsun' demişti. Bazen onun yerine ben umut etmekten yoruluyorum."],
    n: {
      start: { t: "*bebeği sallıyor, sesi kısık* Lütfen yüksek sesle konuşma, yeni uyudu... Adı Umut. Dört aylık. Sütüm kesildi; iki gündür sadece şekerli su veriyorum.", o: [["Ne lazım?", 'need', { flag: 'met_esra' }], ["Babası nerede?", 'father', { flag: 'met_esra' }]] },
      father: { t: "Karantina noktasına gitti, ilaç almaya. Bir daha dönmedi. Belki bir yerde bekliyor. Belki de... *bebeğe bakıyor* Umut'un adını o koydu.", o: [["Ne lazım?", 'need']] },
      need: { t: "Mama. Toz mama. Hayri Bey'in eczanesinde vardı, ama depo kapalı. Ne olur...", o: [["Bulacağım.", 'end', { flag: 'esra_ask', toast: 'GÖREV: UMUT' }]] },
      waiting: { t: "Umut ağlamıyor artık. Bu daha kötü. Biliyor musun, bu daha kötü.", o: [["İşte mama.", 'milk', { take: { mama: 1 }, flag: 'esra_done', rel: 40, morale: 12 }, { item: { mama: 1 } }], ["Arıyorum.", 'end']] },
      milk: { t: "*hızla hazırlıyor, bebek emiyor* ...Yiyor. Yiyor! *ağlıyor* Teşekkür ederim. Teşekkür ederim. Bizi de götürür müsün? Kimseye yük olmam, söz. Umut sessiz bir bebek.", o: [["Elbette. Otobüste sıcak bir köşe var.", 'join', { join: true }], ["Burada güvende misiniz?", 'end']] },
      join: { t: "Umut'un ilk kelimesi 'otobüs' olursa şaşırma.", o: [["Haha.", 'end']] },
      after: { t: "Umut bugün gülümsedi. İlk defa.", o: [["*Bebeğe gülümse*", 'end', { morale: 6, cd: 'smile', rel: 2 }]] },
      again: { t: "*fısıltıyla* Yine sen. Umut uyuyor.", o: [["Ne lazım?", 'need']] },
    } },
  { id: 'pilot', name: 'Pilot Ece Tan', role: 'DÜŞEN KURTARMA PİLOTU', look: { c: 0x4a5a40, hat: 0, hair: 0x5a3a1a }, armed: 'pistol', joinable: true, skill: 'guard', rel: 0, hpStart: 45, sit: true,
    bio: 'Çocuk hastanesinden on iki çocuğu tahliye ederken helikopterin rotoru buzlandı ve düştüler. Çocuklar arka kapıdan kaçtı. Bacağı kırık; elinde güneye giden tek açık yolun haritası var.',
    likes: { ilk_yardim: 12, bandaj: 6, agri_kesici: 8, cay: 6 }, loc: { spot: 'ece' },
    quest: { title: 'DÜŞEN KURTARMA', steps: [['ece_ask', 'Pilot Ece\'nin bacağı kırık. İlk yardım çantası ya da iki bandaj götür.'], ['ece_done', 'Ece\'yi tedavi et.']] },
    entry: [['ece_done', 'after'], ['ece_ask', 'waiting'], ['met_ece', 'again']],
    camp: ["Yukarıdan bakınca şehir küçük, sakin, düzenli görünür. Aşağı inince hiçbiri doğru değilmiş.", "Çocuklardan biri, Kerem, kokpite gelip 'Abla, bulutların üstüne yağmur yağar mı?' diye sordu. Cevap veremeden düştük.", "Bir gün tekrar uçacağım. Kurtarma için. Bu sefer düşmeyeceğim."],
    n: {
      start: { t: "Dur... Silahım var ama kaldıracak gücüm yok. Sen sivilsin. Bu şehre kurtarma için gelmiştik. Kurtarılacak olana döndüm, ironik değil mi?", o: [["Ne oldu?", 'story', { flag: 'met_ece' }], ["Yardım lazım mı?", 'need', { flag: 'met_ece' }]] },
      story: { t: "Tahliye uçuşu. Çocuk hastanesinden on iki çocuk. Rotor buzlandı. Düştük. Çocuklar arka kapıdan atladılar, kaçtılar; ben bağırdım, durmadılar. Kimini sonradan gördüm. Kimini görmedim.", o: [["Yardım lazım mı?", 'need']] },
      need: { t: "Bacağım kırık. Atel yaptım ama enfeksiyon başlarsa... Bir ilk yardım çantası ya da iki bandaj. Karşılığında: Elimde güneye giden yolun haritası var. Köprüler yıkık, ama eski sahil yolu açık.", o: [
        ["Getireceğim.", 'end', { flag: 'ece_ask', toast: 'GÖREV: DÜŞEN KURTARMA' }], ["Al, ilk yardım çantası.", 'heal', { take: { ilk_yardim: 1 }, flag: ['ece_ask', 'ece_done'], rel: 35, healNpc: 50, give: { harita: 1 } }, { item: { ilk_yardim: 1 } }],
        ["Al, iki bandaj.", 'heal', { take: { bandaj: 2 }, flag: ['ece_ask', 'ece_done'], rel: 28, healNpc: 35, give: { harita: 1 } }, { item: { bandaj: 2 } }]] },
      waiting: { t: "Getirdin mi?", o: [["Al, ilk yardım çantası.", 'heal', { take: { ilk_yardim: 1 }, flag: 'ece_done', rel: 35, healNpc: 50, give: { harita: 1 } }, { item: { ilk_yardim: 1 } }], ["Al, iki bandaj.", 'heal', { take: { bandaj: 2 }, flag: 'ece_done', rel: 28, healNpc: 35, give: { harita: 1 } }, { item: { bandaj: 2 } }], ["Henüz yok.", 'end']] },
      heal: { t: "*dişlerini sıkıyor* ...Tamam. Nefes alabiliyorum. Al haritayı. Güneyde bir sığınak olduğu söyleniyordu: Akliman. Oraya ulaşırsan, belki çocuklardan biri de oradadır. Beni de götür. Yürüyemiyorum ama nişan alabiliyorum.", o: [["Gel Ece.", 'join', { join: true }], ["Burada dinlen.", 'end']] },
      join: { t: "Bana rütbemle hitap etme. Rütbeler helikopterle birlikte düştü.", o: [["Peki Ece.", 'end']] },
      after: { t: "Harita sende. Sahil yolu; köprüyü geçme. Haritayla yolu bilirsen yakıtın da daha az gider.", o: [["Anlaşıldı.", 'end']] },
      again: { t: "Yine sen. Bacağım hâlâ burada, ben de.", o: [["Ne oldu?", 'story'], ["Yardım lazım mı?", 'need']] },
    } },
];
const EXTRAS = [
  { id: 'zorba1', name: 'Cemil\'in Adamı', role: 'ZORBA GRUP', look: { c: 0x2a2a2a, hat: 2, beard: 1 }, armed: 'axe', group: 'zorba', rel: -30, loc: { spot: 'zorba1' },
    n: { start: { t: "Benimle değil, Cemil'le konuş. Ve elini baltandan çek.", o: [] } } },
  { id: 'zorba2', name: 'Cemil\'in Adamı', role: 'ZORBA GRUP', look: { c: 0x3a3028, hat: 3 }, armed: 'pistol', group: 'zorba', rel: -30, loc: { spot: 'zorba2' },
    n: { start: { t: "Patron ateşin başında. Yavaş hareket et.", o: [] } } },
  { id: 'iz1', name: 'İzci Hakan', role: 'CEMİL\'İN İZCİSİ', look: { c: 0x2e2e34, hat: 2, beard: 1 }, armed: 'shotgun', group: 'iz', rel: -20, hidden: true, loc: { spot: 'iz1' },
    n: { start: { t: "Selin'i biliyorsun. Bizim malımızı çaldı. Ya kızı verirsin ya da bedelini ödersin.", o: [
      ["Al, iki bidon benzin. Gidin.", 'paid', { take: { benzin: 2 }, flag: 'selin_resolved', ev: 'izLeave' }, { item: { benzin: 2 } }],
      ["Selin'i alın.", 'handed', { flag: ['selin_resolved', 'selin_handed'], ev: 'handSelin', morale: -25 }, { flag: 'selin_join' }],
      ["Ne kızı vereceğim ne bedel. Gidin.", 'end', { hostile: true, flag: 'selin_resolved' }]] },
      paid: { t: "Akıllıca. Cemil'e söyleyeceğim, hesap kapandı.", o: [["Gidin.", 'end']] },
      handed: { t: "*Selin'i kolundan çekiyorlar. Arkasından sana bakıyor ama tek kelime etmiyor.*", o: [["...", 'end']] } } },
  { id: 'iz2', name: 'İzci Murat', role: 'CEMİL\'İN İZCİSİ', look: { c: 0x3a3a30, hat: 1 }, armed: 'axe', group: 'iz', rel: -20, hidden: true, loc: { spot: 'iz2' },
    n: { start: { t: "Hakan konuşur. Ben beklerim.", o: [] } } },
];
const ALL_STORIES = [...STORIES, ...EXTRAS];
const SKILL_NAMES = { medic: 'SAĞLIKÇI', mechanic: 'TAMİRCİ', cook: 'AŞÇI', music: 'MÜZİSYEN', teacher: 'ÖĞRETMEN', scavenger: 'ERZAK AVCISI', guard: 'NÖBETÇİ', engineer: 'MÜHENDİS' };
const JOB_NAMES = { follow: 'TAKİPTE', wait: 'BEKLİYOR', guard: 'NÖBETTE', rest: 'DİNLENİYOR', repair: 'TAMİRDE', scavenge: 'ERZAK ARIYOR' };

/* Diyalog sistemi: düğüm seçimi, seçenek filtreleme, gereksinim/etki uygulama — tamamen mantık katmanında. */
class Dialogue {
  constructor(state) { this.st = state; }
  flagOk(p, f) { if (f.startsWith('item:')) return (p.inv[f.slice(5)] || 0) > 0 || this.st.flags.has('had_' + f.slice(5)); return this.st.flags.has(f); }
  entryNode(p, h) { const s = h.story; if (s.entry) for (const [f, node] of s.entry) if (this.flagOk(p, f)) return node; return 'start'; }
  start(p, h) {
    if (h.hostile || !h.alive) return false;
    this.st.dialogue = { pid: p.id, hid: h.id, node: this.entryNode(p, h), entry: true };
    h.met = true; h.talkFace = true;
    this.st.emit({ type: 'dialogue', hid: h.id }); return true;
  }
  reqCheck(p, h, req) {
    if (!req) return { show: true, ok: true };
    if (req.flag && !this.st.flags.has(req.flag)) return { show: false };
    if (req.noFlag && this.st.flags.has(req.noFlag)) return { show: false };
    if (req.rel !== undefined && h.rel < req.rel) return { show: true, ok: false, why: `İLİŞKİ: ${relTier(req.rel)[1]} GEREKLİ` };
    if (req.item) for (const [id, n] of Object.entries(req.item)) if ((p.inv[id] || 0) < n) return { show: true, ok: false, why: `GEREKLİ: ${n}× ${ITEMS[id].n}` };
    return { show: true, ok: true };
  }
  jobOpts(p, h) {
    const s = h.story, o = [], home = this.st.vehicles.some(v => v.spec.home), adult = !s.child && !s.noTarget;
    const J = (job, t, ok = true, why = null) => o.push({ t, go: 'end', fx: { job }, ok, why });
    if (h.job !== 'follow') J('follow', 'Benimle gel.');
    if (h.job !== 'wait') J('wait', 'Burada bekle.');
    if (adult && home) J('guard', 'Otobüsün başında nöbet tut.', !!h.armed, h.armed ? null : 'SİLAHI YOK');
    J('rest', 'Ateş başında / araçta dinlen.');
    if (s.skill === 'mechanic' || s.skill === 'engineer') J('repair', 'Araçları tamir et.');
    if (adult) { const cd = (this.st.cds[h.id + ':scav'] || -1) > this.st.time; J('scavenge', 'Erzak aramaya git. (birkaç saat)', !cd && h.hp > 40, cd ? 'YENİ DÖNDÜ, DİNLENMELİ' : h.hp <= 40 ? 'ÇOK YARALI' : null); }
    o.push({ t: 'Gruptan ayrıl.', go: 'end', fx: { leave: true }, ok: true });
    o.push({ t: 'Vazgeç.', go: 'back', ok: true });
    return o;
  }
  view() {
    const d = this.st.dialogue; if (!d) return null;
    const p = this.st.players.get(d.pid), h = this.st.humanById(d.hid), s = h.story;
    if (d.node === 'gift') return { h, text: 'Ne vermek istersin?', opts: this.giftOpts(p, h) };
    if (d.node === 'jobs') return { h, text: `${h.name} senden ne yapmasını istediğini bekliyor. (Şu an: ${JOB_NAMES[h.job] || 'TAKİPTE'})`, opts: this.jobOpts(p, h) };
    const node = s.n[d.node] || s.n.start;
    const opts = [];
    for (const o of node.o) { const r = this.reqCheck(p, h, o[3]); if (r.show) opts.push({ t: o[0], go: o[1], fx: o[2], ok: r.ok, why: r.why }); }
    if (d.entry && !s.group) {
      if (h.party) opts.push({ t: 'Bir iş ver…', go: 'jobs', ok: true });
      else if (s.joinable && !opts.some(o => o.fx && o.fx.join)) { const can = h.rel >= 25; opts.push({ t: 'Bize katıl.', go: 'end', fx: { join: true }, ok: can, why: can ? null : 'İLİŞKİ: DOST GEREKLİ' }); }
      if (GIFTABLE.some(id => (p.inv[id] || 0) > 0)) opts.push({ t: 'Hediye ver…', go: 'gift', ok: true });
    }
    if (!opts.some(o => o.go === 'end' && !o.fx)) opts.push({ t: 'Hoşça kal.', go: 'end', ok: true });
    return { h, text: node.t, opts };
  }
  giftOpts(p, h) {
    const o = [];
    for (const id of GIFTABLE) {
      const have = p.inv[id] || 0; if (!have) continue;
      const n = ITEMS[id].k === 'ammo' ? Math.min(have, 6) : 1;
      const base = (h.story.likes && h.story.likes[id]) || (ITEMS[id].k === 'ammo' ? 2 : 4), gain = Math.max(1, Math.round(base / (1 + (h.gifts || 0) * 0.35)));
      o.push({ t: `${n}× ${ITEMS[id].n} ver (+${gain} ilişki)`, go: 'gift', fx: { take: { [id]: n }, rel: gain, gift: true }, ok: true });
      if (o.length >= 5) break;
    }
    o.push({ t: 'Vazgeç.', go: 'back', ok: true });
    return o;
  }
  choose(i) {
    const d = this.st.dialogue; if (!d) return;
    const v = this.view(); const o = v && v.opts[i]; if (!o || !o.ok) return;
    const p = this.st.players.get(d.pid), h = this.st.humanById(d.hid);
    if (o.fx) this.st.applyFx(p, h, o.fx);
    if (!this.st.dialogue) return;
    if (o.go === 'end' || h.hostile || !h.alive) { this.end(); return; }
    if (o.go === 'back') { d.node = this.entryNode(p, h); d.entry = true; }
    else { d.node = o.go; d.entry = o.go === this.entryNode(p, h); }
    this.st.emit({ type: 'dialogueNode', hid: h.id });
  }
  end() { const d = this.st.dialogue; if (d) { const h = this.st.humanById(d.hid); if (h) h.talkFace = false; } this.st.dialogue = null; this.st.emit({ type: 'dialogueEnd' }); }
}
