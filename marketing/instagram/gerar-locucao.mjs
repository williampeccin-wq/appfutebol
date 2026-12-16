#!/usr/bin/env node
// Gera a locução de um roteiro com a voz do sistema do macOS, ajustando a
// velocidade de cada fala até ela caber no teto da sua cena.
//
//   node marketing/instagram/gerar-locucao.mjs --falas=locucao-r8.mjs
//   node marketing/instagram/gerar-locucao.mjs --falas=locucao-r8.mjs --voz=Reed
//
// Por que ajustar: no Remotion cada locução toca dentro da sua cena e é cortada
// no fim dela — fala que passa do teto some, não vaza para a cena seguinte. O
// script mede o que o `say` produziu e, se passou, refaz mais rápido na medida
// exata da sobra. Se nem no limite couber, ele avisa em vez de entregar uma
// fala decapitada: aí ou a frase encurta, ou a cena estica no .tsx.
//
// Os arquivos saem como `<reel>-f<cena>.mp3` — `r8-f1.mp3`, não `f1.mp3`. O
// public/ do Remotion é um só para todos os reels, e o R6 já ocupa f1…f6 lá: sem
// o prefixo, gerar a locução de um reel novo apagaria a do anterior.
//
// Armadilha que custou uma tentativa: o `say` entrega AIFF por padrão, e o
// ffmpeg que vem dentro do Remotion NÃO tem demuxer de AIFF. Por isso o `say`
// grava WAV aqui (--file-format=WAVE) e só então vira mp3. E o afconvert, que é
// nativo, decodifica mp3 mas não codifica — não dá para dispensar o ffmpeg.

import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));

const opcao = (nome, padrao) => {
  const a = process.argv.find((x) => x.startsWith(`--${nome}=`));
  return a ? a.slice(nome.length + 3) : padrao;
};

const ARQ_FALAS = opcao('falas', 'locucao-r8.mjs');
// Velocidade inicial, em palavras por minuto. 180 é a cadência de quem narra
// sem pressa; acima de 215 começa a soar afobado, então é onde o script para.
const BASE = Number(opcao('base', '180'));
const MAX = Number(opcao('max', '215'));

const { FALAS, NOME, VOZ } = await import(resolve(AQUI, ARQ_FALAS));
const voz = opcao('voz', VOZ || 'Luciana');

const DESTINO = resolve(AQUI, 'saida', `locucao-${NOME}`);
const TMP = resolve(DESTINO, '_tmp.wav');
mkdirSync(DESTINO, { recursive: true });

// O ffmpeg: o do sistema, se houver; senão o que vem dentro do projeto Remotion.
const PROJETO_REMOTION = opcao('remotion', `${process.env.HOME}/Downloads/convocados-video`);
const temFfmpeg = (() => {
  try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; }
})();
if (!temFfmpeg && !existsSync(PROJETO_REMOTION)) {
  console.error(`✗ Sem ffmpeg no PATH e sem o projeto Remotion em ${PROJETO_REMOTION}.`);
  console.error('  Aponte outro com --remotion=<pasta> ou instale o ffmpeg.');
  process.exit(1);
}
const paraMp3 = (wav, mp3) => {
  const args = ['-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '48k', mp3];
  if (temFfmpeg) execFileSync('ffmpeg', args, { stdio: 'inherit' });
  else execFileSync('npx', ['remotion', 'ffmpeg', ...args], { cwd: PROJETO_REMOTION, stdio: 'inherit' });
};

const falar = (texto, rate, saida) => {
  execFileSync('say', ['-v', voz, '-r', String(rate),
    '--file-format=WAVE', '--data-format=LEI16@24000', '-o', TMP, texto]);
  paraMp3(TMP, saida);
};

const duracao = (arquivo) => {
  const txt = execFileSync('afinfo', [arquivo], { encoding: 'utf8' });
  const m = txt.match(/estimated duration:\s*([\d.]+)/);
  return m ? Number(m[1]) : NaN;
};

console.log(`Locução do ${String(NOME).toUpperCase()} na voz ${voz}, em ${DESTINO}\n`);

const estouraram = [];
for (const fala of FALAS) {
  const saida = resolve(DESTINO, `${NOME}-f${fala.cena}.mp3`);
  let rate = BASE;
  let dur = NaN;
  let tentativas = 0;

  // Primeiro na cadência normal; depois, se passou, na velocidade que a sobra
  // pede (com 3% de folga, porque o `say` não é perfeitamente proporcional).
  while (tentativas < 4) {
    falar(fala.texto, rate, saida);
    dur = duracao(saida);
    tentativas += 1;
    if (!(dur > fala.teto)) break;
    const pedido = Math.ceil(rate * (dur / fala.teto) * 1.03);
    if (pedido > MAX) { rate = MAX; if (rate === BASE) break; falar(fala.texto, rate, saida); dur = duracao(saida); break; }
    rate = pedido;
  }

  const cabe = dur <= fala.teto;
  if (!cabe) estouraram.push(fala);
  console.log(
    `  ${cabe ? "✓" : "✗"} ${NOME}-f${fala.cena}.mp3  ${dur.toFixed(2)}s / teto ${fala.teto.toFixed(2)}s`
    + `  ·  ${rate} ppm${rate !== BASE ? ' (acelerada)' : ''}  ·  cena ${fala.cena} — ${fala.nome}`,
  );
}
rmSync(TMP, { force: true });

if (estouraram.length) {
  console.log('\nNão couberam nem no limite de velocidade:');
  for (const f of estouraram) {
    console.log(`  cena ${f.cena} (${f.nome}) — teto de ${f.teto}s`);
    console.log(`    "${f.texto}"`);
  }
  console.log('\nEncurte a frase, ou estique a cena: no .tsx do reel, o `dur` dela');
  console.log('na lista CENAS (30 frames = 1 segundo). Mudar só o `dur` basta.');
  process.exitCode = 1;
} else {
  console.log('\nTodas cabem. Copie para o public/ do projeto Remotion e vire COM_VOZ para true.');
}
