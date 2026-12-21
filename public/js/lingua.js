// Entende se uma ordem de palavras segue minimamente o português.
// analisar(['só','ele',...]) => null (recusa) ou { custo } (0 = limpa; 1+ = passa, mas é duvidosa).
// É permissivo de propósito: o que for forçado cai no "Discordar" da recapitulação.

import EXTRAS from './palavras.js';

const N = (g, extra) => ({ c: 'N', g, n: 's', ...extra }), D = g => ({ c: 'D', g, n: 's' }), PO = g => ({ c: 'PO', g, n: 's' });
const PN = g => ({ c: 'PN', g, n: 's' }), PS = (p, g) => ({ c: 'PS', p, g, n: 's' }), AJ = (g, extra) => ({ c: 'AJ', g, n: 's', ...extra });
// f: o que o verbo pede. N objeto, Q "que + frase", I infinitivo, NI objeto + infinitivo, DE "da/do fulano", '' nada
const V = (f, extra) => ({ c: 'V', p: 3, n: 's', f: f.split(','), ...extra }), AV = extra => ({ c: 'AV', ...extra });
const PR = extra => ({ c: 'PR', ...extra });

export const LEXICO = {
  o: [D('m')], a: [D('f')], meu: [PO('m')], minha: [PO('f')],
  da: [PR({ g: 'f', de: 1 })], do: [PR({ g: 'm', de: 1 })], no: [PR({ g: 'm' })], na: [PR({ g: 'f' })], com: [PR()], para: [PR()],
  ele: [PS(3, 'm')], ela: [PS(3, 'f')], eu: [PS(1, 'x')], 'ninguém': [PS(3, 'm')],
  me: [{ c: 'CL' }], te: [{ c: 'CL' }], 'não': [{ c: 'NAO' }], que: [{ c: 'QUE' }],
  quando: [{ c: 'SUB' }], mas: [{ c: 'CO' }],
  // advérbios: fim=1 estranho no fim da frase; pre=1 estranho depois do verbo; freq=1 não combina com outro igual do lado; foco=1 pode grudar num nome
  'só': [AV({ foco: 1 })], 'também': [AV()], quase: [AV({ foco: 1, fim: 1 })], ontem: [AV()], hoje: [AV()], sempre: [AV({ freq: 1 })], nunca: [AV({ freq: 1, pre: 1 })], ainda: [AV({ fim: 1 })], mal: [AV({ semInicio: 1 })],
  menino: [N('m')], cachorro: [N('m')], sogra: [N('f')], nora: [N('f')], gato: [N('m')], peixe: [N('m')], vizinha: [N('f')], menina: [N('f')], 'palhaço': [N('m')], carteiro: [N('m')],
  bolo: [N('m')], 'mãe': [N('f')], 'irmão': [N('m')], papagaio: [N('m')], padre: [N('m')], chefe: [N('x')], festa: [N('f')], noivo: [N('m')], tia: [N('f')], noiva: [N('f')], 'vovó': [N('f'), PN('f')],
  'ladrão': [N('m')], carro: [N('m')], 'polícia': [N('f')], vizinho: [N('m')], chuva: [N('f')], pato: [N('m')], velha: [N('f')], parque: [N('m')],
  'joão': [PN('m')], ana: [PN('f')], 'mamãe': [PN('f')], papai: [PN('m')],
  triste: [AJ('x')], bonito: [AJ('m')], inteiro: [AJ('m', { so: 'pos', sujeito: 0 })],
  disse: [V('Q', { dat: 1 }), V('Q', { p: 1, dat: 1 })], ama: [V('N,')], amo: [V('N,', { p: 1 })], viu: [V('N,Q,NI')], fugiu: [V(',DE', { vs: 1 })], cozinha: [V('')], sonhou: [V('Q,')], comeu: [V('N,')], comi: [V('N,', { p: 1 })],
  'abraçou': [V('N')], correu: [V('', { vs: 1 })], mordeu: [V('N')], fala: [V('Q,')], mente: [V('')], ligou: [V('', { vs: 1 })], imita: [V('N')], sabe: [V('Q,')], ronca: [V('')], saiu: [V('', { vs: 1 })], 'começou': [V('', { vs: 1 })],
  achou: [V('N,Q')], roubou: [V('N')], assustou: [V('N')], beijou: [V('N')], jura: [V('Q', { dat: 1 })], voa: [V('')], acha: [V('Q')], volta: [V('', { vs: 1 })], parou: [V('', { vs: 1 })], 'saí': [V('', { p: 1 })], perseguiu: [V('N')], deixou: [V('NI')],
  // grupos engraçados e picantes
  'síndico': [N('m')], amante: [N('x')], corno: [N('m')], genro: [N('m')], brigadeiro: [N('m')], primo: [N('m')], 'moça': [N('f')], boleto: [N('m')], 'salário': [N('m')], frango: [N('m')], peru: [N('m')], conta: [N('f')], 'táxi': [N('m')],
  pelado: [AJ('m')], errado: [AJ('m', { so: 'pos', sujeito: 0 })],
  peidou: [V('', { vs: 1 })], chegou: [V('', { vs: 1 })], caiu: [V('', { vs: 1 })], gemeu: [V('')], broxou: [V('')], transa: [V('')], 'dançava': [V('')], chorou: [V('')], acabou: [V('', { vs: 1 })], escondeu: [V('N')], levou: [V('N')],
  // palavrão solto: só no começo ou no fim
  porra: [{ c: 'IN' }], caralho: [{ c: 'IN' }], caramba: [{ c: 'IN' }],
  quero: [V('I', { p: 1 })], preciso: [V('I', { p: 1 })], cozinhar: [{ c: 'VI' }], dormir: [{ c: 'VI' }], trabalhar: [{ c: 'VI' }],
};

