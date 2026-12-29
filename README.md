# SON DURAK — Kışın Ortasında Hareketli Ev

Karla kaplı, terk edilmiş bir Türk kasabasında sivil hayatta kalma oyunu. Eski bir şehirlerarası otobüsü hareketli eve çevir, 24 hayatta kalanla tanış, Akliman Sığınağı'na ulaş.

**▶ Oyna:** https://alyvcalal.github.io/son-durak/
**⬇ Kodu indir (ZIP):** https://github.com/alyvcalal/son-durak/archive/refs/heads/main.zip

Bu oyun **açık kaynaktır** ([MIT lisansı](LICENSE)). İndirebilir, değiştirebilir, kendi oyununa çevirebilir, yayınlayabilirsin. Tek şart: `LICENSE` dosyasındaki telif satırını koru.

---

## Oynamak

Kurulum yok, tarayıcıda çalışır (güncel Chrome / Edge / Firefox / Safari). Girişte **💻 BİLGİSAYAR** veya **📱 TELEFON / TABLET** seç. Telefonda ekranı yatay çevir. Kulaklık önerilir. Bilgisayarda oyun yavaşsa sağ üstteki **GRAFİK** düğmesiyle (G) düşük kaliteye geç.

### Bilgisayar kontrolleri (oyunda H)

- **WASD** yürü · **Shift** koş · **C** çömel · **Fare** nişan / ateş
- **E** etkileşim · **Tab** envanter · **B** inşa · **M** harita · **T** görev değiştir · **V** sürüş modu · **ESC** duraklat

### Telefon kontrolleri

- **Sol taraf:** parmağını koyduğun yerde joystick belirir — yürü; kenardan dışarı çekersen koşarsın
- **SALDIR:** basılı tut = saldır (en yakın hedefe otomatik nişan); sürükle = nişan yönünü kendin seç
- **E** etkileşim (yapılabilecek şey butonun altında yazar) · **KOŞ** · **ÇÖMEL** · **DOLDUR** · **SİLAH** değiştir · **FENER**
- Üst şerit: **❚❚** duraklat / **✕** kapat · **ÇANTA** · **HARİTA** · **İNŞA** · **GÖREV** · **KAMERA** (normal / uzak / yakın)
- Sağ tarafta iki parmakla yakınlaş, tek parmakla yana kaydır = kamerayı döndür, çift dokun = kamerayı sıfırla
- Araçta: sol joystick sür, **EL FRENİ**, **KORNA**, **E** in

---

## Geliştirmek

