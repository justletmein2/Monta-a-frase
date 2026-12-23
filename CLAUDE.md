# Instruções para o Claude neste repositório

- Fale em português simples com o Lucas (não é programador) e discorde com franqueza. Mostre prévia/prints antes de pôr em `main` (publica no GitHub Pages).
- Nunca mexa no Aura Battle (`duels-game`).
- Ideia da Carol: formar frases diferentes com as mesmas palavras. 6 rodadas de 40 s (+3 s entre elas), todos com as mesmas palavras, usando TODAS. Sentido novo = 1 ponto; se só uma pessoa achou, 2. Mudar a ordem sem mudar o sentido não conta.
- 4 cartas bônus por pessoa, opcionais; a carta fica presa à rodada em que for usada (só é gasta quando a frase é aceita).
- Recapitulação: uma página por rodada, que passa quando todos tocam em "Pronto" (maioria pronta = 15 s de contagem; em dupla, o primeiro pronto dá 30 s). O anfitrião NÃO decide nada aqui (o Lucas achou que ele tinha poder demais); o aparelho dele só grava a virada. Cada um discorda de até 3 frases; cai por maioria dos que não fizeram, e precisa de mais votos que autores (em 2 jogadores, basta 1).
- Modo família (desligado por padrão) tira grupos e cartas picantes. Sem ele, ~45% das partidas têm 1 rodada picante (7% das rodadas) e 8% das cartas são picantes. Nada de criança nos grupos: as cartas picantes podem cair em qualquer um.
- `public/js/lingua.js`: mini gramática permissiva; `analisar(palavras)` dá `custo` (0 = limpa, 1+ = duvidosa), `q` (ordem incomum) e `ideia` (o sentido, sem a ordem). `palavras.js` e `grupos.js` são GERADOS: `node tools/importar.mjs` (lê `tools/grupos-duet.txt`) e `node tools/gerar.mjs`. `node tools/testar.mjs` prova 600 frases: rode sempre que mexer na gramática.
- `partida.js`: sorteio, cartas, conferência, votos e pontos (sem tela); `mesa.js`: arrastar e tocar; `main.js`: telas e fluxo; `jogo.css`: estilo próprio (`style.css` é cópia do Fecha Conta).
- `efeitos.js`, `net.js`, `audio.js` são cópias adaptadas do Fecha Conta. Boneco e editor vêm direto de `/forma-palavras/js/`. Ainda sem música gravada (`ARQ_PARTIDA` vazio em `audio.js` = sintetizador).
- Firebase: projeto do Forma Palavras, caminho `montafrase/rooms`. Regras em `regras-firebase.txt` (só o bloco; NÃO pedir pra colar arquivo inteiro de outro repositório: a senha da Palhetada só existe no Console).
- O endereço tem M maiúsculo: https://justletmein2.github.io/Monta-a-frase/ (minúsculo dá 404).
- Sala fixa CALU. Teste: pasta com `monta-a-frase/` e `forma-palavras/` (as `public/`) lado a lado, `?local=1&tempo=12` em duas abas.