// vocabulário extra: soma os tipos novos de quem já existe (careca: nome e adjetivo) sem mexer no que foi escrito à mão
for (const [w, rs] of Object.entries(EXTRAS)) { if (!LEXICO[w]) LEXICO[w] = rs; else for (const r of rs) if (!LEXICO[w].some(x => x.c === r.c) && !['não', 'já'].includes(w)) LEXICO[w].push(r); }
// Cartas bônus: entram em quase qualquer frase, por isso servem em qualquer rodada
export const CARTAS = ['no banheiro', 'de novo', 'sem querer', 'por engano', 'na missa', 'em segredo', 'de pijama', 'no elevador', 'de madrugada', 'com raiva', 'infelizmente', 'na cozinha', 'de ressaca', 'na fila do banco', 'sem motivo', 'pela internet', 'no velório', 'até', 'não', 'quase', 'só', 'caramba'];
export const CARTAS_PICANTES = ['sem calça', 'no motel', 'sem cueca', 'de quatro', 'na cama', 'caralho', 'porra'];
for (const c of [...CARTAS, ...CARTAS_PICANTES]) LEXICO[c] ??= [AV(c === 'até' ? { foco: 1, fim: 1 } : {})];

const casa = (a, b) => a === 'x' || b === 'x' || a === b;

