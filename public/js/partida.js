// Regras da partida, sem tela: sorteio, cartas, conferência das frases, votos e pontos.
import { analisar, CARTAS, CARTAS_PICANTES } from './lingua.js';
import { GRUPOS } from './grupos.js';

export const RODADAS = 6, SEGUNDOS = 40, INTERVALO = 3, MAX_CARTAS = 4, MAX_DISCORDA = 3, MAX_FRASES = 99;
const CHANCE_PICANTE = 0.45, CHANCE_CARTA_PICANTE = 0.08; // 45% das partidas têm 1 rodada picante (uns 7% das rodadas)
export const misturar = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- sorteio (só o anfitrião) ----------
const texto = g => g.p.join(' ');
const memoria = { ler() { try { return JSON.parse(localStorage.getItem('mf_vistos') || '[]'); } catch { return []; } }, por(v) { try { localStorage.setItem('mf_vistos', JSON.stringify(v)); } catch { /* sem memória */ } } };
export function sortearGrupos(familia) { // devolve os textos dos grupos, do mais curto pro mais longo
  let vistos = memoria.ler();
  const sorteia = (pic, n) => {
    const todos = GRUPOS.filter(g => !!g.picante === pic); let l = todos.filter(g => !vistos.includes(texto(g)));
    if (l.length < n) { const nomes = todos.map(texto); vistos = vistos.filter(t => !nomes.includes(t)); l = todos; }
    l = misturar(l); const saem = []; // um de cada jeitão enquanto der
    while (saem.length < n) { const i = l.findIndex(x => !saem.some(y => y.t === x.t)); saem.push(...l.splice(Math.max(i, 0), 1)); }
    return saem;
  };
  const pic = !familia && Math.random() < CHANCE_PICANTE ? sorteia(true, 1) : [], gs = [...pic, ...sorteia(false, RODADAS - pic.length)];
  memoria.por([...vistos, ...gs.map(texto)]);
  return gs.sort((a, b) => a.p.length - b.p.length).map(texto);
}
export function darCartas(grupos, familia) {
  const usadas = new Set(grupos.flatMap(g => g.split(' '))), livres = misturar(CARTAS.filter(c => !usadas.has(c))), quentes = misturar(CARTAS_PICANTES.filter(c => !usadas.has(c)));
  return Array.from({ length: MAX_CARTAS }, () => (!familia && quentes.length && Math.random() < CHANCE_CARTA_PICANTE ? quentes.pop() : livres.pop()));
}
export const melhoresDe = grupo => GRUPOS.find(g => texto(g) === grupo)?.boas || [];

// ---------- frases ----------
const cache = new Map();
export function ler(palavras) { const k = palavras.join(','); if (!cache.has(k)) cache.set(k, analisar(palavras)); return cache.get(k); }
export const escrever = f => `${f.r}|${f.ms}|${f.w.join(',')}`;
// Lê as frases que vieram do banco e só deixa passar as que valem mesmo nesta partida
export function lerFrases(frases, grupos, mao) {
  const out = [], cartaDe = {};
  const lista = Object.entries(frases || {}).sort((a, b) => +a[0].slice(1) - +b[0].slice(1));
  for (const [, v] of lista) {
    const [r, ms, resto] = String(v).split('|'), w = (resto || '').split(','), falta = (grupos[+r] || '').split(' ').filter(Boolean), cartas = [];
    if (!falta.length) continue;
    for (const p of w) { const i = falta.indexOf(p); if (i >= 0) falta.splice(i, 1); else cartas.push(p); }
    if (falta.length || new Set(cartas).size !== cartas.length || cartas.some(c => !mao.includes(c) || (cartaDe[c] ?? +r) !== +r)) continue;
    const a = ler(w); if (!a || out.some(x => x.r === +r && x.ideia === a.ideia)) continue;
    cartas.forEach(c => { cartaDe[c] = +r; });
    out.push({ r: +r, ms: +ms || 0, w, cartas, ideia: a.ideia, custo: a.custo });
  }
  return out;
}

// ---------- placar com os votos ----------
const resumo = s => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
// jogadores: [{id, frases, contra: {chave: true}}]. Uma frase cai quando a maioria de quem NÃO fez ela discorda;
// quem fez conta como voto a favor (dois que fizeram a mesma não perdem pra um). Em dois jogadores, basta o outro.
export function apurar(jogadores) {
  const ideias = new Map();
  for (const j of jogadores) for (const f of j.frases) {
    const chave = f.r + '_' + resumo(f.ideia);
    if (!ideias.has(chave)) ideias.set(chave, { chave, r: f.r, ideia: f.ideia, autores: [] });
    ideias.get(chave).autores.push({ id: j.id, f });
  }
  const pontos = Object.fromEntries(jogadores.map(j => [j.id, 0]));
  for (const x of ideias.values()) {
    x.autores.sort((a, b) => a.f.ms - b.f.ms || a.id.localeCompare(b.id));
    const outros = jogadores.filter(j => !x.autores.some(a => a.id === j.id));
    x.votos = outros.filter(j => j.contra?.[x.chave]).map(j => j.id);
    x.outros = outros.length;
    x.precisa = jogadores.length <= 2 ? 1 : Math.max(Math.floor(outros.length / 2), x.autores.length) + 1;
    x.caiu = outros.length > 0 && x.votos.length >= x.precisa;
    x.vale = x.autores.length === 1 && jogadores.length > 1 ? 2 : 1;
    if (!x.caiu) for (const a of x.autores) pontos[a.id] += x.vale;
  }
  return { ideias: [...ideias.values()], pontos };
}

// ---------- robô do treino ----------
// Acha uma frase a cada 8 a 15 segundos; de vez em quando arrisca uma forçada ou joga uma carta
export function planoRobo(r, grupo, robo) {
  const g = GRUPOS.find(x => texto(x) === grupo); if (!g) return [];
  const boas = misturar(g.boas), duv = misturar(g.duv), out = [], livre = robo.mao.find(c => !robo.gastas.includes(c));
  const comCarta = [];
  if (livre && Math.random() < 0.65) for (const [f] of boas.slice(0, 8)) { const w = f.split(' '); for (let i = 0; i <= w.length; i++) { const x = [...w.slice(0, i), livre, ...w.slice(i)], a = ler(x); if (a && !a.custo && a.q < 2) comCarta.push(x); } }
  const extras = misturar(comCarta).slice(0, 2);
  for (let t = 7 + Math.random() * 6; t < SEGUNDOS - 2; t += 8 + Math.random() * 7) {
    let w; if (extras.length && Math.random() < 0.5) { w = extras.pop(); if (!robo.gastas.includes(livre)) robo.gastas.push(livre); }
    else { const x = duv.length && Math.random() < 0.3 ? duv.pop() : boas.pop(); if (!x) break; w = x[0].split(' '); }
    out.push({ t: t * 1000, v: `${r}|${Math.round(t * 1000)}|${w.join(',')}` });
  }
  return out;
}
