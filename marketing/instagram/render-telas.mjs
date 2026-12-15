#!/usr/bin/env node
// Gera os prints das telas do app para os reels, em tamanho de tela de celular.
//
//   node marketing/instagram/render-telas.mjs            # todas
//   node marketing/instagram/render-telas.mjs r6-03-fila-4
//   node marketing/instagram/render-telas.mjs --telas=telas-r8.mjs
//
// Sai em marketing/instagram/saida/<id>.png (ignorado pelo git — é derivado).
// Usa o Chrome instalado em modo headless; nenhuma dependência de npm.
// Sobrescreva o binário com CHROME=/caminho/para/chrome se precisar.
//
// Carrega a folha de estilo DO APP (appfutebol_run/css/app.css), não uma cópia:
// o print é a tela de verdade com dados fictícios, não um mockup. O markup fica
// em telas-r6.mjs, copiado dos templates de js/core/app.js.
//
// O Chrome não abre janela com menos de 500 px CSS de largura: pedir 390 faz
// ele desenhar em 500 e capturar só os 390 da esquerda — foi assim que o quinto
// ícone da barra de baixo sumiu do primeiro lote. Então a janela é de 500, o
// .app-shell fica na largura máxima dele (480) e o `sips` (nativo do macOS)
// recorta as duas faixas de 10 px do fundo. Saída: 1440×3249, que por acaso é a
// resolução de tela de um Galaxy S.