// Cada pedaço analisado carrega: i (onde parou), k (o quanto é forçado), q (o quanto a ordem é incomum) e s (a ideia, sem depender da ordem).
export function analisar(palavras) {
  const solta = p => LEXICO[p.toLowerCase()]?.[0]?.c === 'IN', n = palavras.length;
  if (n > 2 && (solta(palavras[0]) || solta(palavras[n - 1]))) { // "Porra, ninguém viu!" = "Ninguém viu, porra!"
    const ini = solta(palavras[0]), r = analisar(ini ? palavras.slice(1) : palavras.slice(0, -1));
    return r && { ...r, ideia: r.ideia + ' !' + palavras[ini ? 0 : n - 1].toLowerCase() };
  }
  const W = palavras.map(p => p.toLowerCase()), T = W.map(p => LEXICO[p] || []), fim = T.length;
  const le = (i, c) => i < fim ? T[i].filter(r => r.c === c) : [];
  const alvo = i => { while (i < fim && /^(o|a|meu|minha|que|me|te|não)$/.test(W[i])) i++; return i < fim ? W[i] : 'fim'; }; // em quem o "só" encosta

  // nome com artigo, posse, adjetivo, "da fulana" e "que fez tal coisa"
  function nome(i, semArtigo) {
    const out = [];
    if (!semArtigo) for (const a of le(i, 'AV')) if (a.foco) for (const r of nome(i + 1)) if (!r.foco) out.push({ ...r, foco: 1, s: `${W[i]}>${alvo(i + 1)} ${r.s}` });
    if (!semArtigo) for (const r of le(i, 'PS')) out.push({ i: i + 1, p: r.p, g: r.g, k: 0, q: 0, s: W[i] });
    const partidas = [{ i, d: null }];
    if (!semArtigo) for (const d of le(i, 'D')) partidas.push({ i: i + 1, d });
    for (const s of partidas) {
      for (const r of le(s.i, 'PN')) if (!s.d || s.d.g === r.g) caudas({ i: s.i + 1, p: 3, g: r.g, k: 0, q: 0, s: W[s.i] }, out, true);
      for (const [j, po] of [[s.i, null], ...le(s.i, 'PO').map(x => [s.i + 1, x])])
        for (const [l, aj] of [[j, null], ...le(j, 'AJ').filter(x => x.so !== 'pos').map(x => [j + 1, x])])
          for (const n of le(l, 'N')) {
            const g = [s.d, po, aj, n].map(x => x?.g).find(x => x && x !== 'x') || 'x'; // "a chefe", "o chefe"
            if ([s.d, po, aj, n].some(x => x && !casa(x.g, g))) continue;
            const k = s.d || po || semArtigo ? 0 : 1; // "gato mordeu o menino": falta artigo
            const b = { p: 3, g, k, s: (po ? W[s.i] + ' ' : '') + W[l] };
            caudas({ ...b, i: l + 1, q: aj ? 1 : 0, s: b.s + (aj ? '/' + W[j] : '') }, out);
            if (!aj) for (const x of le(l + 1, 'AJ')) if (casa(x.g, g)) caudas({ ...b, i: l + 2, q: 0, s: b.s + '/' + W[l + 1] }, out);
          }
    }
    return out;
  }
  function caudas(b, out, proprio) {
    out.push(b);
    for (const pr of le(b.i, 'PR')) if (pr.de) for (const r of prep(b.i)) out.push({ ...b, i: r.i, k: b.k + r.k + (proprio ? 1 : 0), q: b.q + r.q, s: `${b.s}[${r.s}]` });
    if (le(b.i, 'QUE').length) {
      for (const r of frase(b.i + 1, { suj: b })) out.push({ ...b, i: r.i, k: b.k + r.k, q: b.q + r.q, s: `${b.s}[que ${r.s}]` });   // o menino que fugiu
      for (const r of frase(b.i + 1, { lacuna: 1 })) out.push({ ...b, i: r.i, k: b.k + r.k, q: b.q + r.q, s: `${b.s}[que ${r.s}]` }); // o menino que o cachorro viu
    }
  }
  function prep(i) {
    const out = [];
    for (const pr of le(i, 'PR')) for (const r of nome(i + 1, !!pr.g)) if (!pr.g || casa(pr.g, r.g)) out.push({ i: r.i, k: r.k, q: r.q + (r.foco ? 2 : 0), s: W[i] + ' ' + r.s });
    return out;
  }
  // advérbios e lugares soltos entre as partes; onde: 'inicio' | 'meio' | 'pos'
  function soltos(i, onde, antes) {
    const out = [{ i, k: 0, q: 0, a: [] }];
    for (const a of le(i, 'AV')) {
      if (onde === 'inicio' && a.semInicio) continue;
      let k = (i === fim - 1 && a.fim) || (onde === 'pos' && a.pre) ? 1 : 0;
      if (antes && a.freq && antes.freq) k++; // "sempre nunca"
      for (const r of soltos(i + 1, onde, a)) out.push({ i: r.i, k: r.k + k, q: r.q + (onde === 'pos' && i < fim - 1 ? 1 : 0), a: [a.foco ? `${W[i]}>${alvo(i + 1)}` : W[i], ...r.a] });
    }
    if (onde !== 'meio') for (const p of prep(i)) if (!le(i, 'PR').some(x => x.de)) for (const r of soltos(p.i, onde)) out.push({ i: r.i, k: r.k + p.k, q: r.q + p.q + (onde === 'inicio' || p.i < fim ? 1 : 0), a: [p.s, ...r.a] });
    return out;
  }
  function infin(i) { // "cozinhar", "não cozinhar", "te ligar"
    const out = [];
    for (const a of [i, ...le(i, 'NAO').map(() => i + 1)]) for (const b of [a, ...le(a, 'CL').map(() => a + 1)]) if (le(b, 'VI').length) out.push({ i: b + 1, k: 0, q: 0, s: W.slice(i, b + 1).join(' ') });
    return out;
  }

  function frase(i, op = {}) {
    const out = [];
    for (const ini of op.suj ? [{ i, k: 0, q: 0, a: [] }] : soltos(i, 'inicio')) {
      const frente = [{ i: ini.i, aj: null }];
      if (!op.suj && !op.lacuna) for (const x of le(ini.i, 'AJ')) if (x.sujeito !== 0) frente.push({ i: ini.i + 1, aj: x }); // "Triste, o menino fugiu"
      for (const fr of frente) {
        const sujs = op.suj ? [{ ...op.suj, i: fr.i, k: 0, q: 0, s: '~' }] : nome(fr.i);
        if (!op.suj && !op.lacuna) sujs.push({ i: fr.i, nulo: 1, k: 0, q: 1, s: '_' });
        for (const s of sujs) {
          if (fr.aj && (s.nulo || !casa(fr.aj.g, s.g))) continue;
          const a = fr.aj ? [...ini.a, 'estando ' + W[ini.i]] : ini.a;
          for (const m of s.nulo ? [{ i: s.i, k: 0, q: 0, a: [] }] : soltos(s.i, 'meio')) verbo(m.i, s, { k: ini.k + s.k + m.k, q: ini.q + s.q + m.q + (fr.aj ? 2 : 0), a: [...a, ...m.a] }, op, out);
        }
      }
    }
    return out;
  }
  function verbo(i, s, z, op, out) {
    for (const a of [i, ...le(i, 'NAO').map(() => i + 1)])
      for (const [b, cl] of [[a, ''], ...le(a, 'CL').map(() => [a + 1, W[a]])])
        for (const v of le(b, 'V')) {
          if (!s.nulo && v.p !== s.p) continue;
          const vb = (a > i ? 'não ' : '') + (cl ? cl + ' ' : '') + W[b];
          for (const d of soltos(b + 1, 'pos')) {
            const y = { k: z.k + d.k, q: z.q + d.q, a: [...z.a, ...d.a] };
            // sujeito depois do verbo: "fugiu o menino"
            if (s.nulo && v.vs && !cl) for (const r of nome(d.i)) if (r.p === 3) fecha(r.i, r, { k: y.k + r.k, q: y.q + r.q + 1, a: y.a }, vb, '', out);
            for (const f of v.f) {
              let livre = cl, lac = op.lacuna, args = [];
              const nada = [{ i: d.i, k: 0, q: 0, s: '' }];
              if (f === 'N') { if (cl) { livre = ''; args = nada; } else if (lac) { lac = 0; args = [{ ...nada[0], s: '~' }]; } else args = nome(d.i); }
              else if (f === 'Q') { if (v.dat) livre = ''; if (le(d.i, 'QUE').length) args = frase(d.i + 1).map(r => ({ ...r, s: 'que ' + r.s })); }
              else if (f === 'I') args = infin(d.i);
              else if (f === 'DE') { if (le(d.i, 'PR').some(x => x.de)) args = prep(d.i); }
              else if (f === 'NI') { if (cl) livre = ''; for (const n of cl ? [{ i: d.i, k: 0, q: 0, s: '' }] : nome(d.i)) for (const a2 of soltos(n.i, 'meio')) for (const r of infin(a2.i)) args.push({ i: r.i, k: n.k + a2.k, q: n.q + a2.q + a2.a.length, s: [n.s, r.s, ...a2.a].join(' ') }); }
              else if (f === '') args = nada;
              if (livre || lac) continue;
              for (const r of args) fecha(r.i, s, { k: y.k + r.k, q: y.q + r.q, a: y.a }, vb, r.s, out);
            }
          }
        }
  }
  // o que sobra no fim: advérbio, lugar, "triste" falando do sujeito
  function fecha(i, s, z, vb, arg, out) {
    const poe = (i, k, q, a) => out.push({ i, k, q, s: `(${s.s}|${vb}|${arg}|${[...a].sort().join(',')})` });
    for (const r of soltos(i, 'pos')) {
      poe(r.i, z.k + r.k, z.q + r.q, [...z.a, ...r.a]);
      if (!s.nulo) for (const x of le(r.i, 'AJ')) if (x.sujeito !== 0 && casa(x.g, s.g)) for (const w of soltos(r.i + 1, 'pos')) poe(w.i, z.k + r.k + w.k + (arg ? 1 : 0), z.q + r.q + w.q + (arg ? 3 : 0), [...z.a, ...r.a, ...w.a, 'estando ' + W[r.i]]);
    }
  }

  let melhor = null;
  const vale = (i, k, q, s) => { if (i === fim && k <= 2 && (!melhor || k < melhor.custo || (k === melhor.custo && q < melhor.q))) melhor = { custo: k, q, ideia: s }; };
  const ps = frase(0);
  for (const p of ps) {
    vale(p.i, p.k, p.q, p.s);
    if (le(p.i, 'SUB').length) for (const r of frase(p.i + 1)) vale(r.i, p.k + r.k, p.q + r.q, `${p.s} ${W[p.i]} ${r.s}`);
    if (le(p.i, 'CO').length) for (const r of frase(p.i + 1)) vale(r.i, p.k + r.k, p.q + r.q, [p.s, r.s].sort().join(' ' + W[p.i] + ' '));
  }
  if (le(0, 'SUB').length) for (const p of frase(1)) for (const r of frase(p.i)) vale(r.i, p.k + r.k, p.q + r.q, `${r.s} ${W[0]} ${p.s}`); // "quando o chefe saiu, a festa começou"
  return melhor;
}
// Devolve as palavras com maiúscula e pontuação, prontas pra juntar com espaço
export function arrumar(palavras, nomes = ['joão', 'ana', 'bia', 'léo', 'marta', 'rita', 'tonho', 'zeca']) {
  const w = palavras.map(p => p.toLowerCase()).map(p => nomes.includes(p) ? p[0].toUpperCase() + p.slice(1) : p), n = w.length, solta = p => LEXICO[p]?.[0]?.c === 'IN';
  if (solta(w[0])) w[0] += ','; else if (solta(w[n - 1])) { w[n - 2] += ','; w[n - 1] += '!'; }
  w[0] = w[0][0].toUpperCase() + w[0].slice(1); if (!w[n - 1].endsWith('!')) w[n - 1] += '.';
  return w;
}
