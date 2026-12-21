// Monta grupos.js: cada grupo de palavras + todas as ordens que a lingua.js aceita.  node tools/gerar.mjs [ver]
import fs from 'node:fs'; import { analisar, LEXICO, arrumar } from '../public/js/lingua.js';
const G = `só ele disse que me ama
o palhaço que viu o cachorro fugiu
a sogra disse que a nora cozinha mal
ontem joão sonhou que ana fugiu
o gato quase comeu o peixe da vizinha
a moça triste abraçou o palhaço
o cachorro que correu mordeu o carteiro
ela sempre fala que nunca mente
minha mãe só ligou para meu irmão ontem
o papagaio da vizinha também imita o padre
ninguém sabe que o joão também ronca
eu não disse que te amo
quando o chefe saiu a festa começou
o noivo fugiu com a tia da noiva
só a vovó achou o gato bonito
só a ana comeu o bolo hoje
só o ladrão roubou o carro da polícia
meu vizinho jura que minha tia também voa
ele ainda acha que ela volta
a chuva só parou quando eu saí
o pato perseguiu a velha no parque
hoje mamãe não deixou papai cozinhar
hoje quero dormir mas preciso trabalhar
o genro escondeu o brigadeiro da sogra
a vizinha também jura que o síndico ronca
o boleto chegou quando o salário acabou
minha sogra também acha que o frango fugiu
a vovó disse que o peru caiu ontem
o noivo chorou quando a conta chegou
o táxi levou a sogra do noivo
o bolo da sogra assustou o cachorro
* só o padre pelado assustou a vizinha
* minha sogra peidou quando o padre chegou
* o síndico pelado sonhou que a chefe dançava
* porra ninguém disse que só a sogra transa
* minha tia gemeu quando meu vizinho caiu
* o corno ligou para a amante do chefe
* o noivo disse que só a noiva broxou
* caralho só a ana beijou o primo errado`.split('\n').concat(fs.readFileSync('tools/grupos-duet.txt', 'utf8').split('[PALAVRAS]')[0].split('\n').map(x => x.trim()).filter(x => x && x[0] !== '[')).map(l => l.split(' '));
// jeitão do grupo, pra uma partida não ter rodadas parecidas
const tem = (g, w) => g.includes(w), tipo = g => tem(g, 'mas') ? 'mas' : tem(g, 'quando') ? 'quando' : tem(g, 'que') ? (analisar(g).ideia.includes('[que') ? 'relativa' : 'que') : g.some(w => LEXICO[w].some(x => x.c === 'VI')) ? 'infinitivo'
  : tem(g, 'com') || tem(g, 'para') || tem(g, 'no') ? 'lugar' : g.some(w => LEXICO[w].some(x => x.c === 'AJ')) && !tem(g, 'da') && !tem(g, 'do') ? 'adjetivo' : tem(g, 'só') ? 'só' : 'dono';
const perms = (a) => { const out = [], u = a.map(() => 0), c = []; const s = [...a].sort();
  (function r() { if (c.length === s.length) return out.push([...c]); let ant; for (let i = 0; i < s.length; i++) if (!u[i] && s[i] !== ant) { ant = s[i]; u[i] = 1; c.push(s[i]); r(); c.pop(); u[i] = 0; } })(); return out; };
const saida = [], cortes = fs.existsSync('tools/cortes.txt') ? new Set(fs.readFileSync('tools/cortes.txt', 'utf8').split('\n')) : new Set();
for (const g of G) { const pic = g[0] === '*' ? 1 : 0; if (pic) g.shift(); for (const p of g) if (!LEXICO[p]) throw p;
  const id = {}, todas = [];
  for (const p of perms(g)) { const r = analisar(p); if (r) todas.push([p.join(' '), r]); }
  for (const [f, r] of todas) { const x = id[r.ideia]; if (!x || r.custo < x.custo || (r.custo === x.custo && r.q < x.q)) id[r.ideia] = { ...r, f }; }
  const L = Object.values(id).sort((a, b) => a.custo - b.custo || a.q - b.q), lim = L.filter(x => !x.custo && x.q < 3 && !cortes.has(x.f)), duv = L.filter(x => x.custo);
  if (!analisar(g)) console.log('!! original não passa', g.join(' '));
  if (process.argv[2]) console.log(`\n## ${g.join(' ')} | ordens ${todas.length} ideias ${lim.length}\n` + lim.map(x => x.q + ' ' + x.f).join('\n') + '\n-- fora: ' + L.filter(x => !lim.includes(x)).slice(0, 9).map(x => x.f).join(' | '));
  saida.push({ p: g, t: tipo(g), ...(pic && { picante: 1 }), boas: lim.slice(0, 24).map(x => [x.f, x.ideia]), duv: duv.slice(0, 6).map(x => [x.f, x.ideia]) }); }
fs.writeFileSync('public/js/grupos.js', '// Gerado por gerar.mjs. p: palavras; boas: [frase, ideia] mostradas e usadas pelo robô; duv: ideias que passam, mas são forçadas\nexport const GRUPOS = [\n' + saida.map(x => JSON.stringify(x)).join(',\n') + '\n];\n');
