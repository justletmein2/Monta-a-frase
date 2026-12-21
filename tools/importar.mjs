// Lê a parte [PALAVRAS] do arquivo do Duet e gera palavras.js (o vocabulário extra da gramática).  node tools/importar.mjs
import fs from 'node:fs';
const t = fs.readFileSync('tools/grupos-duet.txt', 'utf8'), out = {}, F = { nada: '', objeto: 'N', que: 'Q', infinitivo: 'I', 'objeto+infinitivo': 'NI' };
const DAT = ['avisou', 'contou', 'confessou', 'garante', 'jura'], DE = ['reclamou'];
for (const l of t.split('[PALAVRAS]')[1].split('\n').map(x => x.trim()).filter(Boolean)) {
  const [tipo, w, a, b] = l.split('|'), r = [];
  if (tipo === 'substantivo') r.push({ c: 'N', g: a, n: 's' });
  else if (tipo === 'nome') r.push({ c: 'PN', g: a, n: 's' });
  else if (tipo === 'adjetivo') r.push({ c: 'AJ', g: a, n: 's' });
  else if (tipo === 'infinitivo') r.push({ c: 'VI' });
  else if (tipo === 'adverbio') r.push({ c: 'AV' });
  else if (tipo === 'palavrao') r.push({ c: 'IN' });
  else if (tipo === 'verbo') { const f = b.split(',').map(x => { if (!(x in F)) throw l; return F[x]; }); if (DE.includes(w)) f.push('DE'); if (['canta', 'cantou', 'bebe', 'acordou'].includes(w)) f.splice(0, 9, '');
    for (const p of a.split(',')) r.push({ c: 'V', p: +p, n: 's', f, ...(f.includes('') && { vs: 1 }), ...(DAT.includes(w) && { dat: 1 }) }); }
  else throw l;
  (out[w] ??= []).push(...r);
}
fs.writeFileSync('public/js/palavras.js', '// Gerado por importar.mjs a partir de grupos-duet.txt\nexport default {\n' + Object.entries(out).map(([w, r]) => `  ${JSON.stringify(w)}: ${JSON.stringify(r)}`).join(',\n') + '\n};\n');