import { mkdir, writeFile, readFile, rm, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// Qual conjunto de telas renderizar: --telas=telas-r8.mjs. Sem a opção, o R6,
// que foi o primeiro e já está referenciado em outros lugares.
const ARQ_TELAS = (process.argv.find((a) => a.startsWith('--telas=')) || '').slice(8)
  || 'telas-r6.mjs';
const { TELAS } = await import(`./${ARQ_TELAS}`);

const run = promisify(execFile);
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SAIDA = path.join(AQUI, 'saida');
const RAIZ = path.resolve(AQUI, '..', '..', 'appfutebol_run');

const LARGURA = 500;        // mínimo que o Chrome aceita
const LARGURA_APP = 480;    // max-width do .app-shell (css/app.css:51)
const ALTURA = 1083;
const ESCALA = 3;

const CANDIDATOS = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

async function acharChrome() {
  for (const c of CANDIDATOS) {
    try { await stat(c); return c; } catch { /* próximo */ }
  }
  throw new Error(
    'Não achei o Chrome. Instale o Google Chrome ou aponte com CHROME=/caminho/para/o/binario'
  );
}

async function medirPng(arquivo) {
  const b = await readFile(arquivo);
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47) throw new Error('não é um PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), bytes: b.length };
}

// Só o que o print precisa e o app.css não dá: a barra de status falsa no topo
// e a notificação do sistema (que é do Android, não do app).
const EXTRA = `
  html, body { overflow-x: hidden; }
  body { background: var(--hfc-bg, #0C1A38); }
  .app-shell { min-height: ${ALTURA}px; }

  .print-push-shade {
    position: fixed; inset: 0; z-index: 200;
    background: rgba(5, 11, 24, 0.62);
    backdrop-filter: blur(2px);
    padding: 14px 12px 0;
    font-family: 'Sora', -apple-system, sans-serif;
  }
  .print-push-hora {
    color: rgba(255,255,255,0.9); font-size: 13px; font-weight: 600;
    text-align: right; padding: 0 6px 10px;
  }
  .print-push-card {
    margin-top: 58px;   /* não cobre o cabeçalho do app */
    background: #f3f4f6; border-radius: 22px; padding: 14px 16px 16px;
    box-shadow: 0 18px 40px rgba(0,0,0,0.38);
  }
  .print-push-head {
    display: flex; align-items: center; gap: 7px; margin-bottom: 7px;
    font-size: 12.5px; font-weight: 700; color: #4b5563;
  }
  .print-push-head img { width: 17px; height: 17px; object-fit: contain; }
  .print-push-sep { font-weight: 500; color: #9ca3af; }
  .print-push-titulo {
    font-size: 15.5px; font-weight: 800; color: #111827; margin-bottom: 3px;
  }
  .print-push-corpo {
    font-size: 14px; line-height: 1.35; color: #374151;
  }
`;

// Tela "rolada": em vez de window.scrollTo (que o headless ignora na hora da
// captura), sobe o #app com margin-top negativa até o elemento `ancora` cair em
// `alvo` px do topo. Fica preso ao elemento, não a um pixel: mudou o número de
// linhas da lista, o enquadramento continua certo.
const documento = (css, corpo, ancora) => `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=${LARGURA}, initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800;900&display=swap">
<style>${css}
${EXTRA}</style>
</head><body>${corpo}
${ancora ? `<script>
  addEventListener('load', () => {
    const alvo = document.querySelector('${ancora.seletor}');
    const app = document.getElementById('app');
    if (!alvo || !app) throw new Error('âncora não encontrada: ${ancora.seletor}');
    const r = alvo.getBoundingClientRect();
    const topo = r.top + window.scrollY;
    // alvo: px do topo, ou 'centro' para deixar o elemento no meio da tela.
    const onde = ${JSON.stringify(ancora.alvo)};
    const subir = onde === 'centro'
      ? Math.round(topo + r.height / 2 - ${ALTURA} * 0.46)
      : topo - onde;
    app.style.marginTop = (-subir) + 'px';
    // Sem isso a página encurta junto e sobra fundo embaixo: o padding devolve
    // a altura, com o fundo escuro do .content em vez do branco do .app-shell.
    const conteudo = document.querySelector('.content');
    conteudo.style.paddingBottom = (86 + Math.max(subir, 0)) + 'px';
  });
</script>` : ''}
</body></html>`;

async function main() {
  const pedidas = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const fila = pedidas.length ? TELAS.filter((t) => pedidas.includes(t.id)) : TELAS;

  if (!fila.length) {
    console.error(`Nenhuma tela com esse id. Disponíveis:\n  ${TELAS.map((t) => t.id).join('\n  ')}`);
    process.exit(1);
  }

  const chrome = await acharChrome();
  const css = await readFile(path.join(RAIZ, 'css', 'app.css'), 'utf8');
  await mkdir(SAIDA, { recursive: true });
  const trabalho = path.join(tmpdir(), `convocados-telas-${process.pid}`);
  await mkdir(trabalho, { recursive: true });

  const temSips = await stat('/usr/bin/sips').then(() => true, () => false);
  if (!temSips) {
    console.warn('aviso: sem o sips (macOS), o PNG sai com 10 px de fundo de cada lado.');
  }
  const esperadoW = (temSips ? LARGURA_APP : LARGURA) * ESCALA;
  const esperadoH = ALTURA * ESCALA;
  let falhas = 0;

  for (const t of fila) {
    const html = path.join(trabalho, `${t.id}.html`);
    const png = path.join(SAIDA, `${t.id}.png`);
    const corpo = t.html.replaceAll('__RAIZ__', `file://${RAIZ}`);
    await writeFile(html, documento(css, corpo, t.ancora), 'utf8');

    try {
      await run(chrome, [
        '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
        '--allow-file-access-from-files',
        `--force-device-scale-factor=${ESCALA}`,
        '--virtual-time-budget=8000',
        `--window-size=${LARGURA},${ALTURA}`,
        `--screenshot=${png}`,
        `file://${html}`,
      ], { timeout: 60_000 });
    } catch (e) {
      try { await stat(png); } catch {
        console.error(`✗ ${t.id}: o Chrome não gerou o PNG — ${e.message.split('\n')[0]}`);
        falhas++; continue;
      }
    }

    // Recorte centralizado: tira o fundo que sobra dos dois lados do .app-shell.
    if (temSips) {
      await run('/usr/bin/sips', ['-c', String(ALTURA * ESCALA), String(LARGURA_APP * ESCALA), png],
        { timeout: 30_000 });
    }

    const m = await medirPng(png);
    const kb = (m.bytes / 1024).toFixed(0);
    if (m.w !== esperadoW || m.h !== esperadoH) {
      console.error(`✗ ${t.id}: saiu ${m.w}×${m.h}, esperado ${esperadoW}×${esperadoH}`);
      falhas++; continue;
    }
    if (m.bytes < 20 * 1024) {
      console.error(`✗ ${t.id}: ${kb} KB — suspeito de tela em branco`);
      falhas++; continue;
    }
    console.log(`✓ ${t.id.padEnd(16)} ${m.w}×${m.h}  ${kb.padStart(4)} KB  ${t.nome}`);
  }

  await rm(trabalho, { recursive: true, force: true });
  console.log(`\n${fila.length - falhas}/${fila.length} em ${path.relative(process.cwd(), SAIDA)}/`);
  if (falhas) process.exit(1);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
