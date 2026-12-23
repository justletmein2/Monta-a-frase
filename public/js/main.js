// Monta a Frase: telas e fluxo do jogo. Mesma estrutura do Forma Palavras e do Fecha Conta (salas, poderes, perfil).
import { avatarSVG, comemoracaoHTML, lookPadrao, normalizar, nivelDe, faixaNivel, itensNovos } from '/forma-palavras/js/avatar.js';
import { abrirEditorBoneco } from '/forma-palavras/js/boneco-editor.js';
import { arrumar } from './lingua.js';
import { RODADAS, SEGUNDOS, INTERVALO, MAX_DISCORDA, MAX_FRASES, misturar, sortearGrupos, darCartas, melhoresDe, ler, escrever, lerFrases, apurar, planoRobo } from './partida.js';
import { criarMesa } from './mesa.js';
import { criarEfeitos, PODERES, TIPOS } from './efeitos.js';
import * as som from './audio.js';
import * as net from './net.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SEG = Number(params.get('tempo')) || SEGUNDOS; // ?tempo=10 deixa as rodadas curtas (teste)
const GRACA_RECAP = 2500; // espera as últimas frases chegarem antes de recapitular
const TOLERANCIA_ENTRADA = 10000; // quem entra depois disso espera a próxima
const SUSPENSE = 2600, FESTA = 10000;
const LOOK_ROBO = { tipo: 'robo', corRobo: 'prata', modeloRobo: 'quadrado', olhos: 'normal', boca: 'sorriso', fundo: 'ceu', comemora: 'danca', frase: 'ganhei' };

const S = {
  modo: null,            // 'solo' | 'online'
  code: null, meta: null, players: {}, sairSala: null,
  round: -1,             // número da partida
  fase: 'inicio',        // inicio | sala | contagem | jogando | intervalo | espera | recap | campeao | fim
  grupos: [], r: -1, seg: SEG, startAt: 0, dur: 0,
  mao: [], minhas: [], recusadas: [], contra: {}, robo: null,
  espectador: false, atrapalhar: false, ultimaContagem: null, ganhos: null,
};
const agora = () => (S.modo === 'online' ? net.agora() : Date.now());
const meuId = () => (S.modo === 'online' ? net.meuId() : 'eu');
const emPartida = () => ['contagem', 'jogando', 'intervalo'].includes(S.fase);

