// Serviço do LIVRO-CAIXA do clube (tabela public.finance_entries) — recurso Pro.
// Distinto de finance.service.js (que trata a lógica de mensalidade/confirmação).
// Leitura via REST (RLS: só admin do clube lê/escreve). Cache preenchido async,
// UI lê o cache síncrono (mesmo padrão de ratings.service). Ver docs/finance-design.md.

import { comClube, filtroDoClube } from '../../services/clube-ativo.js';
import { mesDaMensalidade } from '../../domain/mensalidade.js';

function getSupabase() {
  const cfg = window.HARMONIA_SUPABASE || {};
  return { url: String(cfg.url || '').replace(/\/+$/, ''), anonKey: cfg.anonKey || '' };
}

function getAccessToken() {
  try {
    return JSON.parse(localStorage.getItem('harmonia_auth_session') || 'null')?.access_token || null;
  } catch (_) {
    return null;
  }
}

function headers(extra = {}) {
  const { anonKey } = getSupabase();
  const token = getAccessToken();
  return {
    'Content-Type': 'application/json',
    apikey: anonKey,
    Authorization: `Bearer ${token || anonKey}`,
    ...extra,
  };
}

// `ok` distingue "carregou e veio vazio" de "não consegui carregar" — sem essa
// distinção a tela mostra saldo R$ 0,00 e o roster INTEIRO em "Em atraso" como
// se fosse verdade, e o admin dispara cobrança pra quem já pagou.
let _cache = { rows: [], loadedAt: 0, ok: false, failed: false };

export function getCachedLedger() { return _cache.rows; }
export function getLedgerStatus() { return { ok: _cache.ok, failed: _cache.failed }; }

// O PostgREST corta a resposta em 1000 linhas sem erro nem aviso, e o saldo é a
// soma de TODAS: faltando uma página, a tela mostraria um saldo errado com cara de
// certo. Por isso pagina, e uma página que falha derruba a leitura inteira.
const PAGINA = 1000;
async function lerTodos(alvo) {
  const rows = [];
  for (let de = 0; ; de += PAGINA) {
    const resp = await fetch(alvo, { headers: headers({ 'Range-Unit': 'items', Range: `${de}-${de + PAGINA - 1}` }) });
    if (resp.status === 416) return rows; // o total era múltiplo exato da página
    if (!resp.ok) return null;
    const lote = await resp.json();
    if (!Array.isArray(lote)) return null;
    // Servidor ignorando o Range devolveria a mesma página para sempre.
    if (de && lote.length && lote[0].id === rows[0].id) return null;
    rows.push(...lote);
    if (lote.length < PAGINA) return rows;
  }
}

// Carrega os lançamentos do clube (RLS já escopa por clube + admin). Cache 15s;
// force=true ignora o cache (após uma escrita). NÃO lança: devolve {ok, rows}
// para o chamador decidir (o `ensureLedgerLoaded` usa isso para permitir retry).
export async function loadLedgerCache(force = false) {
  const { url, anonKey } = getSupabase();
  if (!url || !anonKey) { _cache.failed = true; return { ok: false, rows: _cache.rows }; }
  if (!force && _cache.ok && _cache.loadedAt && Date.now() - _cache.loadedAt < 15000) {
    return { ok: true, rows: _cache.rows };
  }
  try {
    const sel = 'select=id,kind,category,amount,date,description,player_id,cycle_id,source,created_at';
    const rows = await lerTodos(`${url}/rest/v1/finance_entries?${sel}${filtroDoClube()}&order=date.desc,created_at.desc,id.desc`);
    if (!rows) { _cache.failed = true; return { ok: false, rows: _cache.rows }; }
    _cache = { rows, loadedAt: Date.now(), ok: true, failed: false };
    return { ok: true, rows: _cache.rows };
  } catch (_) {
    _cache.failed = true; // mantém as linhas anteriores, mas marca a falha
    return { ok: false, rows: _cache.rows };
  }
}

