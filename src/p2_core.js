<script type="module">
/* =====================================================================
   SON DURAK — Sivil Hayatta Kalma ve Hareketli Ev Simülasyonu — TAM SÜRÜM
   %100 prosedürel: Three.js + Vanilla JS + Canvas + Web Audio API
   ---------------------------------------------------------------------
   MİMARİ (katmanlar birbirinden bağımsız):
   [MANTIK]  MapGen, GameState, NavGrid (katlı akış alanı), SpatialGrid,
             Dialogue/Story, envanter, araç fiziği, hayatta kalma, zaman
             → THREE'ye bağımlı değil; ileride sunucuda (Node) çalışabilir.
   [GİRDİ]   InputManager + kaynaklar (Klavye/Fare, Dokunmatik-stub)
             → PlayerCommand + Action (ağ üzerinden gönderilebilir veri).
   [OTURUM]  LocalSession (offline). NetworkSession aynı arayüzle eklenebilir.
   [GÖRSEL]  WorldView (katlı binalar, su), ZombieView / HumanView (tek
             InstancedMesh + GPU iskelet), araçlar, efektler, post-process,
             sinematik kamera → sadece state okur.
   [SES]     AudioEngine — tamamen sentez (dosya yok).
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ============================ 0. KONFİG ============================ */
const URLP = new URLSearchParams(location.search);
// Platform: giriş ekranında oyuncu seçer (?platform=mobile|pc), seçim hatırlanır; ilk girişte cihaz algılanır.
const HW_TOUCH = navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches;
const AUTO_MOBILE = HW_TOUCH || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
const PLATFORM = (() => { const q = URLP.get('platform'); if (q === 'mobile' || q === 'pc') { try { localStorage.setItem('sd_platform', q); } catch (e) { } return q; }
  let s = null; try { s = localStorage.getItem('sd_platform'); } catch (e) { } return s === 'mobile' || s === 'pc' ? s : (AUTO_MOBILE ? 'mobile' : 'pc'); })();