Hiçbir paket kurulumu, framework ya da derleyici gerekmez. Oyunun tamamı düz JavaScript + [Three.js](https://threejs.org) r160. Haritalar, karakterler, araçlar, dokular, sesler ve müzik **tamamen kodla üretilir** — dışarıdan görsel ya da ses dosyası yoktur.

### Hızlı başlangıç

```bash
git clone https://github.com/alyvcalal/son-durak.git
cd son-durak

# 1) src/ içindeki dosyaları düzenle
# 2) birleştir → index.html
node build.mjs            # ya da: node build.mjs --watch  (her kayıtta otomatik)

# 3) yerel sunucuda aç (index.html dosyaya çift tıklayınca açılmaz, modül güvenliği)
python3 -m http.server 8000      # veya: npx serve .
# → http://localhost:8000
```

Gerekenler: **Node.js 18+** (sadece derleme için) ve herhangi bir statik sunucu.

### Faydalı adres parametreleri

| Parametre | Ne yapar |
|---|---|
| `?skip` | giriş sinematiğini atlar, doğrudan oyuna başlar |
| `?platform=pc` / `?platform=mobile` | platformu zorlar (telefon arayüzünü bilgisayarda denemek için) |
| `?low` | düşük grafik kalitesiyle başlar |

Tarayıcı konsolunda `window.__game` oyun nesnesidir (durum, kamera, görünümler) — hata ayıklamak için kullanışlı.

### Dosya yapısı

`src/ORDER.txt` birleştirme sırasıdır. Her dosya bir katmandır:

| Dosya | İçerik |
|---|---|
| `p1_head.html` | sayfa, CSS, tüm arayüz (HUD, paneller, giriş ekranı, dokunmatik arayüz stilleri) |
| `p2_core.js` | ayarlar (`CONFIG`), platform seçimi, eşyalar, silahlar, araçlar, harita üretimi (`MapGen`), çarpışma, yol bulma |
| `p3_story.js` | 24 hayatta kalanın hikâyeleri, dallanan diyaloglar, görevler (`STORIES`) |
| `p4_state.js` | oyun mantığı (`GameState`): ihtiyaçlar, dövüş, zombi yapay zekâsı, araç fiziği, inşa, ekip işleri, uyku, görev takibi |
| `p5_input_audio.js` | girdi katmanı (klavye/fare + dokunmatik) ve tamamen sentezlenmiş ses motoru |
| `p6a_tex.js` | prosedürel dokular (Türkçe tabelalar, gazeteler, grafitiler, kan, alev…) ve geometri yardımcıları |
| `p6b_world.js` | dünya görünümü: binalar, katlar, sokak, dekor |
| `p6c_fx.js` | parçacıklar, zemin izleri, mermi izi, namlu alevi |
| `p6e_chars.js` | GPU'da canlandırılan karakter modelleri (InstancedMesh + shader iskelet) |
| `p6d_actors.js` | araç modelleri, otobüs içi, yapılar, kamera |
| `p7a_ui.js` | HUD, diyalog, envanter, inşa, sandık arayüzleri |
| `p7d_map.js` | mini harita, tam harita, görev işaretçisi |
| `p7b_cine.js` | renk derecelendirme shader'ı ve giriş sinematiği |
| `p7c_game.js` | her şeyi bağlayan `Game` sınıfı: render döngüsü, olay → efekt/ses, başlatma |

**Mimari notu:** mantık (`p2`–`p4`) Three.js'e bağlı değildir — durum sabit 60 Hz adımlarla ilerler, görünümler yalnızca durumu okur. Yeni bir özellik çoğunlukla şöyle eklenir: veriyi `p2`/`p3`'e, kuralı `p4`'e, görüntüsünü `p6*`'ya, arayüzünü `p7a`'ya koy.

### Nereden başlamalı?

- **Yeni hayatta kalan / görev:** `p3_story.js` içindeki bir hikâyeyi kopyalayıp düzenle
- **Yeni eşya veya silah:** `p2_core.js` → `ITEMS`, `WEAPONS`
- **Yeni bina veya harita bölgesi:** `p2_core.js` → `MapGen`
- **Zorluk:** `p2_core.js` → `CONFIG` (zombi sayısı, hızlar, ihtiyaçların azalma hızı)
- **Görünüm / renk:** `p7b_cine.js` → `GradeShader`, `p7c_game.js` → ışıklar

### Yayınlamak

`index.html` + `three/` klasörü tek başına çalışan bir sitedir. GitHub Pages, Netlify, itch.io (ZIP olarak, "HTML" proje türü) veya herhangi bir hostinge olduğu gibi yükleyebilirsin. Kendi kopyanı yaptıysan (fork) GitHub'da **Settings → Pages → Branch: main** ile birkaç dakikada yayına alırsın.

### Katkı

Hata bildirimi ve öneriler için **Issues**, değişiklikler için **Pull Request** açabilirsin. Lütfen `src/` dosyalarını düzenle ve `node build.mjs` ile `index.html`'i yeniden üretip ikisini birlikte gönder.

---

## English (short)

SON DURAK is an open-source (MIT) browser survival game in Turkish, written in plain JavaScript and Three.js r160, with every asset — map, characters, vehicles, textures, audio — generated procedurally in code. Edit files in `src/`, run `node build.mjs` to produce `index.html`, and serve the folder with any static server. Pull requests are welcome.

Three.js is included under its own MIT license in `three/`.
