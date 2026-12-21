// A mesa: arrastar (ou tocar) as palavras de baixo pra linha do meio, na ordem que quiser.
// Durante o arrasto a peça original não sai do lugar dela na página (só some): se saísse, o iPhone perderia o dedo.
const CORES = ['#ff7eb6', '#ffdf3d', '#2fb4ee', '#f59a2f', '#3fc46a'];

export function criarMesa(el, { onMudar, onToque }) {
  const elLinha = el.querySelector('.mesa-linha'), painel = el.querySelector('.mesa-painel'), elBandeja = el.querySelector('.mesa-bandeja'), elCartas = el.querySelector('.mesa-cartas');
  let pecas = [], base = 0, ordem = [], travado = true, giro = 0, ocultas = new Set(), arr = null;

  function novaPeca(i) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'peca'; b.dataset.i = i; b.textContent = pecas[i];
    if (i >= base) b.classList.add('carta'); else { b.style.setProperty('--c', CORES[i % CORES.length]); if (i % CORES.length === 1) b.classList.add('amarela'); }
    return b;
  }
  let els = [], casas = [];
  function desenhar() {
    els.forEach((b, i) => { b.classList.remove('arrastada'); if (!ordem.includes(i)) casas[i].append(b); });
    elLinha.replaceChildren(...ordem.map(i => els[i]));
    casas.forEach((c, i) => c.classList.toggle('vazia', ordem.includes(i)));
    onMudar?.();
  }
  const alternar = i => { ordem = ordem.includes(i) ? ordem.filter(x => x !== i) : [...ordem, i]; onToque?.(ordem.length); desenhar(); };

  // com o quadro de cabeça pra baixo (Pião), "antes" e "depois" se invertem
  const vira = r => (giro === 180 ? { left: -r.right, right: -r.left, top: -r.bottom, bottom: -r.top } : r);
  function lugar(x, y) {
    if (giro === 180) { x = -x; y = -y; }
    let n = 0;
    for (const i of ordem) {
      if (i === arr.i) continue;
      const r = vira(els[i].getBoundingClientRect());
      if (y > r.bottom + 4 || (y >= r.top - 4 && x > (r.left + r.right) / 2)) n++; else break;
    }
    return n;
  }
  function cancelar() {
    if (!arr) return;
    arr.voo?.remove(); arr.fant?.remove(); arr = null; painel.classList.remove('mira'); desenhar();
  }
  el.addEventListener('pointerdown', e => {
    const b = e.target.closest('.peca'); if (!b || travado || arr || ocultas.has(+b.dataset.i)) return;
    e.preventDefault();
    const r = b.getBoundingClientRect();
    arr = { id: e.pointerId, i: +b.dataset.i, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height, pos: null };
    try { el.setPointerCapture(e.pointerId); } catch { /* segue sem captura */ }
  });
  addEventListener('pointermove', e => {
    if (!arr || e.pointerId !== arr.id) return;
    if (!arr.voo) {
      if (Math.hypot(e.clientX - arr.x, e.clientY - arr.y) < 7) return;
      arr.voo = novaPeca(arr.i); arr.voo.classList.add('voando'); arr.voo.style.width = arr.w + 'px'; document.body.append(arr.voo);
      arr.fant = novaPeca(arr.i); arr.fant.classList.add('fantasma'); els[arr.i].classList.add('arrastada'); onToque?.(1);
    }
    arr.voo.style.left = e.clientX - arr.dx + 'px'; arr.voo.style.top = e.clientY - arr.dy + 'px';
    const c = painel.getBoundingClientRect(), cx = e.clientX - arr.dx + arr.w / 2, cy = e.clientY - arr.dy + arr.h / 2;
    const dentro = cy > c.top - 20 && cy < c.bottom + 10, pos = dentro ? lugar(cx, cy) : null;
    painel.classList.toggle('mira', dentro);
    if (pos === arr.pos) return;
    arr.pos = pos;
    if (pos == null) arr.fant.remove();
    else { const outros = ordem.filter(i => i !== arr.i); elLinha.insertBefore(arr.fant, pos < outros.length ? els[outros[pos]] : null); }
  });
  const larga = e => {
    if (!arr || e.pointerId !== arr.id) return;
    const { i, voo, pos } = arr;
    if (voo) { ordem = ordem.filter(x => x !== i); if (pos != null) ordem.splice(pos, 0, i); onToque?.(2); cancelar(); }
    else { arr = null; if (e.type === 'pointerup') alternar(i); }
  };
  addEventListener('pointerup', larga); addEventListener('pointercancel', larga);
  el.addEventListener('click', e => { const b = e.target.closest('.peca'); if (b && !e.detail && !travado && !ocultas.has(+b.dataset.i)) alternar(+b.dataset.i); }); // teclado

  return {
    el,
    setPalavras(palavras, cartas) {
      cancelar(); pecas = [...palavras, ...cartas]; base = palavras.length; ordem = []; ocultas = new Set();
      els = pecas.map((_, i) => novaPeca(i));
      casas = pecas.map((_, i) => { const c = document.createElement('span'), m = novaPeca(i); m.classList.add('molde'); m.tabIndex = -1; m.setAttribute('aria-hidden', 'true'); delete m.dataset.i; c.className = 'casa'; c.append(m); return c; });
      elBandeja.replaceChildren(...casas.slice(0, base)); elCartas.replaceChildren(...casas.slice(base));
      desenhar();
    },
    limpar() { if (travado) return; cancelar(); ordem = ordem.filter(i => ocultas.has(i)); desenhar(); },
    frase: () => ordem.map(i => pecas[i]),
    cartasUsadas: () => ordem.filter(i => i >= base).map(i => pecas[i]),
    completa: () => ordem.filter(i => i < base).length === base,
    // usados pelos poderes (efeitos.js)
    get PALAVRAS() { return Array.from({ length: base }, (_, i) => i); },
    get total() { return pecas.length; },
    tileEl: i => els[i] || document.createElement('i'),
    ocultar(s) { ocultas = new Set(s); if (arr && ocultas.has(arr.i)) cancelar(); },
    travar(v) { travado = v; if (v) cancelar(); },
    girar(g) { giro = ((g % 360) + 360) % 360; el.style.setProperty('--giro', g + 'deg'); el.classList.toggle('girado', !!g); },
    cancelar,
  };
}
