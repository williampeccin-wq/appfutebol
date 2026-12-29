#!/usr/bin/env node
// Gera a locução de um roteiro, ajustando a velocidade de cada fala até ela
// caber no teto da sua cena.
//
//   node marketing/instagram/gerar-locucao.mjs --falas=locucao-r8.mjs
//   node marketing/instagram/gerar-locucao.mjs --falas=locucao-r8.mjs --voz=pt-BR-FranciscaNeural
//
// A voz é do `edge-tts`, que são as vozes neurais da Microsoft: três em pt-BR
// (AntonioNeural, FranciscaNeural, ThalitaMultilingualNeural), sem chave e sem
// custo. `edge-tts --list-voices | grep pt-BR` confere.
//
// Por que não o `say`, que é nativo: as vozes de sistema do macOS são compactas
// e soam robóticas — reprovadas em 15/12 para locução de reel. As "enhanced" do
// macOS nem estão instaladas, e ainda assim não chegariam perto destas. Fica o
// registro para ninguém "simplificar" de volta para o `say`.
//
// **O texto sai da máquina.** O edge-tts sintetiza no servidor da Microsoft, não
// aqui: cada fala é enviada para lá. Para legenda de anúncio tanto faz, mas não
// mande por aqui nada que não possa sair, e saiba que sem internet não roda.
//
// Por que ajustar a velocidade: no Remotion cada locução toca dentro da sua cena
// e é cortada no fim dela — fala que passa do teto some, não vaza para a cena
// seguinte. O script mede o que saiu e, se passou, refaz mais rápido na medida
// exata da sobra. Se nem no limite couber, avisa em vez de entregar uma fala
// decapitada: aí ou a frase encurta, ou a cena estica no .tsx.
//
// Os arquivos saem como `<reel>-f<cena>.mp3` — `r8-f1.mp3`, não `f1.mp3`. O
// public/ do Remotion é um só para todos os reels, e o R6 já ocupa f1…f6 lá: sem
// o prefixo, gerar a locução de um reel novo apagaria a do anterior.

import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));

const opcao = (nome, padrao) => {
  const a = process.argv.find((x) => x.startsWith(`--${nome}=`));
  return a ? a.slice(nome.length + 3) : padrao;
};

const ARQ_FALAS = opcao('falas', 'locucao-r8.mjs');
// Acima de +40% a fala fica afobada e a piada morre; é onde o script desiste.
const MAX = Number(opcao('max', '40'));

const { FALAS, NOME, VOZ, TOM_PADRAO, VELOCIDADE_PADRAO } = await import(resolve(AQUI, ARQ_FALAS));
const voz = opcao('voz', VOZ || 'pt-BR-AntonioNeural');

// Energia da leitura. A voz neural lê plano por padrão — para anúncio isso soa
// de velório. Subir o tom e a velocidade um pouco é o que a deixa animada;
// passar de +40Hz vira desenho animado. `base` é o ponto de partida da
// velocidade, que o ajuste de teto pode aumentar depois.
const TOM = opcao('tom', String(TOM_PADRAO ?? 25));
const BASE = Number(opcao('base', String(VELOCIDADE_PADRAO ?? 8)));


const DESTINO = resolve(AQUI, 'saida', `locucao-${NOME}`);
mkdirSync(DESTINO, { recursive: true });

// O serviço da Microsoft limita rajada: numa locução de oito falas ele costuma
// aceitar a primeira e fechar a conexão nas seguintes sem mandar áudio nenhum
// (`ConnectionClosedBeforeAudio`, código 1006). Não é o texto — a mesma frase
// que falha agora passa daqui a dois segundos. Sem a espera abaixo o script
// morria no meio e perdia o lote inteiro (29/12/2026, gerando a R16).
const esperar = (ms) => {
  const fim = Date.now() + ms;
  while (Date.now() < fim) { /* espera ocupada: execFileSync já é síncrono */ }
};

const falar = (texto, pct, saida) => {
  const rate = `${pct >= 0 ? '+' : ''}${pct}%`;
  const pitch = `${Number(TOM) >= 0 ? '+' : ''}${Number(TOM)}Hz`;
  let ultimo;
  for (let tentativa = 0; tentativa < 5; tentativa += 1) {
    if (tentativa) esperar(1500 * tentativa);
    try {
      execFileSync('edge-tts', ['--voice', voz, '--rate', rate, '--pitch', pitch,
        '--text', texto, '--write-media', saida], { stdio: ['ignore', 'ignore', 'ignore'] });
      return;
    } catch (erro) {
      ultimo = erro;
    }
  }
  throw ultimo;
};

const duracao = (arquivo) => {
  const txt = execFileSync('afinfo', [arquivo], { encoding: 'utf8' });
  const m = txt.match(/estimated duration:\s*([\d.]+)/);
  return m ? Number(m[1]) : NaN;
};

console.log(`Locução do ${String(NOME).toUpperCase()} na voz ${voz} (tom ${TOM}Hz, base +${BASE}%), em ${DESTINO}\n`);

const estouraram = [];
for (const fala of FALAS) {
  const saida = resolve(DESTINO, `${NOME}-f${fala.cena}.mp3`);
  let pct = BASE;
  let dur = NaN;

  // Primeiro na cadência natural; depois, se passou, na velocidade que a sobra
  // pede (com 3% de folga, porque o motor não é perfeitamente proporcional).
  for (let tentativa = 0; tentativa < 4; tentativa += 1) {
    falar(fala.texto, pct, saida);
    dur = duracao(saida);
    if (!(dur > fala.teto)) break;
    const pedido = Math.ceil(((dur / fala.teto) * (100 + pct) - 100) + 3);
    if (pedido > MAX) {
      if (pct === MAX) break;
      pct = MAX;
      falar(fala.texto, pct, saida);
      dur = duracao(saida);
      break;
    }
    pct = pedido;
  }

  const cabe = dur <= fala.teto;
  if (!cabe) estouraram.push(fala);
  console.log(
    `  ${cabe ? '✓' : '✗'} ${NOME}-f${fala.cena}.mp3  ${dur.toFixed(2)}s / teto ${fala.teto.toFixed(2)}s`
    + `  ·  +${pct}% de velocidade`
    + `  ·  cena ${fala.cena} — ${fala.nome}`,
  );
}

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
  console.log('\nTodas cabem. Copie para o public/ do projeto Remotion e ligue a voz no .tsx.');
}