const IS_MOBILE = PLATFORM === 'mobile';
const IS_TOUCH = IS_MOBILE;
if (typeof document !== 'undefined' && document.body) document.body.classList.toggle('mobile', IS_MOBILE);
const GFX = {
  high: { antialias: true, moonShadow: 2048, spotShadow: 1024, snowFrac: 1, post: true, pr: Math.min(window.devicePixelRatio || 1, 2) },
  low: { antialias: false, moonShadow: 1024, spotShadow: 512, snowFrac: 0.4, post: false, pr: 1 },
};
const CONFIG = {
  seed: 2311,
  fixedDt: 1 / 60,
  gfx: IS_MOBILE || URLP.has('low') ? 'low' : 'high',
  snowMax: IS_MOBILE ? 4000 : 12000, groundSeg: IS_MOBILE ? 100 : 160, zombies: IS_MOBILE ? 64 : 104,
  player: { radius: 0.34, walk: 3.1, sprint: 5.2, crouch: 1.6, accel: 8, hp: 100 },
  cam: { min: 7, max: 36, start: 15, fov: 44 },
  world: { size: 470, bounds: 150 },
  flash: { angle: 0.46, range: 28, intensity: 58 },
  time: { start: 9 * 60 + 15, minPerSec: 1 },          // 1 gerçek saniye = 1 oyun dakikası (uyurken ×60)
  zombie: { radius: 0.32, hp: 100, wander: 0.5, chase: [2.2, 3.1], runner: 4.1, runnerChance: 0.1,
    attackRange: 1.0, attackDmg: [6, 12], attackCd: 1.15, hearShot: 44, chaseShot: 18, hearStep: 10, sightNight: 18, sightDay: 13, feel: 3.0, corpseLife: 40 },
  party: { max: 7 },
  floorH: 3,
  sep: { human: 1.0, hard: 0.7 },                     // kişisel mesafe (yönlendirme) ve sert alt sınır
};
const BTN = { FIRE: 1, RELOAD: 2, CROUCH: 4, FLASH: 8, SPRINT: 16, INTERACT: 32, HORN: 64 };
// Silahlar: balta yakın dövüş (sessiz). Ateşli silahlar nadir ve gürültülü.
const WEAPONS = {
  axe: { name: 'BALTA', mode: 'YAKIN DÖVÜŞ · SESSİZ', melee: true, dmg: [42, 64], reach: 1.65, arc: 1.1, cd: 0.62, noise: 0.12, slot: 1, tire: 0.35 },
  pistol: { name: 'TABANCA (9mm)', mode: 'YARI OTOMATİK', ammo: 'a9', mag: 8, rpm: 320, auto: false, reload: 1.5, dmg: [24, 32], pellets: 1, spread: 1.25, range: 40, kick: 0.016, noise: 0.75, slot: 2 },
  rifle: { name: 'AV TÜFEĞİ', mode: 'SÜRGÜLÜ · 5 FİŞEK', ammo: 'a762', mag: 5, rpm: 52, auto: false, reload: 2.8, dmg: [70, 95], pellets: 1, spread: 0.55, range: 70, kick: 0.03, noise: 1.15, slot: 3 },
  shotgun: { name: 'POMPALI', mode: 'POMPALI · 5 FİŞEK', ammo: 'a12', mag: 5, rpm: 75, auto: false, reload: 3.2, dmg: [12, 17], pellets: 8, spread: 3.4, range: 24, kick: 0.035, noise: 1.25, slot: 4 },
};
const WEAPON_ORDER = ['axe', 'pistol', 'rifle', 'shotgun'];
// Eşyalar: k = tür. Tüketilebilirler envanterden kullanılır; görev eşyaları diyaloglarda istenir.
const ITEMS = {
  a9: { n: '9mm Mermi', k: 'ammo', ic: '▮', d: 'Tabanca mermisi.' },
  a762: { n: 'Av Mermisi', k: 'ammo', ic: '▮', d: 'Av tüfeği için ağır mermi.' },
  a12: { n: 'Pompalı Fişeği', k: 'ammo', ic: '▮', d: '12 kalibre saçma.' },
  konserve: { n: 'Konserve', k: 'food', ic: '◘', d: 'Soğuk yenir. Açlık +30.', food: 30 },
  kraker: { n: 'Kraker', k: 'food', ic: '◘', d: 'Açlık +14.', food: 14 },
  cikolata: { n: 'Çikolata', k: 'food', ic: '◘', d: 'Açlık +10, moral +8.', food: 10, morale: 8 },
  recel: { n: 'Ev Reçeli', k: 'food', ic: '◘', d: 'Açlık +14, moral +6.', food: 14, morale: 6 },
  cig_et: { n: 'Çiğ Et', k: 'food', ic: '◘', d: 'Ateşte/sobada pişir. Çiğ yenirse açlık +10, moral −8.', food: 10, morale: -8, cook: 'pismis_et' },
  pismis_et: { n: 'Pişmiş Et', k: 'food', ic: '◘', d: 'Açlık +45, ısı +6, moral +5.', food: 45, warm: 6, morale: 5 },
  patates: { n: 'Patates', k: 'food', ic: '◘', d: 'Pişir. Çiğ: açlık +6.', food: 6, cook: 'haslama' },
  haslama: { n: 'Haşlanmış Patates', k: 'food', ic: '◘', d: 'Açlık +26, ısı +10.', food: 26, warm: 10, morale: 2 },
  corba: { n: 'Çorba Konservesi', k: 'food', ic: '◘', d: 'Isıtırsan daha iyi. Açlık +20.', food: 20, cook: 'sicak_corba' },
  sicak_corba: { n: 'Sıcak Çorba', k: 'food', ic: '◘', d: 'Açlık +30, ısı +30, can +8, moral +6.', food: 30, warm: 30, hp: 8, morale: 6 },
  tarhana: { n: 'Tarhana Çorbası', k: 'food', ic: '◘', d: 'Nadide Nine\'nin elinden. Açlık +35, ısı +30, moral +12.', food: 35, warm: 30, morale: 12 },
  su: { n: 'Su Şişesi', k: 'drink', ic: '◊', d: 'Susuzluk +40.', water: 40 },
  kar_suyu: { n: 'Kar Suyu', k: 'drink', ic: '◊', d: 'Buz gibi. Kaynatman iyi olur. Susuzluk +25, ısı −10.', water: 25, warm: -10, cook: 'kaynamis_su' },
  kaynamis_su: { n: 'Kaynamış Su', k: 'drink', ic: '◊', d: 'Susuzluk +40, ısı +8.', water: 40, warm: 8 },
  cay: { n: 'Termos Çay', k: 'drink', ic: '◊', d: 'Susuzluk +20, ısı +25, moral +6.', water: 20, warm: 25, morale: 6 },
  bandaj: { n: 'Bandaj', k: 'med', ic: '✚', d: 'Kanamayı durdurur, can +8.', hp: 8, stop: true },
  ilk_yardim: { n: 'İlk Yardım Çantası', k: 'med', ic: '✚', d: 'Can +45, kanamayı durdurur.', hp: 45, stop: true },
  antibiyotik: { n: 'Antibiyotik', k: 'med', ic: '✚', d: 'Enfeksiyon ve zatürreye karşı. Bazı insanların hayatı buna bağlı.', hp: 5 },
  agri_kesici: { n: 'Ağrı Kesici', k: 'med', ic: '✚', d: 'Can +10, moral +4.', hp: 10, morale: 4 },
  kalp_ilaci: { n: 'Kalp İlacı', k: 'med', ic: '✚', d: 'Bir kutu kalp hapı. Senin işine yaramaz — ama birinin hayatı bu kutuya bağlı olabilir.' },
  mama: { n: 'Bebek Maması', k: 'quest', ic: '◆', d: 'Yarım kutu toz mama. Altın değerinde.' },
  odun: { n: 'Odun', k: 'mat', ic: '▤', d: 'Ateş, soba, barikat ve mobilya için.' },
  hurda: { n: 'Metal Hurda', k: 'mat', ic: '▤', d: 'Zırh plakası, duvar, soba için. Araç enkazlarından sökülür.' },
  tel: { n: 'Dikenli Tel', k: 'mat', ic: '▤', d: 'Tuzak yapımında kullanılır.' },
  benzin: { n: 'Benzin Bidonu', k: 'tool', ic: '▣', d: 'Bir araca %35 yakıt.' },
  tamir_kiti: { n: 'Tamir Kiti', k: 'tool', ic: '▣', d: 'Bir aracın motorunu %35 onarır.' },
  pil: { n: 'Pil Paketi', k: 'tool', ic: '▣', d: 'Fener pilini %100 doldurur. Işık direği için de gerekir.' },
  kaynak: { n: 'Kaynak Makinesi', k: 'tool', ic: '⚒', d: 'Kaynak maskesiyle birlikte. Araçlara zırh plakası kaynaklamanı sağlar. Harcanmaz.' },
  kitap: { n: 'Kitap', k: 'book', ic: '❐', d: 'Okumak moralini yükseltir (otur ve oku).' },
  el_kitabi: { n: 'Hayatta Kalma El Kitabı', k: 'book', ic: '❐', d: 'Ateşi uzun yakmanın, suyu arıtmanın yolları. Moral +, ateş daha uzun yanar.' },
  atki: { n: 'Yün Atkı', k: 'wear', ic: '❖', d: 'Takılı: soğuk kaybı %35 azalır. Nadide Nine ördü.' },
  tavsan: { n: 'Pamuk (Oyuncak Tavşan)', k: 'quest', ic: '◆', d: 'Bir kulağı dikilmiş, pembe kurdeleli bir tavşan. Bir çocuğun en değerli eşyası.' },
  yolcu_listesi: { n: 'Tahliye Yolcu Listesi', k: 'quest', ic: '◆', d: 'Tahliye otobüsünün listesi. "AYDIN, Elif (6) — Gölbaşı Kampı, SAĞ" yazıyor.' },
  depo_anahtari: { n: 'Eczane Depo Anahtarı', k: 'quest', ic: '◆', d: 'Şifa Eczanesi ilaç deposunun anahtarı.' },
  mektup: { n: 'Hayri Bey\'in Mektubu', k: 'quest', ic: '◆', d: '"Kızım Leyla\'ya. Kapıyı kimseye kapatmadım..."' },
  ayakkabi: { n: 'Kırmızı Çocuk Ayakkabısı', k: 'quest', ic: '◆', d: 'Karantina çitinin dibinde bulundu. Tek tek.' },
  rozet: { n: 'Polis Rozeti', k: 'quest', ic: '◆', d: 'Sicil 1187 — Komiser Yavuz\'un ortağı Komiser Muavini Selim Demir.' },
  tasma: { n: 'Köpek Tasması', k: 'quest', ic: '◆', d: 'Üzerinde "KARABAŞ" yazıyor.' },
  telsiz_parcasi: { n: 'Verici Modülü', k: 'quest', ic: '◆', d: 'Karakol telsiz odasından. Radyo kulesi için.' },
  kamera: { n: 'Gazeteci Kamerası', k: 'quest', ic: '◆', d: 'Hafıza kartı sağlam. Çitte yaşananların görüntüleri.' },
  otobus_anahtari: { n: 'Otobüs Anahtarı', k: 'quest', ic: '◆', d: 'Anahtarlıkta küçük bir nazar boncuğu ve "MAVİ GELİN" yazıyor.' },
  defter: { n: 'Resim Defteri', k: 'quest', ic: '◆', d: 'Kapağında yıldız çıkartmaları olan bir defter. Her sayfada bir otobüs, her otobüste el sallayan insanlar.' },
  boya: { n: 'Mum Boya Kutusu', k: 'quest', ic: '◆', d: 'On iki renkli, yarısı kırık mum boyalar. Mavi olanı neredeyse bitmiş.' },
  resim: { n: 'Çocuk Resmi', k: 'quest', ic: '◆', d: 'Mum boyalarla: bir otobüs, bir güneş ve "Nermin Öğretmenim" yazısı. İmza: Deniz.' },
  kamyonet_anahtari: { n: 'Zırhlı Kamyonet Anahtarı', k: 'quest', ic: '◆', d: 'Karakolun zırhlı kamyonetinin kontağı.' },
  harita: { n: 'Pilot Haritası', k: 'quest', ic: '◆', d: 'Güneye giden, köprüleri yıkık olmayan tek yol işaretli.' },
  saz_teli: { n: 'Saz Teli', k: 'quest', ic: '◆', d: 'Bir takım yeni bağlama teli.' },
  altin: { n: 'Altın Bilezik', k: 'quest', ic: '◆', d: 'Eskiden bir ev parasıydı. Şimdi bir kutu konserve etmez.' },
  tabanca_w: { n: 'Tabanca', k: 'weapon', ic: '▲', d: 'Kuşanmak için kullan.', w: 'pistol' },
  tufek_w: { n: 'Av Tüfeği', k: 'weapon', ic: '▲', d: 'Kuşanmak için kullan.', w: 'rifle' },
  pompali_w: { n: 'Pompalı Tüfek', k: 'weapon', ic: '▲', d: 'Kuşanmak için kullan.', w: 'shotgun' },
};
const GIFTABLE = ['konserve', 'kraker', 'cikolata', 'recel', 'pismis_et', 'sicak_corba', 'su', 'cay', 'bandaj', 'ilk_yardim', 'agri_kesici', 'kitap', 'pil', 'odun', 'a9'];
// İnşa / tarif: where 'out' = dışarı (zemine), 'bus' = ev-araç yuvası. bench = tezgâh gerekir.
const RECIPES = {
  barikat: { n: 'Ahşap Barikat', where: 'out', cost: { odun: 3 }, d: 'Kapı ve geçitleri kapatır. Zombiler kırana kadar tutar.', hp: 140, size: [1.7, 0.28, 2.0] },
  metal_duvar: { n: 'Hurda Metal Duvar', where: 'out', cost: { hurda: 4 }, bench: true, d: 'Sağlam engel. Barikattan iki kat dayanıklı.', hp: 320, size: [2.4, 0.3, 2.2] },
  tel_tuzak: { n: 'Dikenli Tel Tuzağı', where: 'out', cost: { tel: 1, odun: 1 }, d: 'Üzerinden geçen zombileri yavaşlatır ve yaralar.', size: [2.2, 1.0, 0] },
  kamp_atesi: { n: 'Kamp Ateşi', where: 'out', cost: { odun: 3 }, d: 'Isınma, yemek pişirme, ışık. Odun ekleyerek beslenir.', size: [1.0, 1.0, 0.4] },
  su_varili: { n: 'Kar Suyu Varili', where: 'out', cost: { hurda: 2 }, d: 'Kar yağdıkça su toplar.', size: [0.8, 0.8, 1.0] },
  isik_diregi: { n: 'Aydınlatma Direği', where: 'out', cost: { hurda: 2, pil: 1, odun: 2 }, bench: true, d: 'Kampı gece aydınlatır. Pil zamanla biter.', size: [0.4, 0.4, 4.2] },
  tezgah: { n: 'Tamir Tezgâhı', where: 'out', cost: { odun: 4, hurda: 2 }, d: 'Metal işleri için gerekir (duvar, soba, direk).', size: [1.8, 0.8, 0.9] },
  soba: { n: 'Odun Sobası', where: 'bus', cost: { hurda: 4, odun: 2 }, bench: true, d: 'İçerisi sıcak kalır, yemek pişirilir. Bacasından duman tüter.' },
  ranza: { n: 'Ranza', where: 'bus', cost: { odun: 6 }, d: 'Uyumak için. İki kişi yatar.' },
  dolap: { n: 'Erzak Dolabı', where: 'bus', cost: { odun: 4 }, d: 'Ortak depo. Erzak arayan dostlar buluntuyu buraya bırakır.' },
  bus_tezgah: { n: 'Çalışma Tezgâhı', where: 'bus', cost: { odun: 3, hurda: 2 }, d: 'Araçtaki tezgâh — metal işleri için.' },
  kitaplik: { n: 'Kitaplık', where: 'bus', cost: { odun: 3 }, d: 'Burada okumak moralini daha çok yükseltir.' },
  gaz_lambasi: { n: 'Gaz Lambası', where: 'bus', cost: { hurda: 1, benzin: 1 }, d: 'İçeriyi sıcak bir ışıkla aydınlatır.' },
};
const BUILD_ORDER = ['barikat', 'metal_duvar', 'tel_tuzak', 'kamp_atesi', 'su_varili', 'isik_diregi', 'tezgah', 'soba', 'ranza', 'dolap', 'bus_tezgah', 'kitaplik', 'gaz_lambasi'];
// Araç tipleri (mantık). Uzunluk yerel X ekseni boyunca; +Z yerel = sağ taraf.
// home: araç içine girilebilir, mobilya yuvaları vardır (STILL tarzı hareketli ev).
const VEH = {
  bus: { name: 'ŞEHİRLERARASI OTOBÜS', len: 10.4, wid: 2.55, accel: 3.6, max: 13, rev: 3, turn: 0.85, thirst: 2.0, armor: 1.4, seats: 10, grip: 5, key: 'otobus_anahtari', wheelR: 0.55,
    home: { hx: 5.0, hz: 1.12, door: [2.9, 4.1], driver: [4.25, -0.6], exit: [3.5, 0.4], slots: [[-3.9, -0.68], [-2.0, -0.68], [-0.1, -0.68], [-3.9, 0.68], [-2.0, 0.68], [-0.1, 0.68], [1.8, -0.68]] } },
  van: { name: 'GAZELLE KARGO MİNİBÜSÜ', len: 5.4, wid: 2.05, accel: 5.4, max: 17, rev: 4, turn: 1.35, thirst: 1.25, armor: 1.1, seats: 3, grip: 5, wheelR: 0.4,
    home: { hx: 1.55, hz: 0.82, door: [-1.4, -0.3], back: true, driver: [1.95, -0.45], exit: [-0.85, 0.15], slots: [[-1.05, -0.45], [0.55, -0.45], [0.55, 0.45]] } },
  jeep: { name: 'UAZ-469 ARAZİ', len: 4.0, wid: 1.9, accel: 7.5, max: 19, rev: 5, turn: 1.9, thirst: 1.0, armor: 1.0, seats: 4, grip: 6, wheelR: 0.42 },
  niva: { name: 'LADA NİVA', len: 3.8, wid: 1.72, accel: 8, max: 21, rev: 5, turn: 2.0, thirst: 0.8, armor: 0.85, seats: 4, grip: 6.5, wheelR: 0.36 },
  sedan: { name: 'TOFAŞ ŞAHİN', len: 4.3, wid: 1.72, accel: 8.5, max: 23, rev: 5, turn: 1.7, thirst: 0.8, armor: 0.7, seats: 4, grip: 4.5, wheelR: 0.33 },
  truck: { name: 'ZIRHLI POLİS KAMYONETİ', len: 5.6, wid: 2.3, accel: 5.0, max: 15, rev: 4, turn: 1.3, thirst: 1.6, armor: 2.6, seats: 6, grip: 7, key: 'kamyonet_anahtari', wheelR: 0.5 },
};
const REL_TIERS = [[-100, 'DÜŞMAN', '#d24b3c'], [-40, 'ŞÜPHECİ', '#d08a3c'], [-10, 'NÖTR', '#9aa8ba'], [25, 'DOST', '#7fc47a'], [60, 'SADIK AİLE', '#e8d48c']];
const relTier = v => { let t = REL_TIERS[0]; for (const r of REL_TIERS) if (v >= r[0]) t = r; return t; };
// Gazete manşetleri (yerdeki gazeteler, okunabilir)
const HEADLINES = [
  ['SALGIN KONTROL ALTINDA', 'Bakanlık: "Paniğe gerek yok, evlerinizde kalın."'],
  ['SOKAĞA ÇIKMA YASAĞI SÜRESİZ UZATILDI', 'Valilik açıklaması: Yasağı ihlal edenler hakkında işlem yapılacak.'],
  ['HASTANELER KAPILARINI KAPATTI', 'Acil servislerde kuyruk kilometrelerce. Sağlık çalışanları yorgun düştü.'],
  ['TAHLİYE OTOBÜSLERİ YARIN SABAH KALKIYOR', 'Çocuklu aileler önceliklidir. Yanınıza tek çanta alın.'],
  ['SU ŞEBEKESİ GÜVENLİ', 'Belediye: "Musluk suyu içilebilir." Vatandaşlar inanmıyor.'],
  ['BAŞKENTLE BAĞLANTI KESİLDİ', 'Son baskı. Matbaa çalışanları evlerine gönderildi.'],
  ['ISIRILANLARI SAKLAMAYIN', 'Yetkililer, enfekte yakınlarını bildirmeyenlerin topluma zarar verdiğini söyledi.'],
  ['SON BASKI: BİZİ UNUTMAYIN', 'Bu gazete matbaada kalan son kâğıtla basılmıştır.'],
];

