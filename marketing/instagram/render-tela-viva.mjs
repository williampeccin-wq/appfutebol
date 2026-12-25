#!/usr/bin/env node
// Captura uma tela do app RODANDO, em alta resolução, para os reels.
//
//   node marketing/instagram/render-tela-viva.mjs <dump.json> <saida.png>
//
// Irmão do render-telas.mjs, para o caso que ele não cobre: as telas **largas**
// (o Financeiro no computador, a partir de 1024px). O render-telas monta a tela
// a partir de markup copiado dos templates, o que funciona bem para telas de
// celular pequenas e estáveis. A tela larga tem tabela do ano inteiro, estado de
// conferência e dezenas de células — copiar isso à mão envelhece em uma semana.
//
// Então aqui o caminho é outro: o navegador abre o app de verdade no servidor de
// demonstração (`node .claude/demo-server.mjs`), você deixa a tela no estado que
// quer, despeja o `#app` num JSON, e este script redesenha esse despejo com a
// folha de estilo do app em 3×. O print continua sendo a tela de verdade — só
// que fotografada, em vez de remontada.
//
// O dump.json é `{ largura, altura, html }`. O servidor de demonstração precisa
// estar NO AR durante a captura: as imagens e as fontes saem dele.
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';

const run = promisify(execFile);
const ESCALA = 3;                 // mesmo do render-telas.mjs
const ORIGEM = process.env.DEMO || 'http://localhost:8011';

const CANDIDATOS = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
].filter(Boolean);

async function acharChrome() {
  for (const c of CANDIDATOS) { try { await stat(c); return c; } catch { /* próximo */ } }
  throw new Error('Não achei o Chrome. Aponte com CHROME=/caminho/para/o/binario');
}

const [entrada, saida] = process.argv.slice(2);
if (!entrada || !saida) {
  console.error('uso: node render-tela-viva.mjs <dump.json> <saida.png>');
  process.exit(1);
}

const { largura, altura, html } = JSON.parse(await readFile(entrada, 'utf8'));
const css = await fetch(`${ORIGEM}/css/app.css`).then((r) => {
  if (!r.ok) throw new Error(`o servidor de demonstração respondeu ${r.status} no app.css`);
  return r.text();
}).catch((e) => {
  console.error(`✗ ${e.message}\n  Suba o servidor: node .claude/demo-server.mjs`);
  process.exit(1);
});

// O despejo vem com caminhos de raiz (/img/...), que num file:// não resolvem.
const corpo = html.replaceAll('src="/', `src="${ORIGEM}/`).replaceAll("src='/", `src='${ORIGEM}/`);

const doc = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=${largura}, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800;900&display=swap">
<style>${css}
/* A barra de navegação de baixo é do celular: numa tela larga ela só rouba
   altura do recorte. O resto é o app como ele é. */
.bottom-nav, .nav-bottom { display: none !important; }
html, body { overflow: hidden; }</style>
</head><body>${corpo}</body></html>`;

const trabalho = path.join(tmpdir(), `convocados-viva-${process.pid}`);
await mkdir(trabalho, { recursive: true });
const arquivo = path.join(trabalho, 'tela.html');
await writeFile(arquivo, doc, 'utf8');
await mkdir(path.dirname(saida), { recursive: true });

const chrome = await acharChrome();
try {
  await run(chrome, [
    '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--allow-file-access-from-files',
    `--force-device-scale-factor=${ESCALA}`,
    '--virtual-time-budget=8000',
    `--window-size=${largura},${altura}`,
    `--screenshot=${saida}`,
    `file://${arquivo}`,
  ], { timeout: 60_000 });
} catch (e) {
  try { await stat(saida); } catch {
    console.error(`✗ o Chrome não gerou o PNG — ${e.message.split('\n')[0]}`);
    process.exit(1);
  }
}

const { size } = await stat(saida);
if (size < 20 * 1024) {
  console.error(`✗ ${(size / 1024).toFixed(0)} KB — suspeito de tela em branco`);
  process.exit(1);
}
console.log(`✓ ${saida}  ${largura * ESCALA}×${altura * ESCALA}  ${(size / 1024).toFixed(0)} KB`);