// ---------- utilidades de tela ----------
function mostrar(id) {
  document.querySelectorAll('.tela').forEach(t => t.classList.toggle('ativa', t.id === id));
  window.scrollTo(0, 0);
}
let toastT;
function toast(msg, ms = 2400) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = n => `${n} ${n === 1 ? 'frase' : 'frases'}`;
function erroInicio(msg) { $('erroInicio').textContent = msg || ''; }
const guardado = {
  ler(k) { try { return localStorage.getItem(k); } catch { return null; } },
  por(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
function confete(qtd = 120) {
  const el = $('confete'), cores = ['#ff5fa2', '#ffd23f', '#2fd47a', '#36b6ff', '#8f6bff', '#ff9f43'];
  for (let i = 0; i < qtd; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = cores[i % cores.length];
    c.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    c.style.setProperty('--r', (Math.random() * 900 - 450) + 'deg');
    c.style.animationDuration = (2.2 + Math.random() * 2.2) + 's';
    c.style.animationDelay = (Math.random() * 0.8) + 's';
    el.appendChild(c);
    setTimeout(() => c.remove(), 5500);
  }
}

// ---------- som e tema (mesmas escolhas do Forma Palavras neste aparelho) ----------
function atualizarBotoesSom() {
  $('btnMusica').classList.toggle('off', !som.isMusicOn());
  $('btnEfeitos').classList.toggle('off', !som.isSfxOn());
}
$('btnMusica').onclick = () => { som.unlockAudio(); som.setMusic(!som.isMusicOn()); som.startMusic(); atualizarBotoesSom(); };
$('btnEfeitos').onclick = () => { som.unlockAudio(); som.setSfx(!som.isSfxOn()); atualizarBotoesSom(); };
atualizarBotoesSom();
document.addEventListener('pointerdown', () => { som.unlockAudio(); som.startMusic(); }, { once: true });

function aplicarTema(t) {
  document.documentElement.dataset.tema = t;
  $('btnTema').textContent = t === 'escuro' ? '☀️' : '🌙';
  $('btnTema').setAttribute('aria-label', t === 'escuro' ? 'Tema claro' : 'Tema escuro');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'escuro' ? '#1b1636' : '#6c5ce7');
}
let tema = guardado.ler('cp_tema') || 'claro';
aplicarTema(tema);
$('btnTema').onclick = () => { tema = tema === 'escuro' ? 'claro' : 'escuro'; guardado.por('cp_tema', tema); aplicarTema(tema); som.sfx('tile', 4); };

// =====================================================================
// PERFIL: é o mesmo do Forma Palavras (gamertag, boneco, XP)
// =====================================================================
const PK = 'cp_perfil2';
let P = { tag: '', look: lookPadrao(), xp: 0, ach: {}, pagas: [] };
const PS = () => (net.modoLocal() ? sessionStorage : localStorage); // no teste cada aba é uma pessoa
try { P = { ...P, ...JSON.parse(PS().getItem(PK) || '{}') }; } catch {}
P.look = normalizar(P.look);
const nivel = () => nivelDe(P.xp || 0);
// grava só o que este jogo muda, sem apagar o resto do perfil (troféus etc.)
function guardarLocal() { try { PS().setItem(PK, JSON.stringify({ ...JSON.parse(PS().getItem(PK) || '{}'), ...P })); } catch {} }

async function sincronizarPerfil() {
  if (net.onlineDisponivel()) {
    try {
      await net.conectar();
      const remoto = await net.lerPerfil();
      if (remoto && remoto.tag) { P = { ...P, ...remoto, ach: { ...(P.ach || {}), ...(remoto.ach || {}) }, pagas: remoto.pagas || [] }; guardarLocal(); }
      else if (P.tag) {
        if (await net.reservarTag(P.tag)) await net.salvarPerfil({ tag: P.tag, look: P.look, xp: P.xp || 0 });
        else { P.tag = ''; guardarLocal(); }
      }
    } catch (e) { console.warn(e); erroInicio('Sem conexão com o servidor agora. Dá pra treinar sozinho.'); }
  }
  desenharInicio();
}
function desenharInicio() {
  const fixa = (guardado.ler('mf_salaFixa') || guardado.ler('fc_salaFixa') || guardado.ler('cp_salaFixa'));
  $('btnSalaFixa').hidden = !fixa;
  if (fixa) $('btnSalaFixa').textContent = `💜 Entrar na sala ${fixa}`;
  $('btnEditar').innerHTML = avatarSVG(P.look, 84);
  $('tagResumo').textContent = P.tag || 'Crie seu boneco';
  const f = faixaNivel(P.xp || 0);
  $('nivelResumo').textContent = 'Nv ' + f.n;
  $('xpBarra').style.width = Math.round(f.frac * 100) + '%';
}
async function editarBoneco() {
  const novo = await abrirEditorBoneco({
    perfil: P, pedirNome: !P.tag,
    salvar: async ({ look, tag }) => {
      if (net.conectado()) {
        if (tag && tag !== P.tag && !(await net.reservarTag(tag, P.tag))) return 'Esse gamertag já tem dono 😬 Tenta outro';
        await net.salvarPerfil(tag ? { look, tag } : { look });
      }
      return null;
    },
  });
  if (!novo) return false;
  P.look = novo.look; if (novo.tag) P.tag = novo.tag;
  guardarLocal(); desenharInicio(); erroInicio();
  if (S.modo === 'online' && S.code) net.atualizarEu(S.code, meuPublico()).catch(() => {});
  return true;
}
$('btnEditar').onclick = editarBoneco;
$('btnEditar2').onclick = editarBoneco;
async function garantirTag() { return P.tag ? true : !!(await editarBoneco()) && !!P.tag; }
const meuPublico = () => ({ name: P.tag, look: P.look, lvl: nivel() });

// XP: 3 por frase + 10 por jogar + 25 por vencer (vale pro boneco em todos os jogos)
function darXP(chave, frases, venceu, nJog) {
  P.pagas = P.pagas || [];
  if (P.pagas.includes(chave)) return null;
  const antes = { nivel: nivel(), ach: { ...P.ach } };
  const ganho = frases * 3 + 10 + (venceu && nJog > 1 ? 25 : 0);
  P.xp = (P.xp || 0) + ganho;
  P.pagas = [...P.pagas, chave].slice(-30);
  guardarLocal();
  if (net.conectado()) net.salvarPerfil({ xp: P.xp, pagas: P.pagas }).catch(() => {});
  const depois = { nivel: nivel(), ach: P.ach };
  return { ganho, subiu: depois.nivel > antes.nivel, nivel: depois.nivel, novos: itensNovos(antes, depois) };
}

// =====================================================================
// INÍCIO / SALAS
// =====================================================================
$('codigo').oninput = () => { $('codigo').value = $('codigo').value.toUpperCase().replace(/[^A-Z]/g, ''); };
$('codigo').onkeydown = e => { if (e.key === 'Enter') $('btnEntrar').click(); };
if (params.get('sala')) $('codigo').value = params.get('sala').toUpperCase().slice(0, 4);

async function comBotao(b, fn, erro) {
  if (!(await garantirTag())) return;
  erroInicio(); b.disabled = true;
  try { await fn(); } catch (e) { console.warn(e); erroInicio(/permission/i.test(e.message || '') ? 'O banco ainda não liberou este jogo (faltam as regras do Firebase).' : erro + (e.message || e)); }
  b.disabled = false;
}
$('btnCriar').onclick = () => comBotao($('btnCriar'), async () => { await net.conectar(); await entrarNaSala(await net.criarSala()); }, 'Não deu pra criar a sala: ');
$('btnEntrar').onclick = () => comBotao($('btnEntrar'), async () => {
  const code = $('codigo').value.trim().toUpperCase();
  if (code.length !== 4) { erroInicio('O código tem 4 letras'); return; }
  await net.conectar();
  if (net.SALAS_FIXAS.includes(code)) { await net.abrirSalaFixa(code); await entrarNaSala(code); }
  else if (!(await net.salaExiste(code))) erroInicio('Não achei essa sala 🤔');
  else await entrarNaSala(code);
}, 'Não deu pra entrar: ');
$('btnSalaFixa').onclick = () => comBotao($('btnSalaFixa'), async () => {
  const code = $('btnSalaFixa').textContent.slice(-4);
  await net.conectar(); await net.abrirSalaFixa(code); await entrarNaSala(code);
}, 'Não deu pra entrar: ');
$('btnSolo').onclick = () => {
  S.modo = 'solo'; S.fase = 'sala'; S.round = 0; S.code = null; S.players = {};
  S.meta = { host: 'eu', status: 'lobby', round: 0, familia: guardado.ler('mf_familia') === '1' };
  mostrar('telaSala'); desenharSala();
};

function porNaUrl(code) {
  const q = new URLSearchParams(location.search);
  if (code) q.set('sala', code); else q.delete('sala');
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
}
async function entrarNaSala(code) {
  S.modo = 'online'; S.code = code; S.round = -1; S.fase = 'sala'; S.meta = null;
  try { sessionStorage.setItem('mf_sala', code); } catch {}
  if (net.SALAS_FIXAS.includes(code)) guardado.por('mf_salaFixa', code);
  porNaUrl(code);
  $('codigoSala').textContent = code;
  mostrar('telaSala');
  S.sairSala = await net.entrar(code, meuPublico(), aoMudarSala);
  som.sfx('join');
}
function voltarAoInicio() {
  fx.limpar(); fecharEscolha(); liberarTela();
  try { sessionStorage.removeItem('mf_sala'); } catch {}
  if (S.sairSala) S.sairSala();
  Object.assign(S, { sairSala: null, modo: null, code: null, meta: null, players: {}, fase: 'inicio', round: -1, apuracao: null });
  mesa.travar(true); som.setMusica('menu');
  porNaUrl(null); desenharInicio(); mostrar('telaInicio');
}
$('btnSairSala').onclick = voltarAoInicio;
$('btnSairFim').onclick = voltarAoInicio;
let sairArmado = 0;
$('btnSairJogo').onclick = () => {
  if (Date.now() - sairArmado < 2500) { voltarAoInicio(); return; }
  sairArmado = Date.now(); toast('Toque em "Sair" de novo pra sair da partida');
};

const souHost = () => S.modo !== 'online' || (S.meta && S.meta.host === net.meuId());
const jogadoresDaRodada = () => Object.entries(S.players).filter(([, p]) => p.round === S.round).map(([id, p]) => ({ id, ...p }));

let assumindo = false;
function verificarHost() { // o anfitrião saiu? o jogador online mais antigo assume
  const m = S.meta; if (!m || assumindo) return;
  const host = S.players[m.host];
  if (host && host.online) return;
  const online = Object.entries(S.players).filter(([, p]) => p.online).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
  if (online.length && online[0][0] === net.meuId()) {
    assumindo = true;
    net.atualizarMeta(S.code, { host: net.meuId() }).catch(() => {}).finally(() => { assumindo = false; });
  }
}
function aoMudarSala(estado) {
  S.meta = estado.meta; S.players = estado.players;
  if (!S.meta) return;
  verificarHost();
  const m = S.meta;
  if (m.status === 'playing' && m.round !== S.round) {
    if (net.agora() < m.startAt + m.dur * 1000 - 3000) { iniciarPartida(m); return; }
    S.round = m.round; // chegou com a partida no fim: espera a próxima
  }
  if (m.status === 'lobby' && S.fase !== 'sala') { S.fase = 'sala'; fx.limpar(); fecharEscolha(); som.setMusica('menu'); mostrar('telaSala'); }
  if (S.fase === 'sala') desenharSala();
  if (emPartida()) { desenharPlacarVivo(); verPoder(); verAtaques(); }
  if (['recap', 'campeao', 'fim'].includes(S.fase)) verReacoes();
  if (S.fase === 'recap') desenharRecap();
  if (S.fase === 'fim') desenharFim();
}
// muda a sala (ou só aqui, no treino)
function mudarMeta(dados) {
  if (S.modo === 'online') return net.atualizarMeta(S.code, dados).catch(() => toast('Conexão fraca… tenta de novo'));
  Object.assign(S.meta, dados); if (S.fase === 'sala') desenharSala();
}

let qtdAntes = 0;
function desenharSala() {
  const online = S.modo === 'online', host = souHost();
  $('cartaoCodigo').hidden = $('cartaoJogadores').hidden = $('linhaAtrapalhar').hidden = !online;
  if (online) {
    const fixa = net.SALAS_FIXAS.includes(S.code);
    const lista = Object.entries(S.players).filter(([id, p]) => !fixa || p.online || id === net.meuId()).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
    $('listaJog').innerHTML = lista.map(([id, p]) => `
      <li class="${p.online ? '' : 'fora'}">
        ${avatarSVG(p.look, 44)}<span class="nome-jog">${esc(p.name)}</span><small class="nv">Nv ${Number(p.lvl) || 1}</small>
        ${id === S.meta.host ? '<span class="tag">👑 anfitrião</span>' : id === net.meuId() ? '<span class="tag">você</span>' : ''}
      </li>`).join('');
    const on = lista.filter(([, p]) => p.online).length;
    $('qtdJog').textContent = `(${on})`;
    if (on > qtdAntes && qtdAntes) som.sfx('join');
    qtdAntes = on;
  }
  $('chkFamilia').checked = !!S.meta.familia;
  $('chkFamilia').disabled = !host;
  $('chkAtrapalhar').checked = !!S.meta.atrapalhar;
  $('chkAtrapalhar').disabled = !host;
  $('btnComecar').hidden = !host;
  $('esperando').hidden = host;
}
$('chkFamilia').onchange = () => { if (souHost()) { guardado.por('mf_familia', $('chkFamilia').checked ? '1' : '0'); mudarMeta({ familia: $('chkFamilia').checked }); } };
$('chkAtrapalhar').onchange = () => { if (souHost()) mudarMeta({ atrapalhar: $('chkAtrapalhar').checked }); };

$('btnCompartilhar').onclick = async () => {
  const url = location.origin + location.pathname + '?sala=' + S.code;
  try {
    if (!navigator.share) throw new Error('sem share');
    await navigator.share({ title: 'Monta a Frase', text: `Bora jogar Monta a Frase! Sala ${S.code}`, url });
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    try { await navigator.clipboard.writeText(url); toast('Link copiado! Manda pra galera 📲'); }
    catch { toast('Mande este link: ' + url, 5000); }
  }
};

function comecar() {
  if (!souHost()) return;
  const familia = !!S.meta.familia;
  const partida = { status: 'playing', familia, grupos: sortearGrupos(familia).join('|'), seg: SEG, round: (S.meta.round || 0) + 1, startAt: agora() + 4200, dur: RODADAS * (SEG + INTERVALO) - INTERVALO, recap: null, poder: null, atrapalhar: !!S.meta.atrapalhar };
  if (S.modo === 'online') mudarMeta(partida);
  else { Object.assign(S.meta, partida); iniciarPartida(S.meta); }
}
$('btnComecar').onclick = comecar;
$('btnDeNovo').onclick = comecar;
$('btnConfigSala').onclick = () => {
  if (!souHost()) return;
  if (S.modo === 'online') mudarMeta({ status: 'lobby' });
  else { S.fase = 'sala'; mostrar('telaSala'); desenharSala(); }
};

// =====================================================================
// PARTIDA: 6 rodadas, todo mundo com as mesmas palavras ao mesmo tempo
// =====================================================================
let bolhaT;
function bolha(texto, tipo = '', ms = 2600) {
  const b = $('msg'); clearTimeout(bolhaT);
  b.className = 'mesa-msg'; void b.offsetWidth; b.className = 'mesa-msg ' + tipo; b.textContent = texto;
  if (ms && texto) bolhaT = setTimeout(() => { b.className = 'mesa-msg'; b.textContent = ''; }, ms);
}
function balanca(classe) { const p = $('painel'); p.classList.remove('boa', 'ruim'); void p.offsetWidth; p.classList.add(classe); }
const mesa = criarMesa($('mesa'), { onToque: n => som.sfx('tile', n), onMudar: () => { $('btnVale').disabled = !mesa?.completa(); } });
const fx = criarEfeitos($('mesaWrap'), mesa);

// em que rodada estamos e há quantos milissegundos ela começou
function momento(t) { const per = (S.seg + INTERVALO) * 1000, el = t - S.startAt, r = Math.floor(el / per); return { r, ms: el - r * per }; }
const cartasGastas = () => Object.fromEntries(S.minhas.flatMap(f => f.cartas.map(c => [c, f.r])));

async function iniciarPartida(m) {
  S.round = m.round; // já marca, pra não iniciar duas vezes enquanto lê o banco
  let salvo = null, espectador = false;
  if (S.modo === 'online') {
    salvo = await net.lerEu(S.code).catch(() => null);
    const voltou = salvo && salvo.round === m.round; // recarregou a página no meio da partida
    if (!voltou) { espectador = net.agora() - m.startAt > TOLERANCIA_ENTRADA; salvo = null; }
  }
  const grupos = String(m.grupos || '').split('|').filter(Boolean);
  Object.assign(S, {
    grupos, seg: m.seg || SEGUNDOS, startAt: m.startAt, dur: m.dur, r: -1, fase: 'contagem', ultimaContagem: null, ganhos: null, espectador,
    atrapalhar: !!m.atrapalhar, ataquesVistos: new Set(), poderVisto: null, concedido: null, recusadas: [], contra: {}, apuracao: null, campeaoVisto: false, pagVista: -1,
    mao: salvo ? String(salvo.mao || '').split(',').filter(Boolean) : darCartas(grupos, !!m.familia), minhas: [],
    robo: S.modo === 'solo' ? { mao: darCartas(grupos, !!m.familia), gastas: [], frases: {}, plano: [] } : null,
  });
  fx.limpar(); fecharEscolha(); bolha('');
  if (salvo) {
    S.minhas = lerFrases(salvo.frases, grupos, S.mao);
    S.chaves = Object.keys(salvo.frases || {}).length;
    net.atualizarEu(S.code, { ...meuPublico(), online: true }).catch(() => {});
    toast('Você voltou pra partida! Suas frases estão salvas 👍');
  } else {
    S.chaves = 0;
    if (S.modo === 'online' && !espectador) net.atualizarEu(S.code, { ...meuPublico(), round: S.round, score: 0, count: 0, frases: null, contra: null, pronto: null, mao: S.mao.join(','), ataque: null, online: true }).catch(() => {});
  }
  mesa.travar(true); mesa.setPalavras([], []); atualizarAchadas();
  $('txtRodada').textContent = `1/${RODADAS}`; $('txtTempo').textContent = S.seg; $('barraTempo').style.transform = ''; $('barraTempo').parentElement.classList.remove('acabando');
  $('telaJogo').classList.toggle('assistindo', espectador); $('avisoEspectador').hidden = !espectador;
  cobrir('3');
  mostrar('telaJogo'); desenharPlacarVivo();
  som.setMusica('partida'); pedirTelaAcesa();
}
function cobrir(txt, sub = '') { $('contagem').hidden = false; $('contagemN').textContent = txt; $('contagemSub').textContent = sub; }
function abrirRodada(r) {
  S.r = r; S.fase = 'jogando'; S.ultimaContagem = null;
  fx.limpar(); bolha('');
  const gastas = cartasGastas();
  mesa.setPalavras(misturarDiferente(S.grupos[r].split(' ')), S.mao.filter(c => gastas[c] == null || gastas[c] === r));
  $('txtRodada').textContent = `${r + 1}/${RODADAS}`; atualizarAchadas();
  $('txtCartas').textContent = S.mao.some(c => gastas[c] == null || gastas[c] === r) ? 'Suas cartas bônus (opcionais)' : 'Você já usou todas as cartas';
  som.sfx('count', 1);
  if (S.espectador) cobrir('👀', 'Você entra na próxima'); else { $('contagem').hidden = true; mesa.travar(false); }
  if (S.robo) S.robo.plano = planoRobo(r, S.grupos[r], S.robo);
}
function misturarDiferente(w) { const o = w.join(' '); let m; do m = misturar(w); while (m.join(' ') === o); return m; }
function fecharRodada() {
  S.fase = 'intervalo'; mesa.travar(true); fx.limpar(); fecharEscolha(); som.sfx('whoosh'); S.ultimaContagem = null;
}
function atualizarAchadas() {
  const l = S.minhas.filter(f => f.r === Math.max(S.r, 0));
  $('txtAchadas').textContent = plural(l.length);
  $('achadas').innerHTML = [...l].reverse().map(f => `<div>${fraseHTML(f)}</div>`).join('');
  $('meusPontos').textContent = S.minhas.length;
}
// a frase com as cartas bônus marcadas em amarelo
const fraseHTML = f => arrumar(f.w).map((t, i) => (f.cartas.includes(f.w[i]) ? `<mark>${esc(t)}</mark>` : esc(t))).join(' ');

$('btnLimpar').onclick = () => mesa.limpar();
$('btnVale').onclick = () => {
  if (S.fase !== 'jogando' || S.espectador || !mesa.completa()) return;
  const w = mesa.frase(), a = ler(w), cartas = mesa.cartasUsadas(), txt = arrumar(w).join(' ');
  const nao = (msg, s = 'bad') => { som.sfx(s); balanca('ruim'); bolha(msg, 'erro'); };
  if (!a) { if (!S.recusadas.includes(txt)) S.recusadas.push(txt); return nao('Essa ordem não forma uma frase'); }
  const igual = S.minhas.find(f => f.r === S.r && f.ideia === a.ideia);
  if (igual) return nao(igual.w.join() === w.join() ? 'Essa você já fez' : 'Mudou a ordem, mas o sentido é o mesmo', 'repeat');
  if (S.chaves >= MAX_FRASES) return nao('Chega, você já fez frase demais! 🤯');
  const gastas = cartasGastas(), nova = cartas.some(c => gastas[c] == null);
  const f = { r: S.r, ms: Math.max(0, Math.round(momento(agora()).ms)), w, cartas, ideia: a.ideia, custo: a.custo };
  S.minhas.push(f); som.sfx(cartas.length ? 'big' : 'good', 2); balanca('boa');
  if (navigator.vibrate) navigator.vibrate(15);
  bolha(a.custo ? 'Passou, mas podem discordar…' : nova ? 'Valeu! Carta usada nesta rodada' : 'Valeu!', 'ok');
  atualizarAchadas(); desenharPlacarVivo();
  if (S.modo === 'online') net.marcarFrase(S.code, S.chaves, escrever(f), S.minhas.length).catch(() => toast('Conexão fraca… tentando de novo'));
  S.chaves++;
};

function desenharPlacarVivo() {
  const js = (S.modo === 'online' ? jogadoresDaRodada().map(p => (p.id === net.meuId() ? { ...p, count: S.minhas.length } : p))
    : [{ id: 'eu', name: P.tag || 'Você', look: P.look, count: S.minhas.length }, { id: 'robo', name: 'Robô', look: LOOK_ROBO, count: Object.keys(S.robo?.frases || {}).length }])
    .sort((a, b) => (b.count || 0) - (a.count || 0));
  $('placarVivo').innerHTML = js.map(p => `<span class="chip-jog ${p.id === meuId() ? 'eu' : ''}">${avatarSVG(p.look, 28)}${esc(p.name)} <b>${Number(p.count) || 0}</b></span>`).join('');
}

// =====================================================================
// ATRAPALHAR: da 3ª rodada em diante,
// quem está com menos frases ganha um poder pra usar em alguém (igual ao Forma Palavras)
// =====================================================================
const JANELA_ESCOLHA = 9000;
function concederPoder(t) { // um por rodada, da 3ª em diante, 5 s depois de ela começar
  const { r, ms } = momento(t), k = r - 2, p = S.meta && S.meta.poder;
  if (k < 0 || r >= RODADAS || ms < 5000 || ms > 15000) return;
  if ((p && p.round === S.round && p.k >= k) || S.concedido === S.round + ':' + k) return;
  const js = jogadoresDaRodada().filter(j => j.online);
  if (js.length < 2) return;
  S.concedido = S.round + ':' + k;
  const menor = Math.min(...js.map(j => j.count || 0)), ultimos = js.filter(j => (j.count || 0) === menor);
  const quem = ultimos[Math.floor(Math.random() * ultimos.length)], tipo = TIPOS[Math.floor(Math.random() * TIPOS.length)];
  net.atualizarMeta(S.code, { poder: { round: S.round, k, para: quem.id, tipo, ate: t + JANELA_ESCOLHA } }).catch(() => {});
}
function verPoder() { // eu ganhei um poder? mostra a escolha de quem atrapalhar
  const p = S.meta && S.meta.poder;
  if (!p || p.round !== S.round || S.fase !== 'jogando' || p.para !== net.meuId() || !PODERES[p.tipo]) return;
  const id = p.round + ':' + p.k;
  if (S.poderVisto === id || net.agora() > p.ate) return;
  S.poderVisto = id; abrirEscolha(p);
}
function abrirEscolha(p) {
  const po = PODERES[p.tipo];
  S.escolha = p;
  $('poderIcone').textContent = po.icone; $('poderNome').textContent = po.nome; $('poderDesc').textContent = po.desc;
  const alvos = jogadoresDaRodada().filter(j => j.id !== net.meuId() && j.online).sort((a, b) => (b.count || 0) - (a.count || 0));
  $('poderAlvos').innerHTML = alvos.map(j => `<button class="alvo" data-id="${esc(j.id)}">${avatarSVG(j.look, 38)}<div><span>${esc(j.name)}</span><small>${plural(Number(j.count) || 0)}</small></div></button>`).join('');
  $('poderSheet').hidden = false;
  som.sfx('poder');
  if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
}
function fecharEscolha() { S.escolha = null; $('poderSheet').hidden = true; }
$('poderAlvos').onclick = e => {
  const b = e.target.closest('.alvo'), p = S.escolha;
  if (!b || !p) return;
  const alvo = b.dataset.id, nome = S.players[alvo]?.name || '';
  fecharEscolha();
  net.atualizarEu(S.code, { ataque: { round: p.round, k: p.k, para: alvo, tipo: p.tipo, em: net.agora() } }).catch(() => {});
  toast(`${PODERES[p.tipo].icone} Você atrapalhou ${nome}! 😈`);
};
function verAtaques() { // alguém usou um poder: se foi em mim, aplica; senão, só avisa
  const m = S.meta && S.meta.poder;
  for (const [id, pl] of Object.entries(S.players)) {
    const a = pl.ataque;
    if (!a || a.round !== S.round || !PODERES[a.tipo]) continue;
    const chave = id + ':' + a.round + ':' + a.k;
    if (S.ataquesVistos.has(chave)) continue;
    S.ataquesVistos.add(chave);
    if (!m || m.para !== id || m.k !== a.k || net.agora() - a.em > 12000) continue; // só vale quem ganhou o poder
    if (a.para === net.meuId()) receberPoder(a.tipo, pl.name);
    else if (id !== net.meuId()) toast(`${PODERES[a.tipo].icone} ${pl.name} atrapalhou ${S.players[a.para]?.name || 'alguém'}!`);
  }
}
function receberPoder(tipo, quem) {
  if (S.fase !== 'jogando' || S.espectador) return;
  bolha(`${PODERES[tipo].icone} ${quem} te atrapalhou!`, 'atacado', 2200);
  if (navigator.vibrate) navigator.vibrate([80, 50, 80]);
  fx.aplicar(tipo);
}

// ---------- relógio ----------
function tique() {
  const t = agora();
  if (S.fase === 'contagem') {
    const falta = Math.ceil((S.startAt - t) / 1000);
    if (falta > 0) {
      if (falta !== S.ultimaContagem) { S.ultimaContagem = falta; cobrir(Math.min(falta, 3), 'Primeira rodada'); if (falta <= 3) som.sfx('count', 0); }
      return;
    }
    S.fase = 'intervalo';
  }
  if (S.fase === 'jogando' || S.fase === 'intervalo') {
    const { r, ms } = momento(t), resta = Math.max(0, S.seg * 1000 - ms), seg = Math.ceil(resta / 1000);
    if (r >= RODADAS || (r === RODADAS - 1 && resta <= 0)) { acabouTempo(); return; }
    if (resta > 0) {
      if (r !== S.r) abrirRodada(r);
      const mostra = fx.relogio(seg); // o "Relógio maluco" só muda o que aparece
      $('barraTempo').style.transform = `scaleX(${resta / (S.seg * 1000)})`; $('txtTempo').textContent = mostra;
      $('barraTempo').parentElement.classList.toggle('acabando', mostra <= 5);
      if (mostra <= 5 && mostra > 0 && mostra !== S.ultimaContagem) { S.ultimaContagem = mostra; som.sfx('tick'); }
      if (r === RODADAS - 1) som.setUrgencia(seg <= 10 ? 1.18 : 1.08);
      while (S.robo?.plano.length && S.robo.plano[0].t * S.seg / SEGUNDOS <= ms) { S.robo.frases['f' + Object.keys(S.robo.frases).length] = S.robo.plano.shift().v; desenharPlacarVivo(); }
      if (S.modo === 'online' && S.atrapalhar) {
        if (souHost()) concederPoder(t);
        if (S.escolha) {
          const falta = S.escolha.ate - t;
          $('poderBarra').style.transform = `scaleX(${Math.max(0, falta / JANELA_ESCOLHA)})`;
          if (falta <= 0) { fecharEscolha(); toast('⌛ O poder passou…'); }
        }
      }
    } else {
      if (S.fase === 'jogando') fecharRodada();
      const falta = Math.ceil(((S.seg + INTERVALO) * 1000 - ms) / 1000);
      if (falta !== S.ultimaContagem) { S.ultimaContagem = falta; cobrir(falta, r + 2 === RODADAS ? 'Última rodada!' : `Rodada ${r + 2}`); som.sfx('count', 0); }
    }
  }
  if (S.fase === 'espera' && t >= S.startAt + S.dur * 1000 + (S.modo === 'online' ? GRACA_RECAP : 1200)) comecarRecap();
  if (S.fase === 'recap') { if ((S.meta.recap?.pag || 0) >= RODADAS) irPraFesta(); else cuidarDaPagina(t); }
  if (S.fase === 'campeao') rodarFesta(t - (S.meta.recap?.em || 0));
}
setInterval(tique, 50); // (e não requestAnimationFrame) pra andar mesmo com a aba em segundo plano

function acabouTempo() {
  S.fase = 'espera'; S.r = RODADAS - 1;
  fx.limpar(); fecharEscolha(); mesa.travar(true);
  som.sfx('end'); som.setMusica('recap'); liberarTela(); cobrir('⏰', 'Acabou!');
  if (S.modo === 'online' && souHost()) net.atualizarMeta(S.code, { status: 'ended' }).catch(() => {});
}

// =====================================================================
// RECAPITULAÇÃO: uma página por rodada, a mesma pra todo mundo. Ela passa quando todos tocam em "Pronto";
// quem não fez a frase pode discordar, e ela cai se a maioria dos outros discordar.
// =====================================================================
function participantes() {
  const eu = { id: meuId(), name: P.tag || 'Você', look: P.look, frases: S.minhas, contra: S.contra };
  if (S.modo !== 'online') {
    const robo = { id: 'robo', name: 'Robô', look: LOOK_ROBO, frases: lerFrases(S.robo.frases, S.grupos, S.robo.mao), contra: {} };
    for (const f of S.minhas.filter(f => f.custo && !robo.frases.some(x => x.r === f.r && x.ideia === f.ideia)).slice(0, MAX_DISCORDA)) robo.contra[apurar([{ id: 'eu', frases: [f] }]).ideias[0].chave] = true; // implica com as duvidosas
    return [eu, robo];
  }
  const js = jogadoresDaRodada().filter(p => p.id !== eu.id).map(p => {
    const contra = Object.fromEntries(Object.keys(p.contra || {}).sort().slice(0, MAX_DISCORDA).map(k => [k, true]));
    return { id: p.id, name: p.name, look: p.look, contra, frases: lerFrases(p.frases, S.grupos, String(p.mao || '').split(',')) };
  });
  if (!S.espectador) js.push(eu);
  return js.sort((a, b) => a.id.localeCompare(b.id));
}
function comecarRecap() {
  S.contra = S.modo === 'online' ? { ...(S.players[net.meuId()]?.round === S.round ? S.players[net.meuId()]?.contra : {}) } : {};
  S.pronto = S.players[net.meuId()]?.pronto || ''; S.passou = null;
  S.fase = 'recap'; montarReacoes(); desenharRecap(); mostrar('telaRecap');
}
const pagina = () => Math.min(S.meta.recap?.pag || 0, RODADAS - 1);
function desenharRecap() {
  const js = S.jog = participantes(), A = S.apuracao = apurar(js), pag = pagina(), eu = meuId(), jog = id => js.find(j => j.id === id) || {};
  const nova = S.pagVista !== pag; if (nova) { S.pagVista = pag; som.sfx('whoosh'); scrollTo(0, 0); }
  const votei = Object.keys(S.contra).length, sobram = MAX_DISCORDA - votei;
  $('recapSecao').textContent = `Rodada ${pag + 1} de ${RODADAS}`;
  $('recapPalavras').textContent = S.grupos[pag].split(' ').sort((a, b) => a.localeCompare(b, 'pt')).join(' · ');
  const ideias = A.ideias.filter(x => x.r === pag).sort((a, b) => b.autores.length - a.autores.length || a.autores[0].id.localeCompare(b.autores[0].id) || a.autores[0].f.ms - b.autores[0].f.ms);
  const nomes = ids => ids.map(id => (id === eu ? 'você' : esc(jog(id).name))).join(', ').replace(/, ([^,]*)$/, ' e $1').replace(/^você/, 'Você');
  const cartoes = ideias.map((x, i) => {
    const textos = [...new Set(x.autores.map(a => fraseHTML(a.f)))], minha = x.autores.some(a => a.id === eu), votou = !!S.contra[x.chave];
    const firme = x.precisa > x.outros; // gente demais fez a mesma: não tem como cair
    const conta = firme || js.length < 3 ? '' : `👎 ${x.votos.length} de ${x.precisa} pra cair`;
    const obs = [x.votos.length ? `${nomes(x.votos)} ${x.votos.length > 1 ? 'discordaram' : 'discordou'}` : '', x.caiu ? '' : conta].filter(Boolean).join(' · ');
    return `<div class="fr ${x.caiu ? 'caiu' : ''} ${x.vale === 2 ? 'so' : ''}" style="animation-delay:${nova ? i * 90 : -2000}ms">
      <span class="fr-quem">${x.autores.map(a => avatarSVG(jog(a.id).look, 38)).join('')}</span>
      <div class="fr-txt"><small>${nomes(x.autores.map(a => a.id))}</small>${textos.map(t => `<b>${t}</b>`).join('')}${obs ? `<em>${obs}</em>` : ''}</div>
      <span class="fr-pts">${x.caiu ? '0' : '+' + x.vale}</span>
      ${!minha && !firme && !S.espectador ? `<button class="discordo ${votou ? 'on' : ''}" data-k="${x.chave}" ${!votou && !sobram ? 'disabled' : ''}>${votou ? '↩️ Desfazer' : '👎 Discordo'}</button>` : ''}</div>`;
  });
  const vistas = new Set(ideias.map(x => x.ideia)), sobra = melhoresDe(S.grupos[pag]).filter(x => !vistas.has(x[1])).slice(0, 3);
  if (!ideias.length) cartoes.push('<div class="fr-extra"><b>Ninguém montou nenhuma 😱</b></div>');
  if (sobra.length) cartoes.push(`<div class="fr-extra"><b>Ninguém viu:</b>${sobra.map(x => `<div>${esc(arrumar(x[0].split(' ')).join(' '))}</div>`).join('')}</div>`);
  $('recapPalco').innerHTML = cartoes.join('');
  $('recapAviso').textContent = S.espectador ? '' : sobram ? `Você ainda pode discordar ${sobram} ${sobram === 1 ? 'vez' : 'vezes'} nesta partida` : `Você já usou suas ${MAX_DISCORDA} discordâncias`;
  desenharProntos();
}
$('recapPalco').onclick = e => {
  const k = e.target.closest('.discordo')?.dataset.k; if (!k || S.fase !== 'recap') return;
  if (S.contra[k]) delete S.contra[k]; else { if (Object.keys(S.contra).length >= MAX_DISCORDA) return; S.contra[k] = true; som.sfx('bad'); }
  if (S.modo === 'online') net.votar(S.code, k, !!S.contra[k]).catch(() => toast('Conexão fraca… tenta de novo'));
  desenharRecap();
};

// ---------- todo mundo pronto? ----------
// Cada um marca "Pronto"; quando todos marcam, a página passa. Com a maioria pronta, começa uma contagem (ninguém trava o jogo).
// O aparelho do anfitrião só grava a virada no banco: ele não decide nada.
const ESPERA_MAIORIA = 15000, ESPERA_DUPLA = 30000; // em dupla, "maioria" não existe: o primeiro pronto dá 30 s pro outro
const marcaPronto = () => `${S.round}:${pagina()}`;
function prontos() {
  const l = jogadoresDaRodada().filter(p => p.online || p.id === net.meuId()).filter(p => p.id !== net.meuId() || !S.espectador);
  return { total: l.length, sim: l.filter(p => (p.id === net.meuId() ? S.pronto : p.pronto) === marcaPronto()), nao: l.filter(p => (p.id === net.meuId() ? S.pronto : p.pronto) !== marcaPronto()) };
}
function irPag(pag) {
  const recap = { pag, em: agora() };
  if (S.modo === 'online') return net.atualizarMeta(S.code, { recap });
  S.meta.recap = recap; if (pag < RODADAS) desenharRecap();
}
function desenharProntos() {
  const ultima = pagina() + 1 >= RODADAS, b = $('btnProxPag'), av = $('recapEspera');
  if (S.modo !== 'online') { av.hidden = true; b.disabled = false; b.textContent = ultima ? '🏆 Ver quem ganhou' : 'Próxima ▶'; return; }
  const { total, sim, nao } = prontos(), eu = S.pronto === marcaPronto(), lim = S.meta.recap?.limite, seg = lim ? Math.max(0, Math.ceil((lim - agora()) / 1000)) : null;
  $('recapCtl').hidden = S.espectador;
  b.disabled = eu; b.textContent = eu ? '✅ Pronto!' : ultima ? '✅ Pronto pra ver quem ganhou' : '✅ Pronto';
  const txt = [`Prontos: ${sim.length} de ${total}`, sim.length && nao.length ? `falta ${nao.map(p => (p.id === net.meuId() ? 'você' : p.name)).join(', ')}` : '', seg != null && nao.length ? `passa em ${seg} s` : ''].filter(Boolean).join(' · ');
  av.hidden = false; if (av.textContent !== txt) av.textContent = txt;
}
function cuidarDaPagina(t) {
  if (S.modo !== 'online') return;
  desenharProntos();
  if (!souHost()) return;
  const { total, sim, nao } = prontos(), lim = S.meta.recap?.limite, pag = pagina();
  const grava = (chave, dados) => { if (S.passou === chave) return; S.passou = chave; net.atualizarMeta(S.code, { recap: dados }).catch(() => { S.passou = null; }); };
  if ((total && !nao.length) || (lim && t >= lim)) grava(`v${pag}`, { pag: pag + 1, em: t });
  else if (!lim && (!total || sim.length > total / 2 || (total === 2 && sim.length === 1))) grava(`l${pag}`, { pag, em: S.meta.recap?.em || t, limite: t + (total === 2 ? ESPERA_DUPLA : ESPERA_MAIORIA) });
}
$('btnProxPag').onclick = () => {
  if (S.modo !== 'online') { irPag(pagina() + 1); return; }
  S.pronto = marcaPronto(); som.sfx('good', 1);
  net.atualizarEu(S.code, { pronto: S.pronto }).catch(() => { S.pronto = ''; toast('Conexão fraca… tenta de novo'); });
  desenharProntos();
};

// ---------- quem ganhou ----------
function irPraFesta() { S.fase = 'campeao'; S.campeaoVisto = false; $('festa').innerHTML = `<div class="rc titulo suspense"><div class="tambor">🥁</div><h2>E quem venceu foi…</h2></div>`; som.sfx('rufar'); mostrar('telaFesta'); }
function rodarFesta(ms) {
  if (ms < SUSPENSE) return;
  if (ms > SUSPENSE + FESTA) { irProFim(); return; }
  if (S.campeaoVisto) return;
  S.campeaoVisto = true; fecharPlacar();
  const { pontos } = S.apuracao, topo = Math.max(0, ...Object.values(pontos)), v = S.jog.filter(j => pontos[j.id] === topo);
  $('festa').innerHTML = `<div class="rc campeao"><div class="lugar">${v.length > 1 ? '🤝 EMPATE NO TOPO!' : '🏆 QUE LÁBIA! 🏆'}</div>
    <div class="quem vencedores">${v.map(j => comemoracaoHTML(j.look, v.length > 1 ? 96 : 140)).join('')}</div>
    <div class="nome-grande">${v.map(j => esc(j.name)).join(' & ')}</div><div class="placar-grande">${topo} ${topo === 1 ? 'ponto' : 'pontos'}</div></div>`;
  som.sfx('fanfarra'); confete(160);
  if (navigator.vibrate) navigator.vibrate([60, 80, 60, 80, 200]);
}
function fecharPlacar() { // conta final, já com todos os votos
  S.jog = participantes(); S.apuracao = apurar(S.jog);
  const eu = meuId(), topo = Math.max(...S.jog.map(j => S.apuracao.pontos[j.id])), nFr = S.apuracao.ideias.filter(x => !x.caiu && x.autores.some(a => a.id === eu)).length;
  if (!S.espectador && !S.ganhos) S.ganhos = darXP(`mf:${S.code || 'solo'}:${S.round}:${S.startAt}`, nFr, S.apuracao.pontos[eu] === topo, S.modo === 'online' ? S.jog.length : 1);
}

// ---------- reações ----------
function montarReacoes() {
  $('reacoes').innerHTML = ['👏', '❤️', '😂', '😠', '🔥', '🤓'].map(e => `<button class="reacao" data-e="${e}" aria-label="Reagir ${e}">${e}</button>`).join('');
  S.reacoesVistas = new Map();
  for (const [id, p] of Object.entries(S.players || {})) if (p.reacao) S.reacoesVistas.set(id, p.reacao.n);
}
let ultimaReacao = 0;
$('reacoes').addEventListener('click', e => {
  const b = e.target.closest('.reacao'), t = Date.now();
  if (!b || t - ultimaReacao < 200) return; // sem metralhadora de emoji
  ultimaReacao = t;
  b.classList.remove('apertou'); void b.offsetWidth; b.classList.add('apertou');
  soltarEmoji(b.dataset.e, '');
  if (S.modo === 'online') net.atualizarEu(S.code, { reacao: { e: b.dataset.e, n: t, em: net.agora() } }).catch(() => {});
});
function verReacoes() {
  if (!S.reacoesVistas) return;
  for (const [id, p] of Object.entries(S.players || {})) {
    const r = p.reacao;
    if (!r || id === net.meuId() || S.reacoesVistas.get(id) === r.n) continue;
    S.reacoesVistas.set(id, r.n);
    if (net.agora() - r.em < 3000) soltarEmoji(r.e, p.name);
  }
}
function soltarEmoji(e, nome) {
  const d = document.createElement('div'); d.className = 'emoji-voando';
  d.style.left = (12 + Math.random() * 76) + 'vw';
  d.style.setProperty('--gira', (Math.random() * 40 - 20).toFixed(0) + 'deg');
  d.innerHTML = `<span>${esc(e)}</span>${nome ? `<small>${esc(nome)}</small>` : ''}`;
  document.body.appendChild(d); setTimeout(() => d.remove(), 1100);
}

// =====================================================================
// RESULTADO FINAL
// =====================================================================
function irProFim() { if (!S.campeaoVisto) fecharPlacar(); S.fase = 'fim'; som.setMusica('menu'); $('ranking').innerHTML = ''; desenharFim(); mostrar('telaFim'); }
function desenharFim() {
  if (!S.apuracao) return;
  const { pontos, ideias } = S.apuracao, eu = meuId();
  const js = S.jog.map(j => ({ ...j, score: pontos[j.id] || 0 })).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'pt'));
  const lugar = s => 1 + new Set(js.filter(j => j.score > s).map(j => j.score)).size;
  if (!$('ranking').childElementCount) {
    $('podio').innerHTML = js.slice(0, 3).map((p, i) => `<div class="degrau p${i + 1}">${avatarSVG(p.look, 60)}
      <span class="nome">${['🥇', '🥈', '🥉'][lugar(p.score) - 1]} ${esc(p.name)}</span><div class="bloco">${p.score}</div></div>`).join('');
    const g = S.ganhos; $('ganhos').hidden = !g;
    if (g) {
      const f = faixaNivel(P.xp || 0);
      $('ganhos').innerHTML = `<div class="xp-ganho">+${g.ganho} XP</div>
        <div class="nivel-linha"><span class="nivel">Nv ${f.n}</span><div class="xp"><div style="width:${Math.round(f.frac * 100)}%"></div></div></div>
        ${g.subiu ? `<div class="desbloqueio">🎉 Subiu pro nível ${g.nivel}!</div>` : ''}
        ${g.novos.length ? `<div>Desbloqueou: <b>${g.novos.map(esc).join(', ')}</b></div>` : ''}`;
    }
    $('ranking').innerHTML = js.map(p => {
      const l = ideias.filter(x => x.autores.some(a => a.id === p.id)).sort((a, b) => a.r - b.r);
      return `<details ${p.id === eu ? 'open' : ''}><summary><b>${lugar(p.score)}º</b>${avatarSVG(p.look, 34)}${esc(p.name)}<span class="pts">${p.score} ${p.score === 1 ? 'ponto' : 'pontos'}</span></summary>
        <div class="fim-frases">${l.map(x => `<div class="${x.caiu ? 'caiu' : ''}">${fraseHTML(x.autores.find(a => a.id === p.id).f)} <b>${x.caiu ? '0' : '+' + x.vale}</b></div>`).join('') || '<small>nenhuma 😅</small>'}</div></details>`;
    }).join('');
    $('cartaoRecusadas').hidden = !S.recusadas.length;
    $('recusadas').innerHTML = S.recusadas.map(f => `<div>${esc(f)}</div>`).join('');
  }
  const host = souHost();
  $('btnDeNovo').hidden = $('btnConfigSala').hidden = !host;
  $('btnConfigSala').textContent = S.modo === 'online' ? '⚙️ Voltar pra sala' : '⚙️ Mudar as opções';
  $('esperandoNovo').hidden = host;
}
$('btnCopiar').onclick = async () => { try { await navigator.clipboard.writeText(S.recusadas.join('\n')); toast('Lista copiada!'); } catch { toast('Não deu pra copiar. Selecione a lista com o dedo.'); } };