/* ============================ 1. YARDIMCI ============================ */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
const dampAngle = (a, b, l, dt) => a + angDiff(a, b) * (1 - Math.exp(-l * dt));
const lerpAngle = (a, b, t) => a + angDiff(a, b) * t;
function mulberry32(s) { return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash1(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash1(i), hash1(i + 1), u) * 2 - 1; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmtTime = min => { const m = Math.floor(min) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
// Dere merkez hattı (mantık + görsel ortak)
const streamX = z => 62 + 3.5 * Math.sin(z * 0.045);
const STREAM_HW = 1.75;

/* ===================== 2. ÇARPIŞMA (MANTIK) ===================== */
function makeOBB(x, z, w, d, rot = 0, extra = {}) {
  return { x, z, hw: w / 2, hd: d / 2, rot, c: Math.cos(rot), s: Math.sin(rot), h: 3, fl: 0, ...extra };
}
function pointInOBB(x, z, o, m = 0) {
  const dx = x - o.x, dz = z - o.z, lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
  return Math.abs(lx) <= o.hw + m && Math.abs(lz) <= o.hd + m;
}
function resolveCircleOBB(p, r, o) {
  const dx = p.x - o.x, dz = p.z - o.z;
  const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
  const cx = clamp(lx, -o.hw, o.hw), cz = clamp(lz, -o.hd, o.hd);
  const ex = lx - cx, ez = lz - cz, d2 = ex * ex + ez * ez;
  if (d2 > r * r) return 0;
  let nx, nz, pen;
  if (d2 > 1e-9) { const d = Math.sqrt(d2); nx = ex / d; nz = ez / d; pen = r - d; }
  else {
    const px = o.hw - Math.abs(lx), pz = o.hd - Math.abs(lz);
    if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; pen = px + r; } else { nx = 0; nz = Math.sign(lz) || 1; pen = pz + r; }
  }
  p.x += (nx * o.c + nz * o.s) * pen;
  p.z += (-nx * o.s + nz * o.c) * pen;
  return pen;
}
function rayOBB(ox, oz, dx, dz, o, maxT) {
  const rx = ox - o.x, rz = oz - o.z;
  const lox = rx * o.c - rz * o.s, loz = rx * o.s + rz * o.c;
  const ldx = dx * o.c - dz * o.s, ldz = dx * o.s + dz * o.c;
  let tmin = 0, tmax = maxT;
  if (Math.abs(ldx) < 1e-9) { if (lox < -o.hw || lox > o.hw) return -1; }
  else { let t1 = (-o.hw - lox) / ldx, t2 = (o.hw - lox) / ldx; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return -1; }
  if (Math.abs(ldz) < 1e-9) { if (loz < -o.hd || loz > o.hd) return -1; }
  else { let t1 = (-o.hd - loz) / ldz, t2 = (o.hd - loz) / ldz; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) return -1; }
  return tmin;
}
class SpatialGrid {
  constructor(cell = 4) { this.cell = cell; this.cells = new Map(); this.stamp = 0; }
  key(ix, iz) { return (ix + 4096) * 8192 + (iz + 4096); }
  insert(o) {
    const ex = Math.abs(o.c) * o.hw + Math.abs(o.s) * o.hd, ez = Math.abs(o.s) * o.hw + Math.abs(o.c) * o.hd, C = this.cell;
    for (let ix = Math.floor((o.x - ex) / C); ix <= Math.floor((o.x + ex) / C); ix++)
      for (let iz = Math.floor((o.z - ez) / C); iz <= Math.floor((o.z + ez) / C); iz++) {
        const k = this.key(ix, iz); let a = this.cells.get(k); if (!a) this.cells.set(k, a = []); a.push(o);
      }
  }
  queryRect(minX, minZ, maxX, maxZ, out) {
    out.length = 0; const st = ++this.stamp, C = this.cell;
    for (let ix = Math.floor(minX / C); ix <= Math.floor(maxX / C); ix++)
      for (let iz = Math.floor(minZ / C); iz <= Math.floor(maxZ / C); iz++) {
        const a = this.cells.get(this.key(ix, iz)); if (!a) continue;
        for (const o of a) if (o._st !== st) { o._st = st; out.push(o); }
      }
    return out;
  }
}
/* Katlı akış alanı (flow field): her kat bir katman; merdiven rampaları katmanları
   "portal" kenarlarıyla bağlar. Oyuncudan BFS → zombiler ve müttefikler kapılardan,
   koridorlardan ve merdivenlerden dolaşarak hedefe ulaşır. */
class NavGrid {
  constructor(map, cell = 0.5) {
    this.cell = cell; this.half = map.bounds + 4; this.n = Math.ceil(this.half * 2 / cell); this.L = 3;
    const N = this.n * this.n; this.N = N;
    if (!map._nav) {
      const blk = new Uint8Array(N * this.L), inf = 0.15, n = this.n, half = this.half;
      for (let L = 1; L < this.L; L++) blk.fill(1, L * N, (L + 1) * N);
      const cellRange = (minX, minZ, maxX, maxZ, fn) => {
        const i0 = Math.max(0, Math.floor((minX + half) / cell)), i1 = Math.min(n - 1, Math.floor((maxX + half) / cell));
        const j0 = Math.max(0, Math.floor((minZ + half) / cell)), j1 = Math.min(n - 1, Math.floor((maxZ + half) / cell));
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) fn(i, j, (i + 0.5) * cell - half, (j + 0.5) * cell - half);
      };
      // üst katlar: sadece yeterli kat sayısına sahip binaların içi yürünebilir
      for (const b of map.buildings) for (let L = 1; L < Math.min(b.F, this.L); L++) {
        const a = b.aabb;
        cellRange(a.minX, a.minZ, a.maxX, a.maxZ, (i, j, cx, cz) => { const l = toLocal(b, cx, cz); if (Math.abs(l.x) < b.hx - 0.2 && Math.abs(l.z) < b.hz - 0.2) blk[L * N + j * n + i] = 0; });
      }
      for (const o of map.colliders) {
        if (o.h < 0.6) continue;
        const ex = Math.abs(o.c) * o.hw + Math.abs(o.s) * o.hd + inf, ez = Math.abs(o.s) * o.hw + Math.abs(o.c) * o.hd + inf;
        cellRange(o.x - ex, o.z - ez, o.x + ex, o.z + ez, (i, j, cx, cz) => {
          if (!pointInOBB(cx, cz, o, inf)) return;
          if (o.fl === -1) { for (let L = 0; L < this.L; L++) blk[L * N + j * n + i] = 1; }
          else if (o.fl < this.L) blk[o.fl * N + j * n + i] = 1;
        });
      }
      // rampalar: ilerleme < 0.5 alt kat, ≥ 0.5 üst kat; ortada portal
      const portals = new Map(), addP = (a, b2) => { if (!portals.has(a)) portals.set(a, []); portals.get(a).push(b2); };
      for (const b of map.buildings) for (const s of b.stairs) {
        const a = b.aabb;
        const cells = [];
        cellRange(a.minX, a.minZ, a.maxX, a.maxZ, (i, j, cx, cz) => {
          const l = toLocal(b, cx, cz);
          if (l.x < s.x0 || l.x > s.x1 || l.z < s.minZ + 0.1 || l.z > s.maxZ - 0.1) return;
          const pr = s.dir > 0 ? (l.x - s.x0) / (s.x1 - s.x0) : (s.x1 - l.x) / (s.x1 - s.x0);
          const k = j * n + i, lo = s.f0, hi = s.f0 + 1;
          blk[lo * N + k] = pr < 0.5 ? 0 : 1; blk[hi * N + k] = pr < 0.5 ? 1 : 0;
          cells.push({ k, pr, i, j });
        });
        for (const c of cells) if (c.pr < 0.5) for (const d of cells) {
          if (d.pr >= 0.5 && Math.abs(d.i - c.i) + Math.abs(d.j - c.j) === 1) { addP(s.f0 * N + c.k, (s.f0 + 1) * N + d.k); addP((s.f0 + 1) * N + d.k, s.f0 * N + c.k); }
        }
      }
      map._nav = { blk, portals };
    }
    this.block = map._nav.blk; this.portals = map._nav.portals;
    this.dist = new Uint16Array(N * this.L).fill(65535); this.queue = new Int32Array(N * this.L); this.visited = 0; this.ready = false;
  }
  idx(x, z, L = 0) { const i = Math.floor((x + this.half) / this.cell), j = Math.floor((z + this.half) / this.cell); if (i < 0 || j < 0 || i >= this.n || j >= this.n) return -1; return clamp(L, 0, this.L - 1) * this.N + j * this.n + i; }
  blockedAt(x, z, L = 0) { const k = this.idx(x, z, L); return k < 0 || this.block[k] === 1; }
  compute(sources, maxSteps = 210) {
    const D = this.dist, Q = this.queue, n = this.n, N = this.N, B = this.block, P = this.portals;
    for (let k = 0; k < this.visited; k++) D[Q[k]] = 65535;
    let head = 0, tail = 0;
    for (const s of sources) { const k = this.idx(s.x, s.z, s.floor || 0); if (k >= 0 && D[k] === 65535) { D[k] = 0; Q[tail++] = k; } }
    while (head < tail) {
      const k = Q[head++], d = D[k]; if (d >= maxSteps) continue;
      const loc = k % N, i = loc % n, j = (loc / n) | 0;
      if (i > 0) { const m = k - 1; if (D[m] === 65535 && !B[m]) { D[m] = d + 1; Q[tail++] = m; } }
      if (i < n - 1) { const m = k + 1; if (D[m] === 65535 && !B[m]) { D[m] = d + 1; Q[tail++] = m; } }
      if (j > 0) { const m = k - n; if (D[m] === 65535 && !B[m]) { D[m] = d + 1; Q[tail++] = m; } }
      if (j < n - 1) { const m = k + n; if (D[m] === 65535 && !B[m]) { D[m] = d + 1; Q[tail++] = m; } }
      const pp = P.get(k); if (pp) for (const m of pp) if (D[m] === 65535 && !B[m]) { D[m] = d + 1; Q[tail++] = m; }
    }
    this.visited = tail; this.ready = true;
  }
  distAt(x, z, L) { const k = this.idx(x, z, L); return k < 0 ? 65535 : this.dist[k]; }
  dirAt(x, z, L, out) {
    const k = this.idx(x, z, L); if (k < 0) return false;
    const n = this.n, N = this.N, D = this.dist, base = k - (k % N), loc = k % N, i = loc % n, j = (loc / n) | 0;
    let best = D[k], bx = 0, bz = 0, found = false;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue;
      const m = base + jj * n + ii; if (D[m] >= best) continue;
      if (di && dj && (this.block[base + j * n + ii] || this.block[base + jj * n + i])) continue;
      best = D[m]; bx = (ii + 0.5) * this.cell - this.half; bz = (jj + 0.5) * this.cell - this.half; found = true;
    }
    const pp = this.portals.get(k);
    if (pp) for (const m of pp) if (D[m] < best) { const lm = m % N; best = D[m]; bx = ((lm % n) + 0.5) * this.cell - this.half; bz = (((lm / n) | 0) + 0.5) * this.cell - this.half; found = true; }
    if (!found) return false;
    out.x = bx - x; out.z = bz - z; const l = Math.hypot(out.x, out.z) || 1; out.x /= l; out.z /= l; return true;
  }
}