// Insere um lançamento manual (despesa ou entrada). RLS exige admin do clube.
// Mensalidade de um jogador leva `playerId` e `cycleId` (o mês pago, "2026-12").
export async function addLedgerEntry({ kind, category, amount, date, description, clubId, createdBy, playerId, cycleId }) {
  const { url } = getSupabase();
  if (!url) return { ok: false, reason: 'not_configured' };
  const body = {
    kind: kind === 'receita' ? 'receita' : 'despesa',
    category: String(category || 'outro'),
    amount: Math.round(Number(amount) * 100) / 100,
    date: String(date || '').slice(0, 10),
    description: description ? String(description) : null,
    source: 'manual',
    club_id: clubId || null,
    created_by: createdBy || null,
    ...(playerId ? { player_id: String(playerId) } : {}),
    ...(cycleId ? { cycle_id: String(cycleId) } : {}),
  };
  if (!(body.amount >= 0) || !body.date) return { ok: false, reason: 'invalid' };
  try {
    const resp = await fetch(`${url}/rest/v1/finance_entries`, {
      method: 'POST',
      headers: headers({ Prefer: 'return=representation' }),
      body: JSON.stringify(body),
    });
    if (!resp.ok) return { ok: false, reason: 'http_' + resp.status, detail: await resp.text().catch(() => '') };
    await loadLedgerCache(true);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'network', detail: String(e && e.message || e) };
  }
}

// Corrige um lançamento (RLS exige admin do clube). Só os campos editáveis.
export async function updateLedgerEntry(id, mudanca = {}) {
  const { url } = getSupabase();
  if (!url || !id) return { ok: false, reason: 'invalid' };
  const body = {};
  ['date', 'amount', 'description', 'category', 'cycle_id'].forEach((k) => { if (mudanca[k] !== undefined) body[k] = mudanca[k]; });
  if ('amount' in body) body.amount = Math.round(Number(body.amount) * 100) / 100;
  if (('amount' in body && !(body.amount > 0)) || ('date' in body && !body.date)) return { ok: false, reason: 'invalid' };
  try {
    const resp = await fetch(`${url}/rest/v1/finance_entries?id=eq.${encodeURIComponent(id)}${filtroDoClube()}`, {
      method: 'PATCH',
      headers: headers({ Prefer: 'return=representation' }),
      body: JSON.stringify(body),
    });
    if (!resp.ok) return { ok: false, reason: 'http_' + resp.status };
    // 2xx com zero linhas = a RLS filtrou: nada foi gravado (ver deleteLedgerEntry).
    const linhas = await resp.json().catch(() => []);
    if (!Array.isArray(linhas) || !linhas.length) return { ok: false, reason: 'not_updated' };
    await loadLedgerCache(true);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'network', detail: String(e && e.message || e) };
  }
}