// ---------- tela acesa durante a partida ----------
let wake = null;
async function pedirTelaAcesa() { try { wake = await navigator.wakeLock?.request('screen'); } catch {} }
function liberarTela() { try { wake?.release(); } catch {} wake = null; }
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.fase === 'jogando') pedirTelaAcesa(); });

// ---------- começo ----------
async function voltarPraSala() { // recarregou a página numa sala, ou abriu um link de convite
  let sala = null;
  try { sala = sessionStorage.getItem('mf_sala'); } catch {}
  if (!sala || sala !== (params.get('sala') || '').toUpperCase() || !P.tag || !net.conectado()) return;
  try { if (await net.salaExiste(sala)) await entrarNaSala(sala); } catch (e) { console.warn(e); }
}
if (!net.modoLocal() && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
desenharInicio();
sincronizarPerfil().then(voltarPraSala);

// título: as peças se embaralham e montam "Monta a Frase" de novo, como no jogo
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const l = $('logoLinha'), certa = [...l.children], tortas = [[2, 1, 0], [1, 2, 0], [2, 0, 1]];
  let vez = 0;
  const poe = ordem => {
    const antes = certa.map(b => [b.offsetLeft, b.offsetTop]); l.append(...ordem);
    certa.forEach((b, i) => { const x = antes[i][0] - b.offsetLeft, y = antes[i][1] - b.offsetTop; b.animate?.([{ transform: `translate(${x}px, ${y}px)` }, { transform: `translate(${x / 2}px, ${y / 2 - 14}px) rotate(${i % 2 ? 6 : -6}deg)` }, { transform: 'none' }], { duration: 600, easing: 'ease-in-out' }); });
  };
  setInterval(() => { if (!l.offsetParent) return; poe(tortas[vez++ % 3].map(i => certa[i])); setTimeout(() => poe(certa), 1100); }, 5000);
}

if (net.modoLocal()) Object.assign(window, { __S: S, __net: net, __mesa: mesa, __poder: t => fx.aplicar(t) });
