// SON DURAK — derleme betiği
// src/ klasöründeki parçaları src/ORDER.txt sırasıyla birleştirip kök dizine index.html yazar.
// Gereken tek şey Node.js (18+). Ek paket yok.
//
//   node build.mjs           → index.html üretir
//   node build.mjs --watch   → src/ değiştikçe yeniden üretir
//
import { readFileSync, writeFileSync, watch } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const srcDir = join(root, 'src');

function build() {
  const order = readFileSync(join(srcDir, 'ORDER.txt'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
  const out = order.map(f => readFileSync(join(srcDir, f), 'utf8')).join('');
  writeFileSync(join(root, 'index.html'), out);
  console.log(`index.html hazır · ${order.length} parça · ${(out.length / 1024).toFixed(0)} KB`);
}

build();
if (process.argv.includes('--watch')) {
  let t = null;
  watch(srcDir, () => { clearTimeout(t); t = setTimeout(() => { try { build(); } catch (e) { console.error(e.message); } }, 120); });
  console.log('src/ izleniyor… (durdurmak için Ctrl+C)');
}
