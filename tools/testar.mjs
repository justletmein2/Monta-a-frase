// Prova: as 600 frases do Duet têm que passar, e as 4 de cada grupo têm que ser ideias diferentes
import fs from 'node:fs'; import { analisar } from '../public/js/lingua.js';
let g = '', ids = {}, n = 0, ruins = 0;
for (const l of fs.readFileSync('tools/verificacao-duet.txt', 'utf8').split('\n')) {
  let m; if (m = l.match(/^\d+\. (\* )?(.*)/)) { g = m[2].trim(); ids = {}; }
  else if (m = l.match(/^\s+\d\) (.*)/)) { n++; const f = m[1].trim(), r = analisar(f.split(' '));
    if (f.split(' ').sort().join() !== g.split(' ').sort().join()) { ruins++; console.log('PALAVRAS', f); }
    else if (!r) { ruins++; console.log('RECUSOU', f); } else if (r.custo) { ruins++; console.log('DUVIDOSA', f); } else if (ids[r.ideia]) { ruins++; console.log('IGUAL', f, '=', ids[r.ideia]); }
    if (r) ids[r.ideia] = f; } }
console.log(n, 'frases,', ruins, 'com problema');