/* ===================== 3. HARİTA ÜRETİCİ (MANTIK) ===================== */
function toWorld(b, lx, lz) { return { x: b.x + lx * b.c + lz * b.s, z: b.z - lx * b.s + lz * b.c }; }
function toLocal(b, x, z) { const dx = x - b.x, dz = z - b.z; return { x: dx * b.c - dz * b.s, z: dx * b.s + dz * b.c }; }
const LOOT_TABLES = {
  general: [['konserve', 18], ['kraker', 18], ['su', 20], ['kitap', 10], ['odun', 12], ['bandaj', 10], ['pil', 8], ['cay', 6], ['recel', 6], ['cikolata', 6], ['agri_kesici', 5], ['corba', 8], ['patates', 6], ['a9', 3]],
  hospital: [['bandaj', 45], ['ilk_yardim', 22], ['antibiyotik', 12], ['agri_kesici', 20], ['su', 15], ['kalp_ilaci', 4]],
  pharmacy: [['bandaj', 35], ['agri_kesici', 30], ['ilk_yardim', 10], ['antibiyotik', 6], ['su', 10]],
  police: [['a9', 40], ['a12', 12], ['bandaj', 18], ['pil', 20], ['su', 8], ['kraker', 10]],
  shop: [['konserve', 40], ['kraker', 30], ['su', 35], ['cay', 12], ['corba', 20], ['cikolata', 12], ['recel', 8], ['pil', 8], ['patates', 12]],
  house: [['konserve', 22], ['su', 16], ['patates', 18], ['recel', 12], ['kitap', 12], ['odun', 16], ['pil', 10], ['cay', 10], ['benzin', 6], ['corba', 10], ['cig_et', 6]],
  garage: [['benzin', 35], ['tamir_kiti', 25], ['hurda', 40], ['tel', 18], ['pil', 16]],
  car: [['benzin', 22], ['hurda', 30], ['tamir_kiti', 8], ['su', 12], ['kraker', 10], ['pil', 8]],
  supply: [['su', 30], ['kraker', 25], ['bandaj', 20], ['pil', 14], ['konserve', 20], ['ilk_yardim', 6], ['tel', 8]],
  body: [['bandaj', 25], ['a9', 10], ['kraker', 20], ['cikolata', 12], ['pil', 10]],
  gas: [['benzin', 45], ['tamir_kiti', 14], ['su', 22], ['kraker', 18], ['cikolata', 14], ['pil', 14], ['tel', 6]],
  farm: [['odun', 40], ['patates', 26], ['cig_et', 14], ['tel', 14], ['benzin', 10], ['hurda', 14], ['tamir_kiti', 4]],
  school: [['kitap', 35], ['kraker', 20], ['su', 18], ['cikolata', 15], ['odun', 18]],
};
const AMMO_ROLL = { a9: [5, 12], a762: [3, 7], a12: [3, 6], odun: [1, 3], hurda: [1, 3] };
function rollLoot(table, rng, rolls) {
  const t = LOOT_TABLES[table], tot = t.reduce((a, b) => a + b[1], 0), out = {};
  for (let k = 0; k < rolls; k++) {
    let r = rng() * tot, pick = t[0][0];
    for (const [id, w] of t) { r -= w; if (r <= 0) { pick = id; break; } }
    const am = AMMO_ROLL[pick], n = am ? am[0] + Math.floor(rng() * (am[1] - am[0] + 1)) : 1;
    out[pick] = (out[pick] || 0) + n;
  }
  return out;
}
const MapGen = {
  generate(seed) {
    const rng = mulberry32(seed);
    const map = {
      seed, bounds: CONFIG.world.bounds, size: CONFIG.world.size,
      roads: [{ x: 0, z: 3, w: 304, d: 8 }, { x: -36, z: 0, w: 7, d: 266 }, { x: -44, z: 110, w: 170, d: 7 }, { x: 110, z: 74, w: 7, d: 136 }, { x: -96, z: -10, w: 6, d: 120 }],
      buildings: [], colliders: [], props: [], trees: [], drifts: [], zombieSpawns: [], tracks: [], containers: [], fires: [],
      bodies: [], xbarrels: [], vehicles: [], spots: {}, puddles: [], papers: [], scrap: [],
      spawn: { x: 0, z: 0, floor: 2 },
      checkpoint: { minX: -10, maxX: 24, minZ: 8.5, maxZ: 33 },
      tower: { x: -64, z: -36 }, heliWreck: { x: 44, z: -62, rot: 0.4 },
    };
    const B = [
      { key: 'gul', name: 'GÜL APARTMANI', x: -4, z: -13, rot: 0, L: 28, D: 11.5, F: 3, type: 'panel' },
      { key: 'lale', name: 'LALE APARTMANI', x: 26, z: -17, rot: -Math.PI / 2, L: 24, D: 11.5, F: 3, type: 'panel' },
      { key: 'market', name: 'KARDEŞLER MARKET', x: -24, z: 15, rot: Math.PI, L: 11, D: 7.5, F: 1, type: 'shop' },
      { key: 'okul', name: 'CUMHURİYET İLKOKULU', x: -52, z: -14, rot: Math.PI / 2, L: 22, D: 11, F: 3, type: 'school', loot: 'school' },
      { key: 'hastane', name: 'SEMT POLİKLİNİĞİ', x: 44, z: 20, rot: Math.PI, L: 20, D: 11, F: 3, type: 'hospital' },
      { key: 'karakol', name: 'POLİS KARAKOLU', x: 46, z: -36, rot: 0, L: 18, D: 10, F: 2, type: 'police' },
      { key: 'sanayi', name: 'KEMAL USTA OTO SANAYİ', x: -22, z: -34, rot: Math.PI / 2, L: 12, D: 8, F: 1, type: 'garage' },
      { key: 'h1', name: 'NADİDE NİNE\'NİN EVİ', x: -47, z: 18, rot: Math.PI / 2, L: 10, D: 7, F: 2, type: 'house', color: 0x8a9a7a },
      { key: 'h2', name: 'FADİME\'NİN LOKANTASI', x: -47, z: 32, rot: Math.PI / 2, L: 10, D: 7, F: 2, type: 'house', color: 0xb59a6a },
      { key: 'h3', name: 'İMAM EVİ', x: -47, z: 46, rot: Math.PI / 2, L: 10, D: 7, F: 2, type: 'house', color: 0x6f8aa0 },
      { key: 'h4', name: 'MÜSTAKİL EV · SAZ SESİ', x: -26, z: 32, rot: -Math.PI / 2, L: 10, D: 7, F: 2, type: 'house', color: 0xa07a6a, lit: true },
      { key: 'h5', name: 'KUYUMCU SABRİ\'NİN EVİ', x: -26, z: 46, rot: -Math.PI / 2, L: 10, D: 7, F: 2, type: 'house', color: 0x8a8070 },
      { key: 'eczane', name: 'ŞİFA ECZANESİ', x: 12, z: 46, rot: Math.PI, L: 10, D: 7.5, F: 1, type: 'shop', loot: 'pharmacy' },
      // ---- genişletilmiş arazi: benzinlik, tır parkı, kereste atölyesi, tren garı, un fabrikası, köy ----
      { key: 'benzinlik', name: 'YOLCU BENZİNLİĞİ', x: 100, z: 22, rot: Math.PI, L: 12, D: 8, F: 1, type: 'shop', loot: 'gas', sub: 'AKARYAKIT · MARKET · LASTİK' },
      { key: 'tir', name: 'TIR PARKI LOKANTASI', x: 128, z: -12, rot: 0, L: 13, D: 9, F: 1, type: 'shop', loot: 'shop', sub: '7/24 ÇORBA · ÇAY · DUŞ' },
      { key: 'kereste', name: 'KERESTE ATÖLYESİ', x: -16, z: -104, rot: 0, L: 16, D: 10, F: 1, type: 'garage', loot: 'farm', sub: 'ODUN · TAHTA · KÖMÜR' },
      { key: 'gar', name: 'TREN GARI', x: -112, z: 22, rot: -Math.PI / 2, L: 18, D: 9, F: 1, type: 'shop', loot: 'general', sub: 'GİŞE · BEKLEME SALONU' },
      { key: 'fabrika', name: 'UN FABRİKASI', x: -118, z: -46, rot: Math.PI / 2, L: 24, D: 14, F: 1, type: 'garage', loot: 'garage', sub: 'UN · İRMİK · YEM' },
      { key: 'muhtar', name: 'MUHTAR EVİ', x: -86, z: 99, rot: 0, L: 10, D: 7, F: 2, type: 'house', color: 0x9a8a6a },
      { key: 'coban', name: 'ÇOBAN AHMET\'İN EVİ', x: -62, z: 99, rot: 0, L: 10, D: 7, F: 2, type: 'house', color: 0x7a8a9a },
      { key: 'kahve', name: 'KÖY KAHVESİ', x: -18, z: 99.5, rot: 0, L: 11, D: 8, F: 1, type: 'shop', loot: 'shop', sub: 'ÇAY · OKEY · TELEVİZYON' },
      { key: 'cami', name: 'KÖY CAMİİ', x: 4, z: 120.5, rot: Math.PI, L: 12, D: 10, F: 1, type: 'shop', loot: 'house', sub: 'BU KAPI KİMSEYE KAPANMAZ' },
      { key: 'bag', name: 'BAĞ EVİ', x: 22, z: 99, rot: 0, L: 10, D: 7, F: 2, type: 'house', color: 0xa08a7a },
      { key: 'ahir', name: 'AHIR VE SAMANLIK', x: -70, z: 122, rot: Math.PI, L: 14, D: 9, F: 1, type: 'garage', loot: 'farm', sub: 'SAMAN · YEM · ALET' },
    ];
    map.bIndex = {};
    B.forEach((d, i) => { this.makeBuilding(map, { ...d, id: i }, rng); map.bIndex[d.key] = i; });

    const DIM = { car: [4.3, 1.9, 1.5], bus: [10.6, 2.6, 2.7], barrier: [2.0, 0.62, 0.8], hedgehog: [1.3, 1.3, 1.1],
      tent: [4.4, 3.2, 2.1], supply: [1.05, 1.05, 0.8], barrel: [0.72, 0.72, 0.95], xbarrel: [0.72, 0.72, 0.95], lamp: [0.3, 0.3, 6], sign: [2.4, 0.15, 2.2],
      quonset: [6.2, 4.2, 2.1], pole: [0.32, 0.32, 8], campfire: [0.9, 0.9, 0.4], log: [1.8, 0.4, 0.45], tower: [3, 3, 25], shed: [3, 2.4, 2.4], heli: [12, 3.2, 3],
      culvert: [0.6, 9, 0.7], busstop: [2.8, 1.1, 2.4], kiosk: [1.6, 1.4, 2.4], dumpster: [1.8, 1.0, 1.3],
      pump: [0.9, 0.55, 1.8], post: [0.35, 0.35, 4.6], wagon: [12.5, 3.0, 3.2], minaret: [1.7, 1.7, 15], haybale: [1.3, 1.3, 1.1], tractor: [3.6, 1.9, 2.4], logpile: [3.2, 1.4, 1.2] };
    const P = (type, x, z, rot = 0, extra = {}) => {
      const p = { type, x, z, rot, ...extra }; map.props.push(p);
      let dm = DIM[type];
      if (type === 'sandbag') dm = [p.len, 0.75, 0.75];
      if (type === 'fence') dm = [p.len, 0.12, 2.2];
      if (type === 'gfence') dm = [p.len, 0.1, 1.8];
      if (dm) { const o = makeOBB(x, z, dm[0], dm[1], rot, { h: dm[2], kind: type === 'xbarrel' ? 'xbarrel' : type === 'car' || type === 'bus' ? 'metal' : 'prop', seeThrough: type === 'fence' }); map.colliders.push(o); p.col = o; }
      return p;
    };
    const fenceLine = (type, x0, z0, x1, z1, gaps = [], seg = 3.5) => {
      const L = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / L, dz = (z1 - z0) / L, rot = Math.atan2(-dz, dx);
      for (let s = 0; s < L - 0.01; s += seg) {
        let iv = [[s, Math.min(s + seg, L)]];
        for (const [g0, g1] of gaps) iv = iv.flatMap(([a, b]) => (g1 <= a || g0 >= b) ? [[a, b]] : [[a, Math.max(a, g0)], [Math.min(b, g1), b]]);
        for (const [a, b] of iv) if (b - a > 0.4) { const c = (a + b) / 2; P(type, x0 + dx * c, z0 + dz * c, rot, { len: b - a }); }
      }
    };
    const C = (kind, x, z, table, extra = {}) => { const c = { id: map.containers.length, kind, x, z, fl: 0, bid: -1, items: rollLoot(table, rng, 1 + Math.floor(rng() * 2.4)), ...extra }; map.containers.push(c); return c; };
    const fire = (x, z, big = false) => { P('campfire', x, z); map.fires.push({ x, z, big }); };
    const bw = (key, lx, lz) => toWorld(map.buildings[map.bIndex[key]], lx, lz);
    // ---- Terk edilmiş karantina noktası ----
    fenceLine('fence', -10, 9.6, 26, 9.6, [[12.6, 19.8]], 4);
    fenceLine('fence', -10, 9.6, -10, 33.6, [[9, 11]], 4);
    P('barrier', 4.2, 9.3, 0.02); P('barrier', 8.7, 9.8, 0.14);
    P('sign', 0.5, 9.0, 0, { text: 0 });
    for (let i = 0; i < 4; i++) { const a = -0.9 + i * 0.6; P('sandbag', 16 + Math.sin(a) * 2.7, 15 - Math.cos(a) * 2.7, -a, { len: 1.7 }); }
    P('tent', -4, 20.5, 0.08, { cross: true });
    for (const [x, z, r] of [[0.6, 22.6, 0.2], [1.9, 22.9, -0.1], [1.2, 24.1, 0.5]]) { P('supply', x, z, r); C('supply', x, z, 'supply', { label: 'YARDIM KOLİSİ' }); }
    P('barrel', 3.4, 13.8); map.fires.push({ x: 3.4, z: 13.8, barrel: true });
    P('quonset', -6, 29.5, Math.PI / 2); P('quonset', -0.8, 29.5, Math.PI / 2); P('quonset', 21, 28.5, Math.PI / 2);
    C('crate', -4.1, 21.6, 'supply', { label: 'SAĞLIK ÇADIRI MASASI', items: { kamera: 1, bandaj: 2 } });
    map.spots.tolga = { x: -6, z: 25.4, face: Math.PI, sit: true }; P('log', -6, 24.6, 0);
    // çitin dibinde kırmızı ayakkabı + siviller
    C('body', 6.5, 10.4, 'body', { label: 'ÇİT DİBİ', items: { ayakkabi: 1 } });
    // ---- Yol: araç enkazları, durak, gazeteler ----
    const cars = [[-9, 2.2, 0.35, 0x6d2a22], [15, 4.8, -0.25, 0x2e4a5e], [31, 1.8, 1.35, 0x8a8a7a], [-27, 5.2, 2.75, 0x4a5a3a], [52, 3.4, 0.1, 0x22252a],
      [-37, -26, 1.65, 0x7a6a50], [-35.5, -52, 1.45, 0x3a3f48], [-58, 4.3, 3.0, 0x5b2f40], [-12.5, -4.8, 0.05, 0x4a4f55], [-7.5, -4.9, -0.04, 0x6a5a40],
      [4, -4.6, 0.02, 0x2f3a4a], [18.5, -26, Math.PI / 2, 0x7a2a2a], [30, 9.3, 0.4, 0x3a2a22]];
    for (const [x, z, r, c] of cars) { P('car', x, z, r, { color: c, burnt: c === 0x3a2a22 }); C('car', x, z, 'car', { label: 'ARAÇ ENKAZI' }); map.scrap.push({ x, z, left: 2 }); }
    P('bus', -16, 3.8, 0.1, { text: 'TAHLİYE · ÇOCUKLAR ÖNCELİKLİ' }); C('car', -16, 3.8, 'general', { label: 'TAHLİYE OTOBÜSÜ ENKAZI', items: { yolcu_listesi: 1, kraker: 1 } }); map.scrap.push({ x: -16, z: 3.8, left: 4 });
    P('busstop', 6.5, -1.9, 0, { text: 'HAT 7 · OTOGAR — MERKEZ' }); map.spots.yusuf = { x: 6.6, z: -2.3, sit: true, face: 0 };
    P('busstop', 30, 7.9, Math.PI, { text: 'HAT 12 · SANAYİ — HASTANE' });
    P('kiosk', -30.5, -3.2, 0, { text: 'GAZETE · BÜFE' });
    P('dumpster', 2.2, -8.6, 0); P('dumpster', 34, -7.5, Math.PI / 2);
    P('hedgehog', -1.5, 7.8, 0); P('hedgehog', 21, 7.9, 0.6); P('hedgehog', 57, 2, 0.2);
    P('barrier', 40, -0.2, 0.05); P('barrier', 42.2, -0.3, -0.05); P('barrier', -36, 9.5, Math.PI / 2);
    for (let x = -144; x <= 144; x += 16) if (Math.abs(x) > 1 && Math.abs(x - streamX(-2.3)) > 4) P('lamp', x, -2.3, -Math.PI / 2, { broken: rng() < 0.3 });
    for (let z = -126; z <= 126; z += 22) if (Math.abs(z - 3) > 8 && Math.abs(z - 110) > 8) P('lamp', -32.9, z, Math.PI, { broken: rng() < 0.4 });
    for (let x = -132; x <= 132; x += 22) if (Math.abs(x - streamX(8.2)) > 4) P('pole', x, 8.2, 0, { line: 0 });
    for (let z = -128; z <= 128; z += 22) if (Math.abs(z - 110) > 6) P('pole', -40.4, z, Math.PI / 2, { line: 1 });
    P('culvert', streamX(-1.5) - STREAM_HW - 0.3, 3, 0); P('culvert', streamX(7.5) + STREAM_HW + 0.3, 3, 0);
    const pp = [[-2, -1.4], [9.5, 0.2], [-20, -1.1], [24, 6.5], [-31, -1.3], [40, 6.9], [-45, 6.6], [3, 12.2], [-22, 10.8], [10, 42.5], [-40, 20.5], [50, -1.2], [-36.5, -12], [14, -9.2]];
    pp.forEach(([x, z], i) => map.papers.push({ x, z, rot: rng() * TAU, h: i % HEADLINES.length, read: false }));
    // ---- Müstakil evlerin çitleri ----
    for (const b of map.buildings) {
      if (b.type !== 'house' || !/^h[1-5]$/.test(b.key)) continue;
      const door = toWorld(b, b.frontDoor, b.hz);
      if (b.x < -40) { const fx = b.x + 5.6; fenceLine('gfence', fx, b.z - 7, fx, b.z + 6.5, [[door.z - b.z + 7 - 1.4, door.z - b.z + 7 + 1.4]]); fenceLine('gfence', fx, b.z - 7, b.x - 4, b.z - 7); }
      else { const fx = b.x - 5.6; fenceLine('gfence', fx, b.z - 7, fx, b.z + 6.5, [[door.z - b.z + 7 - 1.4, door.z - b.z + 7 + 1.4]]); fenceLine('gfence', fx, b.z - 7, b.x + 4, b.z - 7); }
    }
    // Nadide Nine'nin bahçesinde kocasının mezarı
    P('grave', -51.5, 21.8, Math.PI / 2, { text: 'RECEP ÇELİK · 1939–2019' });
    // ---- Kasap Cemil'in kampı (eski benzinlik) ----
    const rc = { x: 52, z: 50 }; map.spots.raiderCamp = rc;
    fire(rc.x, rc.z, true);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; if (i === 4) continue; P('sandbag', rc.x + Math.sin(a) * 7, rc.z + Math.cos(a) * 7, -a, { len: 3.2 }); }
    P('tent', rc.x + 3, rc.z - 3.5, 0.4); P('car', rc.x - 4.5, rc.z + 2.5, 1.2, { color: 0x3a3a2a }); P('supply', rc.x + 2.2, rc.z + 2.6, 0.3);
    C('stash', rc.x + 2.2, rc.z + 2.6, 'supply', { label: 'CEMİL\'İN ZULASI', reqFlag: 'cemil_ok', altFlag: 'cemil_dead', items: { benzin: 2, hurda: 4, konserve: 3, a12: 6, tel: 2 } });
    P('log', rc.x - 1.6, rc.z, Math.PI / 2); P('log', rc.x + 1.6, rc.z, Math.PI / 2);
    map.spots.cemil = { x: rc.x - 1.3, z: rc.z + 0.6, sit: true, face: Math.PI / 2 }; map.spots.zorba1 = { x: rc.x + 3.5, z: rc.z + 4.5, face: 0 }; map.spots.zorba2 = { x: rc.x - 5, z: rc.z - 3, face: Math.PI };
    map.spots.iz1 = { x: rc.x + 4.5, z: rc.z - 6, face: 0 }; map.spots.iz2 = { x: rc.x + 6, z: rc.z - 5, face: 0 };
    // ---- Avcı Bekir'in kampı ----
    const hc = { x: -60, z: 58 }; fire(hc.x, hc.z); P('tent', hc.x + 3, hc.z + 2.5, -0.5); P('log', hc.x, hc.z - 1.6, 0);
    C('crate', hc.x + 1.5, hc.z + 4.4, 'house', { label: 'AVCI SANDIĞI', items: { cig_et: 2, a762: 4 } }); P('supply', hc.x + 1.5, hc.z + 4.4, 0.2);
    map.spots.bekir = { x: hc.x - 0.2, z: hc.z - 1.3, sit: true, face: 0 };
    C('body', 38, 56, 'body', { label: 'KÖPEK İZLERİ · CESET', items: { tasma: 1 } }); map.bodies.push({ x: 38, z: 56, rot: 2.2, kind: 'civ' });
    // ---- Mahalle bekçisi Rıza (ateş varili) ----
    P('barrel', 33.5, 11.6); map.fires.push({ x: 33.5, z: 11.6, barrel: true }); map.spots.riza = { x: 32, z: 11.8, face: -Math.PI / 2 };
    // ---- İsmail'in ateşi (Gül Apartmanı arkası) ----
    fire(-14, -24); P('log', -14, -22.6, 0); map.spots.ismail = { x: -14.2, z: -22.9, sit: true, face: Math.PI };
    // ---- Radyo kulesi + kulübe (Mühendis Orhan) ----
    P('tower', map.tower.x, map.tower.z); P('shed', map.tower.x + 4, map.tower.z + 3.5, 0.2); map.spots.orhan = { x: map.tower.x + 3.6, z: map.tower.z + 1.6, face: Math.PI };
    fire(map.tower.x + 1.2, map.tower.z + 4.8);
    // ---- Düşmüş kurtarma helikopteri (Pilot Ece) ----
    P('heli', map.heliWreck.x, map.heliWreck.z, map.heliWreck.rot); map.spots.ece = { x: map.heliWreck.x - 1, z: map.heliWreck.z + 3.2, sit: true, face: 0 };
    fire(map.heliWreck.x + 2.2, map.heliWreck.z + 4.2);
    // ---- Cesetler ----
    for (const [x, z, r, kind, extra] of [[-30, 40, 0.5, 'civ', null], [20, 45, 2.1, 'civ', null], [-6, -30, 1.2, 'civ', null], [-19.5, 22, 0.2, 'police', { rozet: 1, a9: 6 }], [-50, -2, 2.6, 'civ', null], [36, 30, 1.0, 'civ', null]]) {
      map.bodies.push({ x, z, rot: r, kind });
      const c = C('body', x, z, 'body', { label: kind === 'police' ? 'POLİS MEMURU CESEDİ' : 'CESET' }); if (extra) Object.assign(c.items, extra);
    }
    // ---- Patlayıcı yakıt varilleri ----
    for (const [x, z] of [[8, -7.8], [-20.5, 8.2], [24, -3.6], [49, 46.5], [-31, -29.5], [40.5, -29], [13.5, 12.6], [-50, 8.4], [-4, -21], [35, 26.5]]) {
      const p = P('xbarrel', x, z); map.xbarrels.push({ x, z, col: p.col });
    }
    // ======== GENİŞ ARAZİ ========
    // ---- Yolcu Benzinliği: pompalar, kanopi (pompalarda benzin kalmış olabilir) ----
    const gs = bw('benzinlik', 0, 9);
    P('canopy', gs.x, gs.z, 0); for (const [dx, dz] of [[-6, -3], [6, -3], [-6, 3], [6, 3]]) P('post', gs.x + dx, gs.z + dz);
    for (const dx of [-3, 3]) { P('pump', gs.x + dx, gs.z, 0); C('pump', gs.x + dx, gs.z + 0.9, 'gas', { label: 'BENZİN POMPASI', items: { benzin: 2 } }); }
    P('sign', gs.x - 9, gs.z - 2, Math.PI / 2, { text: 3 }); P('car', gs.x + 2, gs.z + 6, 0.3, { color: 0x6a6a5a }); C('car', gs.x + 2, gs.z + 6, 'car', { label: 'ARAÇ ENKAZI' }); map.scrap.push({ x: gs.x + 2, z: gs.z + 6, left: 2 });
    P('xbarrel', gs.x + 7.5, gs.z - 5); map.xbarrels.push({ x: gs.x + 7.5, z: gs.z - 5, col: map.props[map.props.length - 1].col });
    map.spots.gas = gs;
    // ---- Tır parkı: tır dorseleri, kamyon enkazları ----
    for (const [x, z, r] of [[118, -26, 0.05], [134, -27, -0.08], [146, -16, Math.PI / 2 + 0.1]]) { P('wagon', x, z, r, { trailer: true }); C('crate', x, z + (Math.abs(r) > 1 ? 0 : 2.3), 'supply', { label: 'TIR DORSESİ' }); map.scrap.push({ x, z, left: 5 }); }
    for (const [x, z, r, c] of [[112, -4, 0.2, 0x5a3a2a], [139, 0.5, 2.9, 0x3a4a5a]]) { P('car', x, z, r, { color: c }); C('car', x, z, 'car', { label: 'ARAÇ ENKAZI' }); map.scrap.push({ x, z, left: 2 }); }
    fire(124, -4); map.spots.tir = { x: 128, z: -12 };
    // ---- Akliman yolu (güneydoğu) ----
    P('sign', 114, 10, 0, { text: 3 }); P('barrier', 110, 141, 0); P('sign', 106.5, 132, Math.PI / 2, { text: 2 });
    for (const [x, z, r, c] of [[108, 40, 1.4, 0x7a7a6a], [112.5, 66, 1.7, 0x2a3a2a], [107.5, 92, 1.5, 0x6a2a2a]]) { P('car', x, z, r, { color: c }); C('car', x, z, 'car', { label: 'TERK EDİLMİŞ ARAÇ' }); map.scrap.push({ x, z, left: 2 }); }
    // ---- Kuzey: çam ormanı, kereste atölyesi, donmuş gölet ----
    const ks = bw('kereste', 0, 8);
    for (const [dx, dz, r] of [[-7, 2, 0], [7, 2.5, 0.2], [-4, 6, 1.4], [9, 7, 1.6]]) { P('logpile', ks.x + dx, ks.z + dz, r); C('crate', ks.x + dx, ks.z + dz + 1.2, 'farm', { label: 'ODUN YIĞINI', items: { odun: 4 } }); }
    P('tractor', ks.x + 2, ks.z + 9, 0.6); C('car', ks.x + 2, ks.z + 9, 'garage', { label: 'TRAKTÖR' }); map.scrap.push({ x: ks.x + 2, z: ks.z + 9, left: 3 });
    fire(ks.x - 1, ks.z + 12); map.spots.kereste = ks;
    map.puddles.push({ x: 34, z: -116, r: 11, seed: 3.3, lake: true }); P('sign', 20.5, -108, Math.PI / 2, { text: 5 });
    C('crate', 26, -126, 'house', { label: 'BALIKÇI KULÜBESİ', items: { cig_et: 2, cay: 1 } }); P('shed', 26, -126.5, 0.3);
    // ---- Batı: demiryolu, tren garı, vagonlar, un fabrikası ----
    P('rail', -126, 0, Math.PI / 2, { len: 296 });
    for (const [z, r] of [[-12, 0], [3, 0.02], [44, -0.03], [-78, 0.05], [-92, 0]]) { P('wagon', -126, z, Math.PI / 2 + r); C('crate', -123.6, z, 'supply', { label: 'YÜK VAGONU' }); }
    P('sign', -104, 8, 0, { text: 0 }); fire(-108, 8); map.spots.gar = bw('gar', 0, 6);
    for (const [dx, dz] of [[0, 9], [6, 9], [-6, 10]]) { const w = bw('fabrika', dx, dz); P('supply', w.x, w.z, 0.2); C('supply', w.x, w.z, 'supply', { label: 'UN ÇUVALI', items: { kraker: 1, patates: 1 } }); }
    // ---- Güney: köy, cami, mezarlık, ahır ----
    const cm = bw('cami', 7.5, 0); P('minaret', cm.x, cm.z, 0);
    const graves = ['HASAN ÖZER · 1931–2004', 'AYŞE ÖZER · 1936–2011', 'MEHMET KAYA · 1950–2018', 'FATMA KAYA · 1955–2021', 'İSİMSİZ · KARANTİNA 2026', 'İSİMSİZ · KARANTİNA 2026', 'İSİMSİZ · KARANTİNA 2026'];
    graves.forEach((t, i) => P('grave', 22 + (i % 4) * 2.4, 124 + Math.floor(i / 4) * 3.2, Math.PI, { text: t }));
    const ah = bw('ahir', 0, 8); for (const [dx, dz] of [[-5, 1], [-3.6, 1.6], [5.5, 2], [6, 3.5]]) P('haybale', ah.x + dx, ah.z + dz, rng() * TAU);
    P('tractor', ah.x - 9, ah.z + 4, 1.2); C('car', ah.x - 9, ah.z + 4, 'garage', { label: 'TRAKTÖR' }); map.scrap.push({ x: ah.x - 9, z: ah.z + 4, left: 3 });
    C('crate', ah.x + 3, ah.z + 1, 'farm', { label: 'YEM SANDIĞI' });
    fire(-40, 104); map.spots.koy = { x: -40, z: 104 }; P('sign', -34, 112.6, 0, { text: 4 });
    for (const [x, z] of [[-74, 104.5], [-50, 104.5], [-6, 104.5], [34, 104.5]]) P('lamp', x, z, Math.PI, { broken: rng() < 0.5 });
    for (const [x, z, r, c] of [[-56, 109.5, 0.1, 0x4a5a6a], [10, 111, 3.0, 0x8a7a5a]]) { P('car', x, z, r, { color: c }); C('car', x, z, 'car', { label: 'ARAÇ ENKAZI' }); map.scrap.push({ x, z, left: 2 }); }
    for (const [x, z, r] of [[90, 30, 0.3], [-90, 80, 1.3], [60, 120, 2.2], [-130, -110, 0.6], [130, -90, 1.9], [0, -86, 0.4]]) { map.bodies.push({ x, z, rot: r, kind: 'civ' }); C('body', x, z, 'body', { label: 'CESET' }); }
    for (const [x, z, h] of [[96, 6.8, 2], [-108, 12, 5], [-28, 106, 7], [-12, -96, 1], [124, -20, 3], [111, 50, 0]]) map.papers.push({ x, z, rot: rng() * TAU, h: h % HEADLINES.length, read: false });
    // ---- Araçlar (kullanılabilir) — otobüs evin önünde ----
    map.vehicles.push({ type: 'bus', x: 16, z: 0.4, rot: 0, fuel: 14, health: 34 });
    map.vehicles.push({ type: 'jeep', x: 10, z: 31.6, rot: 0, fuel: 30, health: 78 });
    map.vehicles.push({ type: 'van', x: -27.5, z: -27, rot: Math.PI / 2, fuel: 24, health: 52 });
    map.vehicles.push({ type: 'niva', x: -48, z: 0.6, rot: Math.PI, fuel: 20, health: 60 });
    map.vehicles.push({ type: 'sedan', x: -36, z: 24, rot: Math.PI / 2, fuel: 45, health: 64 });
    map.vehicles.push({ type: 'truck', x: 46, z: -47.5, rot: 0, fuel: 12, health: 45 });
    // ---- Lastik izleri (görsel) ----
    map.tracks.push([[6.2, 4], [6.4, 10], [5.5, 15.5], [3, 19.5], [1.5, 21]], [[-34, 5], [-30, 8.5], [-25.5, 10.4]], [[44, 7], [44.5, -10], [46, -26], [46, -30.5]], [[9, 1], [12, -2], [15, 0], [20, 0.4]]);
    // ---- Su birikintileri ----
    const pu = [[-6, 8.4, 1.5], [12, 1.2, 1.2], [26, 8.2, 1.7], [-30, -1.6, 1.4], [-44, 8.3, 1.2], [44, -2.3, 1.5], [-36, -14, 1.3], [-35, 30, 1.1], [3, 26.5, 1.6], [48, 12.5, 1.4], [-22, -20, 1.3], [38, -44, 1.6], [-16, 20, 1.2], [56, -20, 1.4]];
    const pr2 = mulberry32(seed + 55);
    for (const [x, z, r] of pu) if (!map.colliders.some(o => pointInOBB(x, z, o, r * 0.7))) map.puddles.push({ x, z, r, seed: pr2() * 100 });

    const inRect = (x, z, r, m) => x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m;
    const roadR = map.roads.map(r => ({ minX: r.x - r.w / 2, maxX: r.x + r.w / 2, minZ: r.z - r.d / 2, maxZ: r.z + r.d / 2 }));
    const pointBlocked = (x, z, m) => map.colliders.some(o => pointInOBB(x, z, o, m));
    const nearWater = (x, z, m) => Math.abs(x - streamX(z)) < STREAM_HW + m || map.puddles.some(p => Math.hypot(p.x - x, p.z - z) < p.r + m);
    const camps = [rc, hc, map.tower, map.heliWreck, { x: 16, z: 0.4 }, map.spots.gas, map.spots.tir, map.spots.kereste, map.spots.gar, map.spots.koy, { x: 22, z: 126 }, { x: 34, z: -116 }];
    const nearVeh = (x, z, m) => map.vehicles.some(v => Math.hypot(v.x - x, v.z - z) < VEH[v.type].len / 2 + m);
    const blocked = (x, z, m) => roadR.some(r => inRect(x, z, r, m)) || map.buildings.some(b => inRect(x, z, b.aabb, m + 1.5)) || inRect(x, z, map.checkpoint, m) || pointBlocked(x, z, m) || nearWater(x, z, m) || camps.some(c => Math.hypot(c.x - x, c.z - z) < 9) || nearVeh(x, z, m + 1);
    const BB = map.bounds - 3;
    for (let i = 0; i < 6000 && map.trees.length < 640; i++) {
      // kuzeyde sık çam ormanı, kasaba içinde seyrek
      let x = (rng() * 2 - 1) * BB, z = (rng() * 2 - 1) * BB;
      if (i % 3 === 0) z = -BB + rng() * (BB - 78);
      const town = Math.abs(x) < 70 && Math.abs(z) < 70; if (town && rng() < 0.55) continue;
      if (blocked(x, z, 2.5) || map.trees.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 7)) continue;
      const t = { x, z, s: 0.75 + rng() * 0.7, rot: rng() * TAU, kind: z < -78 ? (rng() < 0.85 ? 'pine' : 'bare') : rng() < 0.5 ? 'bare' : 'pine', ph: rng() * TAU, wood: 3 }; map.trees.push(t);
      map.colliders.push(makeOBB(x, z, 0.5 * t.s, 0.5 * t.s, 0, { h: 6, kind: 'tree' }));
    }
    for (let i = 0; i < 1600 && map.drifts.length < 260; i++) {
      const x = (rng() * 2 - 1) * BB, z = (rng() * 2 - 1) * BB;
      if (roadR.some(r => inRect(x, z, r, 0.5)) || map.buildings.some(b => inRect(x, z, b.aabb, 0.5)) || inRect(x, z, map.checkpoint, 1) || nearWater(x, z, 1) || nearVeh(x, z, 1.5)) continue;
      map.drifts.push({ x, z, s: 0.6 + rng() * 1.1, r: rng() * TAU });
    }
    // ---- Bina içi aranabilir noktalar ----
    const bTable = { panel: 'general', school: 'school', hospital: 'hospital', police: 'police', shop: 'shop', house: 'house', garage: 'garage' };
    const LBL = { crate: 'SANDIK', cabinet: 'DOLAP', shelf: 'RAF', stove: 'MUTFAK DOLABI', counter: 'TEZGÂH', armory: 'SİLAH DOLABI', locker: 'DOLAP', desk: 'MASA ÇEKMECESİ', bookcase: 'KİTAPLIK' };
    for (const b of map.buildings) for (const p of b.props) {
      if (!p.loot) continue;
      const w = toWorld(b, p.x, p.z);
      const c = C(p.type, w.x, w.z, b.loot || bTable[b.type], { fl: p.fl, bid: b.id, label: LBL[p.type] || 'SANDIK' });
      if (p.type === 'armory') { c.reqFlag = 'armory'; c.items = { a9: 24, a12: 10, tabanca_w: 1, pompali_w: 1, kamyonet_anahtari: 1, pil: 1 }; }
    }
    // özel kaplar: eczane deposu, karakol telsiz odası, sanayi takım dolabı
    { const w = bw('eczane', 3.4, -2.6); C('cabinet', w.x, w.z, 'pharmacy', { bid: map.bIndex.eczane, label: 'İLAÇ DEPOSU', reqFlag: 'depo', items: { antibiyotik: 3, ilk_yardim: 2, kalp_ilaci: 1, mama: 1, agri_kesici: 3 } }); }
    { const b = map.buildings[map.bIndex.karakol], r = b.rooms.find(o => o.fl === 1); const w = toWorld(b, (r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2); C('desk', w.x, w.z, 'police', { fl: 1, bid: b.id, label: 'TELSİZ ODASI', items: { telsiz_parcasi: 1, pil: 1 } }); }
    // Oyuncunun evi: Gül Apartmanı 3. kat (index 2) — ilk oda
    { const b = map.buildings[map.bIndex.gul], r = b.rooms.find(o => o.fl === 2 && o.side === 1 && o.col === 1), w = toWorld(b, (r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2 - 0.6);
      map.spawn = { x: w.x, z: w.z, floor: 2, room: r, door: toWorld(b, (r.minX + r.maxX) / 2, 1.25 + 0.4), corridor: toWorld(b, (r.minX + r.maxX) / 2, 0) }; }
    // Zombi doğma noktaları: odalar (her kat) + dışarısı — oyuncunun dairesi ve otobüs çevresi boş
    const sp = map.spawn;
    for (const b of map.buildings) for (const r of b.rooms) {
      const forced = (b.key === 'hastane' && r.fl === 2) || (b.key === 'lale' && r.fl === 1);
      if (!forced && rng() > (b.type === 'house' ? 0.35 : 0.3)) continue;
      const w = toWorld(b, lerp(r.minX + 0.6, r.maxX - 0.6, rng()), lerp(r.minZ + 0.6, r.maxZ - 0.6, rng()));
      if (b.key === 'gul' && r.fl >= 1 && Math.hypot(w.x - sp.x, w.z - sp.z) < 16) continue;
      if (!map.colliders.some(o => (o.fl === -1 || o.fl === r.fl) && pointInOBB(w.x, w.z, o, 0.35))) map.zombieSpawns.push({ x: w.x, z: w.z, floor: r.fl, inside: true, forced });
    }
    for (let i = 0; i < 9000 && map.zombieSpawns.length < 620; i++) {
      const x = (rng() * 2 - 1) * (map.bounds - 6), z = (rng() * 2 - 1) * (map.bounds - 6);
      if (Math.hypot(x - sp.x, z - sp.z) < 26 || Math.hypot(x - 16, z - 0.4) < 22 || pointBlocked(x, z, 0.6) || map.buildings.some(b => inRect(x, z, b.aabb, 0.4)) || camps.some(c => Math.hypot(c.x - x, c.z - z) < 14)) continue;
      map.zombieSpawns.push({ x, z, floor: 0, inside: false });
    }
    map.helpers = { pointBlocked };
    return map;
  },

  makeBuilding(map, def, rng) {
    const b = { ...def, hx: def.L / 2, hz: def.D / 2, segments: [], windows: [], doors: [], props: [], rooms: [], slabs: [], stairs: [], blocks: [], rails: [] };
    b.c = Math.cos(b.rot); b.s = Math.sin(b.rot);
    b.height = def.type === 'house' ? def.F * 3 + 2.2 : def.F * 3;
    const FH = CONFIG.floorH;
    const seg = (fl, s) => b.segments.push({ ...s, y0: s.y0 + fl * FH, y1: s.y1 + fl * FH, fl });
    const wallX = (fl, x0, x1, z, th, ops, kind, out) => {
      let cur = x0; ops = [...ops].sort((a, c) => a.c - c.c);
      for (const o of ops) {
        const a = o.c - o.w / 2, c2 = o.c + o.w / 2;
        if (a > cur + 0.01) seg(fl, { x: (cur + a) / 2, z, w: a - cur, d: th, y0: 0, y1: FH, kind });
        if (o.type === 'window') {
          seg(fl, { x: o.c, z, w: o.w, d: th, y0: 0, y1: o.sill, kind });
          seg(fl, { x: o.c, z, w: o.w, d: th, y0: o.top, y1: FH, kind });
          if (kind === 'ext') b.windows.push({ x: o.c, z, axis: 'x', w: o.w, sill: o.sill, top: o.top, out, fl });
        } else seg(fl, { x: o.c, z, w: o.w, d: th, y0: o.top, y1: FH, kind });
        cur = c2;
      }
      if (x1 > cur + 0.01) seg(fl, { x: (cur + x1) / 2, z, w: x1 - cur, d: th, y0: 0, y1: FH, kind });
    };
    const wallZ = (fl, z0, z1, x, th, ops, kind, out) => {
      let cur = z0; ops = [...ops].sort((a, c) => a.c - c.c);
      for (const o of ops) {
        const a = o.c - o.w / 2, c2 = o.c + o.w / 2;
        if (a > cur + 0.01) seg(fl, { x, z: (cur + a) / 2, w: th, d: a - cur, y0: 0, y1: FH, kind });
        if (o.type === 'window') {
          seg(fl, { x, z: o.c, w: th, d: o.w, y0: 0, y1: o.sill, kind });
          seg(fl, { x, z: o.c, w: th, d: o.w, y0: o.top, y1: FH, kind });
          if (kind === 'ext') b.windows.push({ x, z: o.c, axis: 'z', w: o.w, sill: o.sill, top: o.top, out, fl });
        } else seg(fl, { x, z: o.c, w: th, d: o.w, y0: o.top, y1: FH, kind });
        cur = c2;
      }
      if (z1 > cur + 0.01) seg(fl, { x, z: (cur + z1) / 2, w: th, d: z1 - cur, y0: 0, y1: FH, kind });
    };
    const W = (c, w = 1.5, sill = 0.9, top = 2.15) => ({ c, w, type: 'window', sill, top });
    const Dr = (c, w = 1.6, top = 2.3) => ({ c, w, type: 'door', top });
    const block = (fl, minX, maxX, minZ, maxZ, rail = false) => { b.blocks.push({ fl, minX, maxX, minZ, maxZ }); if (rail) b.rails.push({ fl, minX, maxX, minZ, maxZ }); };
    // Döşeme: iç dikdörtgen eksi merdiven boşluğu
    const slab = (fl, hole, t) => {
      const ix0 = -b.hx + t, ix1 = b.hx - t, iz0 = -b.hz + t, iz1 = b.hz - t, add = (x0, x1, z0, z1) => { if (x1 - x0 > 0.05 && z1 - z0 > 0.05) b.slabs.push({ fl, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 }); };
      if (!hole) return add(ix0, ix1, iz0, iz1);
      add(ix0, hole.minX, iz0, iz1); add(hole.maxX, ix1, iz0, iz1); add(hole.minX, hole.maxX, iz0, hole.minZ); add(hole.minX, hole.maxX, hole.maxZ, iz1);
    };
    const doorPts = []; // mobilya kapı önlerine konmasın
    const T = { panel: [['crate', .8, .8, .75], ['crate', .8, .8, .75], ['table', 1.4, .8, .76], ['bed', 2, .95, .6], ['cabinet', 1, .55, 1.85], ['shelf', 1.6, .45, 1.7], ['debris', 1.1, 1, .35], ['sofa', 1.9, .85, .8]],
      hospital: [['hbed', 2, .95, .7], ['hbed', 2, .95, .7], ['cabinet', 1, .55, 1.85], ['shelf', 1.6, .45, 1.7], ['table', 1.4, .8, .76], ['debris', 1.1, 1, .35]],
      police: [['desk', 1.5, .8, .78], ['locker', 1.0, .5, 1.9], ['crate', .8, .8, .75], ['shelf', 1.6, .45, 1.7], ['debris', 1.1, 1, .35]],
      house: [['table', 1.4, .8, .76], ['bed', 2, .95, .6], ['cabinet', 1, .55, 1.85], ['crate', .8, .8, .75], ['stove', .9, .8, 1.1], ['sofa', 1.9, .85, .8]],
      school: [['desk', 1.2, .6, .74], ['desk', 1.2, .6, .74], ['desk', 1.2, .6, .74], ['bookcase', 1.6, .45, 1.8], ['crate', .8, .8, .75], ['table', 1.4, .8, .76], ['debris', 1.1, 1, .35]] };
    const LOOT = { crate: 1, cabinet: 1, shelf: 1, stove: 1, locker: 1, desk: 1, counter: 1, armory: 1, bookcase: 1 };
    const furnish = (r, cnt, types) => {
      for (let k = 0; k < cnt; k++) {
        const [type, w, d, h] = types[Math.floor(rng() * types.length)];
        const rot = Math.floor(rng() * 4) * Math.PI / 2 + (type === 'crate' || type === 'debris' ? (rng() - 0.5) * 0.6 : 0);
        const ext = Math.max(w, d) / 2 + 0.1;
        for (let tr = 0; tr < 12; tr++) {
          if (r.maxX - r.minX < ext * 2 || r.maxZ - r.minZ < ext * 2) break;
          const x = lerp(r.minX + ext, r.maxX - ext, rng()), z = lerp(r.minZ + ext, r.maxZ - ext, rng());
          if (doorPts.some(p => p.fl === r.fl && (p.x - x) ** 2 + (p.z - z) ** 2 < (1.3 + ext * 0.6) ** 2)) continue;
          if (b.props.some(p => p.fl === r.fl && (p.x - x) ** 2 + (p.z - z) ** 2 < (ext + Math.max(p.w, p.d) / 2) ** 2)) continue;
          b.props.push({ type, x, z, w, d, h, rot, fl: r.fl, loot: !!LOOT[type] });
          break;
        }
      }
    };
    const hx = b.hx, hz = b.hz;
    if (def.type === 'panel' || def.type === 'school' || def.type === 'hospital' || def.type === 'police') {
      const F = def.F, t = 0.3, ct = 0.16, cw = 1.25;
      const n = Math.max(2, Math.round(def.L / 5.5)), rw = def.L / n, mid = Math.floor(n / 2), rcx = i => -hx + rw * (i + 0.5);
      b.roomCols = []; for (let i = 0; i < n; i++) b.roomCols.push(rcx(i));
      const stair = F > 1, x2 = hx - t, x1 = x2 - 1.4, x0 = x1 - 4.2, xL = (x1 + x2) / 2;
      const A = { minZ: 0.06, maxZ: cw - ct / 2 }, Bl = { minZ: -cw + ct / 2, maxZ: -0.06 };
      const inStair = i => stair && rcx(i) > x0 - 0.7;
      for (let f = 0; f < F; f++) {
        wallX(f, -hx, hx, hz - t / 2, t, b.roomCols.map((c, i) => (f === 0 && i === mid && !inStair(i) ? Dr(c, 1.7) : W(c))), 'ext', 1);
        wallX(f, -hx, hx, -hz + t / 2, t, b.roomCols.map(c => W(c)), 'ext', -1);
        wallZ(f, -hz + t, hz - t, -hx + t / 2, t, [f === 0 ? Dr(0) : W(0, 1.2)], 'ext', -1);
        wallZ(f, -hz + t, hz - t, hx - t / 2, t, stair ? [W(-2.8, 1.0, 1.0, 2.1), W(2.8, 1.0, 1.0, 2.1)] : [f === 0 ? Dr(0) : W(0, 1.2)], 'ext', 1);
        const cops = b.roomCols.map((c, i) => inStair(i) ? (f === 1 && Math.abs(xL - c) < rw / 2 ? Dr(xL, 1.0, 2.2) : null) : Dr(c, i === mid ? 1.8 : 1.0, 2.2)).filter(Boolean);
        wallX(f, -hx + t, hx - t, cw, ct, cops, 'int'); wallX(f, -hx + t, hx - t, -cw, ct, cops, 'int');
        for (let i = 1; i < n; i++) {
          const x = -hx + rw * i, pd = inStair(i) && !inStair(i - 1) || inStair(i);
          wallZ(f, cw + ct / 2, hz - t, x, ct, pd ? [Dr((cw + hz) / 2, 0.95, 2.15)] : [], 'int');
          wallZ(f, -hz + t, -cw - ct / 2, x, ct, pd ? [Dr(-(cw + hz) / 2, 0.95, 2.15)] : [], 'int');
          if (pd) doorPts.push({ x, z: (cw + hz) / 2, fl: f }, { x, z: -(cw + hz) / 2, fl: f });
        }
        for (let i = 0; i < n; i++) {
          const xa = -hx + rw * i + ct / 2 + (i === 0 ? t - ct / 2 : 0), xb = -hx + rw * (i + 1) - ct / 2 - (i === n - 1 ? t - ct / 2 : 0);
          b.rooms.push({ minX: xa, maxX: xb, minZ: cw + ct / 2, maxZ: hz - t, fl: f, col: i, side: 1 }, { minX: xa, maxX: xb, minZ: -hz + t, maxZ: -cw - ct / 2, fl: f, col: i, side: -1 });
          if (!inStair(i)) doorPts.push({ x: rcx(i), z: cw, fl: f }, { x: rcx(i), z: -cw, fl: f });
        }
        if (stair) { // orta duvar (iki rampa arası)
          seg(f, { x: (x0 + x1) / 2, z: 0, w: x1 - x0, d: 0.12, y0: 0, y1: FH, kind: 'int' });
          doorPts.push({ x: xL, z: cw, fl: f }, { x: xL, z: -cw, fl: f });
        }
        if (f >= 1) slab(f, stair ? (f === 1 ? { minX: x0, maxX: x1, minZ: F >= 3 ? Bl.minZ : A.minZ, maxZ: A.maxZ } : f === 2 ? { minX: x0, maxX: x1, minZ: Bl.minZ, maxZ: Bl.maxZ } : null) : null, t);
      }
      if (stair) {
        b.stairs.push({ x0, x1, minZ: A.minZ, maxZ: A.maxZ, dir: 1, f0: 0 });
        if (F >= 3) b.stairs.push({ x0, x1, minZ: Bl.minZ, maxZ: Bl.maxZ, dir: -1, f0: 1 });
        block(0, x0, x2, Bl.minZ, Bl.maxZ); block(0, x1, x2, A.minZ, A.maxZ);
        block(1, x0 - 0.06, x0 + 0.06, Bl.minZ, A.maxZ, true);
        if (F === 2) block(1, x0, x1, Bl.minZ, Bl.maxZ);
        if (F >= 3) { block(2, x0, x2, A.minZ, A.maxZ, true); block(2, x1, x2, Bl.minZ, Bl.maxZ); b.rails.push({ fl: 2, minX: x1 - 0.06, maxX: x1 + 0.06, minZ: Bl.minZ, maxZ: Bl.maxZ }); }
      }
      b.doors.push({ x: rcx(mid), z: hz }, { x: -hx, z: 0 }); b.frontDoor = rcx(mid);
      if (!stair) b.doors.push({ x: hx, z: 0 });
      // mobilya / loot
      const types = T[def.type];
      for (const r of b.rooms) furnish(r, 1 + Math.floor(rng() * 3), types);
      if (def.type === 'police') { const r = b.rooms.find(r => r.fl === 0 && r.col === 0 && r.side === -1); b.props.push({ type: 'armory', x: r.minX + 0.7, z: (r.minZ + r.maxZ) / 2, w: 0.9, d: 1.6, h: 1.9, rot: 0, fl: 0, loot: true }); }
    } else if (def.type === 'house') {
      const t = 0.25, ct = 0.12, x0 = -3.2, x1 = 1.0, x2 = 2.4, L0 = -hz + t, L1 = -hz + t + 1.1, sepZ = L1 + 0.06;
      for (let f = 0; f < 2; f++) {
        wallX(f, -hx, hx, hz - t / 2, t, f === 0 ? [Dr(-2.6, 1.0, 2.2), W(1.8, 1.2)] : [W(-2.6, 1.1), W(1.8, 1.1)], 'ext', 1);
        wallX(f, -hx, hx, -hz + t / 2, t, [W(3.7, 1.0)], 'ext', -1);
        wallZ(f, -hz + t, hz - t, -hx + t / 2, t, [W(0.8, 1.0)], 'ext', -1);
        wallZ(f, -hz + t, hz - t, hx - t / 2, t, [W(0.5, 1.0)], 'ext', 1);
        wallX(f, x0, f === 0 ? x2 : x1, sepZ, ct, [], 'int');
      }
      wallZ(0, sepZ + ct / 2, hz - t, 2.6, ct, [Dr(0.9, 0.9, 2.1)], 'int');
      wallZ(1, sepZ + ct / 2, hz - t, 0.0, ct, [Dr(0.9, 0.9, 2.1)], 'int');
      doorPts.push({ x: 2.6, z: 0.9, fl: 0 }, { x: 0, z: 0.9, fl: 1 }, { x: -2.6, z: hz, fl: 0 }, { x: -3.9, z: -2.7, fl: 0 }, { x: 1.7, z: -1.6, fl: 1 });
      b.rooms.push({ minX: -hx + t, maxX: 2.54, minZ: sepZ + ct / 2, maxZ: hz - t, fl: 0 }, { minX: 2.66, maxX: hx - t, minZ: -hz + t, maxZ: hz - t, fl: 0 },
        { minX: -hx + t, maxX: -0.06, minZ: sepZ + ct / 2, maxZ: hz - t, fl: 1 }, { minX: 0.06, maxX: hx - t, minZ: sepZ + ct / 2, maxZ: hz - t, fl: 1 });
      b.stairs.push({ x0, x1, minZ: L0, maxZ: L1, dir: 1, f0: 0 });
      block(0, x1, x2, L0, L1); block(1, x0 - 0.06, x0 + 0.06, L0, L1, true);
      slab(1, { minX: x0, maxX: x1, minZ: L0, maxZ: L1 }, t);
      b.doors.push({ x: -2.6, z: hz }); b.frontDoor = -2.6;
      furnish(b.rooms[0], 3, T.house); furnish(b.rooms[1], 2, [['stove', .9, .8, 1.1], ['cabinet', 1, .55, 1.85], ['crate', .8, .8, .75]]);
      furnish(b.rooms[2], 2, [['bed', 2, .95, .6], ['cabinet', 1, .55, 1.85]]); furnish(b.rooms[3], 2, [['bed', 2, .95, .6], ['crate', .8, .8, .75], ['cabinet', 1, .55, 1.85]]);
    } else { // mağaza / garaj (tek kat)
      const t = 0.3, garage = def.type === 'garage';
      wallX(0, -hx, hx, hz - t / 2, t, garage ? [Dr(-1.5, 3.2, 2.7), W(3.6, 1.4)] : [Dr(0), W(-3.2, 2.4, 0.6, 2.4), W(3.2, 2.4, 0.6, 2.4)], 'ext', 1);
      wallX(0, -hx, hx, -hz + t / 2, t, garage ? [Dr(4.2, 1.0), W(-2.5, 1.4)] : [Dr(3.8, 1.1), W(-2.5, 1.2)], 'ext', -1);
      wallZ(0, -hz + t, hz - t, -hx + t / 2, t, [W(0, 1.6, 1.0, 2.1)], 'ext', -1);
      wallZ(0, -hz + t, hz - t, hx - t / 2, t, [W(0, 1.6, 1.0, 2.1)], 'ext', 1);
      b.doors.push({ x: garage ? -1.5 : 0, z: hz }, { x: garage ? 4.2 : 3.8, z: -hz }); b.frontDoor = garage ? -1.5 : 0;
      b.rooms.push({ minX: -hx + t, maxX: hx - t, minZ: -hz + t, maxZ: hz - t, fl: 0 });
      if (garage) {
        b.props.push({ type: 'desk', x: 3.8, z: -2.6, w: 2.2, d: 0.8, h: 0.9, rot: 0, fl: 0, loot: true }, { type: 'locker', x: 5.4, z: 1.4, w: 0.6, d: 1.2, h: 1.9, rot: 0, fl: 0, loot: true },
          { type: 'crate', x: -4.9, z: -3.0, w: 0.8, d: 0.8, h: 0.75, rot: 0.1, fl: 0, loot: true }, { type: 'debris', x: -5.0, z: 2.6, w: 1.2, d: 1.2, h: 0.5, rot: 0.3, fl: 0 }, { type: 'shelf', x: 0.5, z: -3.4, w: 2.4, d: 0.45, h: 1.7, rot: 0, fl: 0, loot: true });
      } else {
        b.props.push({ type: 'shelf', x: -1.0, z: -0.4, w: 4.6, d: 0.55, h: 1.7, rot: 0, loot: true, fl: 0 }, { type: 'shelf', x: -1.0, z: -2.2, w: 4.6, d: 0.55, h: 1.7, rot: 0, loot: true, fl: 0 },
          { type: 'counter', x: 3.4, z: 1.6, w: 0.8, d: 2.4, h: 1.0, rot: 0, loot: true, fl: 0 }, { type: 'debris', x: -3.6, z: 1.9, w: 1.4, d: 0.9, h: 0.35, rot: 0.4, fl: 0 }, { type: 'crate', x: -4.6, z: -2.9, w: 0.8, d: 0.8, h: 0.75, rot: 0.2, loot: true, fl: 0 });
      }
    }
    for (const s of b.segments) if (s.y0 - s.fl * FH < 0.01) { const w = toWorld(b, s.x, s.z); map.colliders.push(makeOBB(w.x, w.z, s.w, s.d, b.rot, { h: s.y1 - s.y0, kind: 'wall', bid: b.id, fl: s.fl })); }
    for (const k of b.blocks) { const w = toWorld(b, (k.minX + k.maxX) / 2, (k.minZ + k.maxZ) / 2); map.colliders.push(makeOBB(w.x, w.z, k.maxX - k.minX, k.maxZ - k.minZ, b.rot, { h: 1.1, kind: 'block', bid: b.id, fl: k.fl, seeThrough: true })); }
    for (const p of b.props) { const w = toWorld(b, p.x, p.z); map.colliders.push(makeOBB(w.x, w.z, p.w, p.d, b.rot + p.rot, { h: p.h, kind: 'prop', bid: b.id, fl: p.fl })); }
    const cs = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => toWorld(b, x, z));
    b.aabb = { minX: Math.min(...cs.map(c => c.x)), maxX: Math.max(...cs.map(c => c.x)), minZ: Math.min(...cs.map(c => c.z)), maxZ: Math.max(...cs.map(c => c.z)) };
    map.buildings.push(b);
    return b;
  },
};
// Zemin karı yüksekliği (görsel): yol/bina/kamp/su çevresinde düz
function makeHeightFn(map) {
  const R = [];
  for (const r of map.roads) R.push([r.x - r.w / 2 - 1.2, r.z - r.d / 2 - 1.2, r.x + r.w / 2 + 1.2, r.z + r.d / 2 + 1.2]);
  for (const b of map.buildings) R.push([b.aabb.minX - 0.8, b.aabb.minZ - 0.8, b.aabb.maxX + 0.8, b.aabb.maxZ + 0.8]);
  const c = map.checkpoint; R.push([c.minX, c.minZ, c.maxX, c.maxZ]);
  const circ = [...map.puddles.map(p => [p.x, p.z, p.r + 0.4]), [map.spots.raiderCamp.x, map.spots.raiderCamp.z, 8], [map.heliWreck.x, map.heliWreck.z, 8], [map.tower.x, map.tower.z, 6], ...map.vehicles.map(v => [v.x, v.z, VEH[v.type].len / 2 + 0.5])];
  return (x, z) => {
    let m = 1;
    for (const r of R) {
      const dx = Math.max(r[0] - x, 0, x - r[2]), dz = Math.max(r[1] - z, 0, z - r[3]);
      const d = Math.sqrt(dx * dx + dz * dz) / 3, s = d >= 1 ? 1 : d * d * (3 - 2 * d);
      if (s < m) { m = s; if (m === 0) return 0; }
    }
    for (const [cx, cz, r] of circ) { const d = Math.hypot(x - cx, z - cz); if (d < r + 2.5) m = Math.min(m, smooth(r, r + 2.5, d)); }
    m = Math.min(m, smooth(STREAM_HW + 0.4, STREAM_HW + 3, Math.abs(x - streamX(z))));
    const h = 0.17 * (0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.05) * 2.3)) * (0.5 + 0.5 * Math.sin(z * 0.09 + x * 0.03))
      + 0.05 * (0.5 + 0.5 * Math.sin(x * 0.37 + z * 0.29));
    return h * m;
  };
}