// Exclui um lançamento (RLS exige admin do clube).
export async function deleteLedgerEntry(id) {
  const { url } = getSupabase();
  if (!url || !id) return { ok: false, reason: 'invalid' };
  try {
    const resp = await fetch(`${url}/rest/v1/finance_entries?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: headers({ Prefer: 'return=representation' }),
    });
    if (!resp.ok) return { ok: false, reason: 'http_' + resp.status };
    // A RLS pode filtrar a linha e ainda assim responder 2xx com ZERO linhas
    // afetadas. Sem conferir o corpo, o app dizia "lançamento removido" e ele
    // continuava lá — o admin só descobria ao recarregar.
    const removed = await resp.json().catch(() => []);
    if (!Array.isArray(removed) || removed.length === 0) return { ok: false, reason: 'not_deleted' };
    await loadLedgerCache(true);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'network', detail: String(e && e.message || e) };
  }
}

// Cobra um membro em atraso via push (Edge Function send-push, admin-only). O
// alvo é o player_id exibido no "Em atraso". Retorna ok mesmo se o membro não
// tiver push ligado (0 assinaturas) — o admin vê o feedback de envio.
export async function chargeMember(playerId, name = '', amount = 0) {
  const { url } = getSupabase();
  if (!url || !playerId) return { ok: false, reason: 'invalid' };
  const valor = amount ? ` de ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount)}` : '';
  const primeiro = String(name || '').trim().split(/\s+/)[0] || '';
  try {
    const resp = await fetch(`${url}/functions/v1/send-push`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({
        ...comClube(),
        target: String(playerId),
        title: 'Falta pagar a mensalidade',
        body: `Opa${primeiro ? ', ' + primeiro : ''}! Sua mensalidade${valor} está em aberto. Manda o PIX quando puder. 🙏`,
        url: './',
      }),
    });
    if (!resp.ok) return { ok: false, reason: 'http_' + resp.status };
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'network', detail: String(e && e.message || e) };
  }
}

// ---- Publicar resumo ao grupo (finance_public: admin escreve, membros leem) ----
let _pub = { data: null, loadedAt: 0 };
export function getPublicSummary() { return _pub.data; }

export async function loadPublicSummary(clubId, force = false) {
  const { url, anonKey } = getSupabase();
  if (!url || !anonKey || !clubId) return _pub.data;
  if (!force && _pub.loadedAt && Date.now() - _pub.loadedAt < 15000) return _pub.data;
  try {
    const resp = await fetch(`${url}/rest/v1/finance_public?club_id=eq.${encodeURIComponent(clubId)}&select=data,updated_at&limit=1`, { headers: headers() });
    if (resp.ok) {
      const rows = await resp.json();
      const row = Array.isArray(rows) ? rows[0] : null;
      _pub = { data: row ? { ...(row.data || {}), updatedAt: row.updated_at } : null, loadedAt: Date.now() };
    }
  } catch (_) { /* mantém */ }
  return _pub.data;
}

export async function publishSummary(clubId, summary) {
  const { url } = getSupabase();
  if (!url || !clubId) return { ok: false, reason: 'invalid' };
  try {
    const resp = await fetch(`${url}/rest/v1/finance_public?on_conflict=club_id`, {
      method: 'POST',
      headers: headers({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({ club_id: clubId, data: summary, updated_at: new Date().toISOString() }),
    });
    if (!resp.ok) return { ok: false, reason: 'http_' + resp.status, detail: await resp.text().catch(() => '') };
    await loadPublicSummary(clubId, true);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'network', detail: String(e && e.message || e) };
  }
}

function ym(date) { return String(date || '').slice(0, 7); }
function currentYm() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }

// Saldo acumulado + entradas/saídas do mês de referência (default = mês atual).
export function ledgerSummary(rows = getCachedLedger(), refYm = currentYm()) {
  let saldo = 0, entMes = 0, saiMes = 0;
  for (const r of (Array.isArray(rows) ? rows : [])) {
    const amt = Number(r.amount) || 0;
    saldo += (r.kind === 'receita' ? amt : -amt);
    if (ym(r.date) === refYm) {
      if (r.kind === 'receita') entMes += amt; else saiMes += amt;
    }
  }
  return { saldo, entMes, saiMes };
}

// Quanto já entrou da mensalidade daquele mês, pelo caixa. Quem pagou e quem falta é
// outra conta: domain/mensalidade.js.
export function mensalidadeNoCaixa(rows = getCachedLedger(), refYm = currentYm()) {
  return (Array.isArray(rows) ? rows : [])
    .filter((r) => r.kind === 'receita' && r.category === 'mensalidade' && mesDaMensalidade(r) === refYm)
    .reduce((soma, r) => soma + (Number(r.amount) || 0), 0);
}

// O resumo é publicado à mão, de propósito: é o admin quem decide o que o grupo
// vê. O preço é ele envelhecer sem ninguém notar (em 24/12/2026 o grupo lia o
// saldo de -R$ 450,00 de setembro com R$ 620,00 em caixa).
export function resumoDesatualizado(pub, rows = getCachedLedger(), hoje = currentYm()) {
  if (!pub || !pub.ym) return '';
  if (pub.ym < hoje) return 'mes';
  const atual = ledgerSummary(rows, pub.ym);
  const mudou = ['saldo', 'entMes', 'saiMes'].some((k) => Math.round(atual[k] * 100) !== Math.round((Number(pub[k]) || 0) * 100));
  return mudou ? 'valores' : '';
}
