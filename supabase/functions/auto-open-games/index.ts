// Cron de 5 min (Web Push). Faz duas coisas, todas idempotentes e controladas
// pela Central de Notificações (app_meta.data.settings.notifications):
//   1) Abre inscrições de jogos com auto_open_at vencido e avisa todos.
//   2) Avisa todos quando abre a votação do CHURRASCO (23h do dia do jogo).
//   3) Avisa todos quando a votação de DESEMPENHO fecha e as Notas da rodada
//      ficam à mostra (12h, ver appfutebol_run/js/modules/notas/notas.service.js).
// O push de votação de DESEMPENHO é disparado pelo admin ao lançar resultado
// (send-push trigger_voting via app.js), não mais por este cron.
// Cada aviso é único por jogo (índices uq_push_log_open / uq_push_log_voting).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
// Cópia idêntica de appfutebol_run/js/domain/presenca-automatica.js (o teste
// tests/presenca-automatica.regression.mjs exige as duas iguais byte a byte).
import {
  entradasDaPresencaAutomatica, linhaDoBanco, planejarPresencaAutomatica, presencaAutomaticaLigada,
} from "./presenca-automatica.js";

// CORS por allowlist de Origin (consistente com as demais funções), em vez de
// wildcard "*". Na prática esta função é cron-only (exige x-cron-secret) e
// server-to-server nem usa CORS — mas restringir é higiene/defesa em profundidade.
const ALLOWED_ORIGIN = (o: string): boolean =>
  /^https?:\/\/localhost(:\d+)?$/i.test(o)
  || /^https:\/\/([a-z0-9-]+\.)*harmoniafc-prod\.pages\.dev$/i.test(o)
  || /^https:\/\/([a-z0-9-]+\.)*convocados-44x\.pages\.dev$/i.test(o)
  || /^https:\/\/([a-z0-9-]+\.)*convocados\.app\.br$/i.test(o);
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") || "";
  const h: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
    "Vary": "Origin",
  };
  if (origin && ALLOWED_ORIGIN(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

// "Tabela não existe" separa o projeto single-tenant (fallback abaixo) de uma falha
// real de leitura, que continua devolvendo 500. Não basta olhar o SQLSTATE 42P01: o
// PostgREST resolve tabela pelo schema cache e devolve PGRST205 ANTES de chegar ao
// Postgres — foi o que manteve o cron em 500 mesmo depois do primeiro conserto.
const MISSING_TABLE_CODES = new Set(["42P01", "PGRST205", "PGRST202", "PGRST200"]);
function isMissingTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  if (err.code && MISSING_TABLE_CODES.has(err.code)) return true;
  return /does not exist|schema cache/i.test(String(err.message || ""));
}
// Coluna ausente (42703 no Postgres, PGRST204 no schema cache do PostgREST).
const MISSING_COLUMN_CODES = new Set(["42703", "PGRST204"]);
function isMissingColumn(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  if (err.code && MISSING_COLUMN_CODES.has(err.code)) return true;
  return /column .* does not exist|could not find the .* column/i.test(String(err.message || ""));
}

const KIND_OPEN = "inscricoes_abertas";
const KIND_CHURR = "votacao_churrasco";
const KIND_NOTAS = "notas_da_rodada";
// Espelho de NOTAS_RODADA_HORAS e janelaDaVotacao (notas.service.js): Deno não
// importa o módulo do app. Mexeu lá, mexa aqui.
const NOTAS_RODADA_HORAS = 12;
function fimDaVotacaoMs(results: Array<Record<string, unknown>>, gameDate: string, horas: number): number {
  if (!(horas > 0)) return NaN;
  const data = String(gameDate || "").slice(0, 10);
  if (!data) return NaN;
  const lancado = results
    .filter((r) => String(r?.date || "").slice(0, 10) === data)
    .map((r) => Date.parse(String(r?.created_at || "")))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => b - a)[0];
  return lancado ? lancado + horas * 3600_000 : NaN;
}

function nowBrtMinute(): string {
  const brt = new Date(Date.now() - 3 * 60 * 60 * 1000);
  return brt.toISOString().slice(0, 16);
}
function formatGameDate(raw: string): string {
  const s = String(raw || "").trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}` : s;
}
function churrascoOpenMs(date: string): number {
  const d = String(date || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return NaN;
  return Date.parse(`${d}T23:00:00-03:00`);
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  const json = (body: Record<string, unknown>, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const VAPID_PUBLIC = Deno.env.get("VAPID_PUBLIC_KEY")!;
  const VAPID_PRIVATE = Deno.env.get("VAPID_PRIVATE_KEY")!;
  const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") || "mailto:admin@harmonia.app";
  const CRON_SECRET = Deno.env.get("CRON_SECRET") || "";

  if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) {
    return json({ error: "unauthorized" }, 401);
  }
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return json({ error: "vapid_not_configured" }, 500);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);

  // Projeto sem a tabela `clubs` (single-tenant): resolvido logo abaixo, antes de
  // qualquer uso. Mora aqui em cima porque claim()/subsOfClub() fecham sobre ele.
  let singleTenant = false;

  // Envia uma notificação para uma lista de inscrições; remove as mortas.
  async function pushTo(subs: Array<{ endpoint: string; p256dh: string; auth: string }>, title: string, body: string, clubId: string) {
    const payload = JSON.stringify({ title, body, url: `./?clube=${clubId}` });
    let sent = 0, removed = 0;
    // 04/09/2026: os erros que não fossem 404/410 eram engolidos e o resultado do
    // envio era descartado pelo chamador. O push_log gravava status "sent" ANTES
    // de enviar (é linha de dedup), então 10 falhas de 403 ficavam invisíveis:
    // do banco, parecia entregue. Agora o motivo sobe junto.
    const errors: string[] = [];
    for (const sub of subs || []) {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload);
        sent += 1;
      } catch (err) {
        const e = err as { statusCode?: number; body?: string; message?: string };
        const sc = e?.statusCode;
        const corpo = String(e?.body || e?.message || err);
        // 404/410 = inscrição expirada. VapidPkHashMismatch = inscrição amarrada a
        // uma chave VAPID anterior à rotação; é irrecuperável do lado do servidor e
        // ficaria falhando para sempre. Nos dois casos apagamos: sem inscrição, o
        // app volta a mostrar o convite "Avisos no celular" e a pessoa reativa,
        // gerando uma inscrição nova com a chave atual.
        // Cada serviço de push redige diferente: FCM devolve 400 {"reason":"VapidPkHashMismatch"},
        // outros devolvem 403 "the VAPID credentials ... do not correspond". Casar os dois.
        const chaveVelha = /VapidPkHashMismatch|do not correspond to the credentials/i.test(corpo);
        if (sc === 404 || sc === 410 || chaveVelha) {
          await admin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
          removed += 1;
        } else if (errors.length < 3) errors.push(`${sc ?? "?"} ${corpo.slice(0, 100)}`);
      }
    }
    return { sent, removed, errors };
  }
  // Insere a linha de dedup (POR CLUBE); true se é a primeira vez (deve enviar).
  async function claim(kind: string, gameKey: string, title: string, body: string, clubId: string): Promise<boolean> {
    const row: Record<string, unknown> = { kind, game_key: gameKey, title, body, status: "sent" };
    // SEMPRE tenta com club_id primeiro. Omiti-lo quando a coluna EXISTE seria pior
    // que o bug original: os índices uq_push_log_* são por (kind, game_key, club_id)
    // e NULL não colide com NULL em índice único — o dedup morreria e o mesmo aviso
    // sairia a cada 5 min durante a janela inteira (13h, no caso do churrasco).
    const first = await admin.from("push_log").insert({ ...row, club_id: clubId });
    if (!first.error) return true;
    if (!isMissingColumn(first.error)) return false; // 23505 (já enviado) ou erro real
    const retry = await admin.from("push_log").insert(row); // projeto sem a coluna
    return !retry.error;
  }

  // Variante do claim() que confere ANTES de inserir. O índice único de
  // notas_da_rodada vem numa migration; se ela ainda não foi aplicada, o insert
  // nunca colide e o mesmo aviso sairia a cada 5 min durante as 12h. Com o
  // SELECT antes, o pior caso sem o índice é uma corrida rara de duas
  // invocações, não uma enxurrada.
  async function claimUmaVez(kind: string, gameKey: string, title: string, body: string, clubId: string): Promise<boolean> {
    const q = admin.from("push_log").select("id").eq("kind", kind).eq("game_key", gameKey).limit(1);
    const { data, error } = await (singleTenant ? q : q.eq("club_id", clubId));
    if (error) { console.error("[auto-open] push_log read", clubId, error.message); return false; }
    if (data && data.length) return false;
    return claim(kind, gameKey, title, body, clubId);
  }

  const out: Record<string, unknown> = { now: nowBrtMinute(), clubs: 0, opened: 0, churrasco: 0, notas: 0 };
  const nowMs = Date.now();
  const nowBrt = nowBrtMinute();

  // Multi-tenant: itera TODOS os clubes; cada um tem seu blob app_meta key=club_id.
  // MAS nem todo projeto tem a tabela `clubs`: o harmonia-fc nasceu single-tenant e
  // nunca recebeu as migrations do multi-tenant. Lá esta leitura falha com "tabela
  // ausente" e
  // a função saía em 500 ANTES de olhar qualquer jogo — o cron rodava de 5 em 5 min,
  // nada abria e nenhum push saía, sem rastro no app (INCIDENTE 17/08: o jogo de
  // 19/08 tinha auto_open_at 17/08 21:00 e teve de ser aberto na mão). Quando a
  // tabela não existe, cada linha de app_meta é um "clube" e não há plano para gatear.
  let clubList: Array<{ id: string; plan?: string }> = [];
  const clubsRead = await admin.from("clubs").select("id, plan");
  if (!clubsRead.error) {
    clubList = (clubsRead.data || []) as Array<{ id: string; plan?: string }>;
  } else if (isMissingTable(clubsRead.error)) {
    singleTenant = true;
    const { data: metaKeys, error: metaKeysErr } = await admin.from("app_meta").select("key");
    if (metaKeysErr) { console.error("[auto-open] app_meta keys read:", metaKeysErr.message); return json({ error: "app_meta_query_failed" }, 500); }
    // Sem tabela de planos não há o que gatear: o clube único vale como pro.
    clubList = (metaKeys || []).map((row) => ({ id: String(row.key), plan: "pro" }));
  } else {
    console.error("[auto-open] clubs read:", clubsRead.error.code, clubsRead.error.message);
    return json({ error: "clubs_query_failed", code: clubsRead.error.code || null, message: String(clubsRead.error.message || "").slice(0, 200) }, 500);
  }
  out.single_tenant = singleTenant;

  // Sem a tabela `clubs`, as colunas club_id das tabelas de push também não existem
  // (mesmas migrations). Como nesse projeto há um clube só, ler tudo == filtrar.
  async function subsOfClub(clubId: string) {
    const query = admin.from("push_subscriptions").select("endpoint, p256dh, auth, player_id");
    const { data, error } = await (singleTenant ? query : query.eq("club_id", clubId));
    if (error) { console.error("[auto-open] subs read", clubId, error.message); return []; }
    return data || [];
  }

  // Aviso de abertura em clube de presença automática: cada um recebe a SUA
  // situação. "Inscrições abertas" para quem já está dentro mandaria a pessoa
  // confirmar de novo — e tocar no botão, ali, é avisar que não vai.
  async function pushDeFixos(
    subs: Array<{ endpoint: string; p256dh: string; auth: string; player_id?: string | null }>,
    fixos: { dentro: string[]; fila: string[] },
    quando: string,
    clubId: string,
  ) {
    const dentro = new Set(fixos.dentro);
    const fila = new Set(fixos.fila);
    const de = (grupo: Set<string> | null) => subs.filter((sub) => {
      const id = String(sub.player_id || "");
      return grupo ? grupo.has(id) : !dentro.has(id) && !fila.has(id);
    });
    const partes = [
      await pushTo(de(dentro), "Você está no jogo ⚽", `Jogo${quando}: você já está confirmado. Não vai? Avise no app.`, clubId),
      await pushTo(de(fila), "Você está na fila ⏳", `O jogo${quando} abriu cheio e você entrou na fila de espera. Abrindo vaga, você entra.`, clubId),
      await pushTo(de(null), "Jogo aberto ⚽", `O jogo${quando} abriu com os fixos já dentro. Quer jogar? Confirme no app.`, clubId),
    ];
    return {
      sent: partes.reduce((n, p) => n + p.sent, 0),
      removed: partes.reduce((n, p) => n + p.removed, 0),
      errors: partes.flatMap((p) => p.errors),
    };
  }

  // Assinaturas de quem pode votar no CHURRASCO: quem esteve no jogo, mais os
  // sócios de carnê (não jogam, não confirmam presença, mas comem o churrasco e
  // avaliam a dupla — espelha isCarneOnly() do domain/authz.js). O aviso ia para
  // o clube inteiro: quem não estava no jogo abria um modal que o servidor
  // recusa. Os dois formatos de confirmação valem, igual ao submit-rating —
  // alvo do push e alvo do voto não podem divergir.
  async function subsOfChurrasco(clubId: string, gameKey: string) {
    if (!gameKey) return [];
    const confsQuery = admin
      .from("presence_confirmations").select("player_id, status, data").eq("game_key", gameKey);
    const { data: confs, error: confErr } = await (singleTenant ? confsQuery : confsQuery.eq("club_id", clubId));
    if (confErr) { console.error("[auto-open] confs read", clubId, confErr.message); return []; }
    const alvos = new Set((confs || [])
      .filter((c) => c.status === "confirmed" || (c?.data as Record<string, unknown> | null)?.confirmed === true)
      .map((c) => String(c.player_id))
      .filter(Boolean));

    const playersQuery = admin.from("players").select("id, data");
    const { data: ps, error: pErr } = await (singleTenant ? playersQuery : playersQuery.eq("club_id", clubId));
    if (pErr) { console.error("[auto-open] players read", clubId, pErr.message); }
    for (const p of (ps || [])) {
      const d = (p?.data || {}) as Record<string, unknown>;
      if (d.role === "carne" || d.plays_football === false) alvos.add(String(p.id));
    }

    const ids = [...alvos];
    if (!ids.length) return [];
    const subsQuery = admin
      .from("push_subscriptions").select("endpoint, p256dh, auth").in("player_id", ids);
    const { data, error } = await (singleTenant ? subsQuery : subsQuery.eq("club_id", clubId));
    if (error) { console.error("[auto-open] subs of game", clubId, error.message); return []; }
    return data || [];
  }

  // PRESENÇA AUTOMÁTICA (perfil do clube: presence.mode = 'opt_out'): o jogo abre
  // com os fixos já confirmados. Grava ANTES de abrir, e as duas gravações são
  // idempotentes — se a abertura perder a corrida do updated_at, o próximo tick
  // refaz o plano, não acha ninguém sem resposta e só abre. `ignoreDuplicates`
  // garante o "nunca sobrescreve": quem já tem linha neste jogo fica como está.
  // Devolve null quando não conseguiu gravar (aí o jogo NÃO abre neste tick).
  async function confirmarFixos(clubId: string, data: Record<string, unknown>, game: Record<string, unknown>) {
    const gameKey = String(game.game_key || game.id || "");
    if (!gameKey) return null;

    const playersQuery = admin.from("players").select("id, is_admin, data");
    const { data: ps, error: pErr } = await (singleTenant ? playersQuery : playersQuery.eq("club_id", clubId));
    if (pErr) { console.error("[auto-open] fixos: players read", clubId, pErr.message); return null; }
    const players = (ps || []).map((row) => ({
      ...((row.data || {}) as Record<string, unknown>), id: String(row.id), is_admin: row.is_admin === true,
    }));

    const confsQuery = admin.from("presence_confirmations").select("player_id, game_key, status, data").eq("game_key", gameKey);
    const { data: confs, error: cErr } = await (singleTenant ? confsQuery : confsQuery.eq("club_id", clubId));
    if (cErr) { console.error("[auto-open] fixos: confs read", clubId, cErr.message); return null; }
    // Mesmo formato que o app enxerga: a fila mora em data.status (a coluna diz 'cancelled').
    const confirmations = (confs || []).map((row) => {
      const d = (row.data || {}) as Record<string, unknown>;
      const naFila = d.status === "waitlist" || d.status === "waitlisted";
      const status = naFila ? "waitlist" : String(row.status || d.status || "");
      return { ...d, player_id: String(row.player_id), game_key: gameKey, status, confirmed: status === "confirmed" };
    });

    const profile = (data.profile || {}) as { game?: { goalkeepers_per_game?: unknown } };
    const teto = Number(profile.game?.goalkeepers_per_game);
    const plano = planejarPresencaAutomatica({
      players,
      game,
      settings: (data.settings || {}) as Record<string, unknown>,
      confirmations,
      tetoGoleiros: Number.isFinite(teto) && teto >= 0 ? teto : 2,
      hoje: nowBrt.slice(0, 10),
    });

    const agora = new Date().toISOString();
    const rows = entradasDaPresencaAutomatica(plano, agora)
      .map((entrada: Record<string, unknown>) => linhaDoBanco(entrada, agora, singleTenant ? null : clubId));
    if (rows.length) {
      const { error: wErr } = await admin.from("presence_confirmations")
        .upsert(rows, { onConflict: "game_key,player_id", ignoreDuplicates: true });
      if (wErr) { console.error("[auto-open] fixos: write", clubId, gameKey, wErr.message); return null; }
    }
    // Para o aviso vale a situação FINAL de cada um, não só quem entrou agora:
    // num tick repetido o plano vem vazio e todo mundo já estava gravado.
    const jaDentro = confirmations.filter((c) => c.confirmed).map((c) => c.player_id);
    const jaNaFila = confirmations.filter((c) => c.status === "waitlist").map((c) => c.player_id);
    return {
      agora,
      dentro: [...jaDentro, ...plano.linha, ...plano.goleiros] as string[],
      fila: [...jaNaFila, ...plano.fila] as string[],
    };
  }

  const failures: Array<{ club: string; error: string }> = [];
  for (const club of (clubList || [])) {
    // Falha de UM clube não pode calar o cron dos outros: sem este catch, um
    // blob em formato inesperado sobe como TypeError, escapa do loop e mata a
    // invocação inteira — nenhum clube abre inscrição. Os erros de query já
    // tratados abaixo continuam usando `continue`; este catch é para o resto.
    try {
      const clubId = String(club.id);

      const { data: metaRow, error: metaErr } = await admin
        .from("app_meta").select("data, updated_at").eq("key", clubId).maybeSingle();
      if (metaErr) { console.error("[auto-open] meta read", clubId, metaErr.message); continue; }
      if (!metaRow) continue;

      const data = (metaRow.data || {}) as Record<string, unknown>;
      const prevUpdatedAt = metaRow.updated_at;
      const settings = (data.settings || {}) as Record<string, unknown>;
      const notif = (settings.notifications || {}) as Record<string, boolean>;
      const enabled = (k: string) => notif[k] !== false; // ausente = ligado
      const games = Array.isArray(data.games) ? (data.games as Array<Record<string, unknown>>) : [];
      out.clubs = (out.clubs as number) + 1;

      // ---------- 1) Abertura automática de inscrições (TODOS os planos) ----------
      // Agendar a abertura é do JOGO, não da gestão do clube: vale no Free também.
      // Enquanto foi Pro só aqui, o formulário aceitava o horário de qualquer clube,
      // a home anunciava "Abre automaticamente" e, no Free, nada abria — sem aviso.
      {
        const toOpen: Array<Record<string, unknown>> = [];
        const fixosPorJogo = new Map<string, { dentro: string[]; fila: string[] }>();
        const comFixos = presencaAutomaticaLigada(data.profile);
        const nextGames: Array<Record<string, unknown>> = [];
        for (const g of games) {
          const at = String(g?.auto_open_at || "").slice(0, 16);
          if (!(at && g?.open !== true && nowBrt >= at)) { nextGames.push(g); continue; }
          let aberto: Record<string, unknown> = { ...g, open: true };
          if (comFixos && !g.auto_confirmed_at) {
            const fixos = await confirmarFixos(clubId, data, g);
            // Não gravou os fixos: deixa fechado e tenta de novo no próximo tick,
            // em vez de abrir um jogo "todo mundo dentro" com ninguém dentro.
            if (!fixos) { nextGames.push(g); out.fixos_failed = (out.fixos_failed as number || 0) + 1; continue; }
            aberto = { ...aberto, presence_mode: "opt_out", auto_confirmed_at: fixos.agora };
            fixosPorJogo.set(String(g.game_key || g.id || ""), fixos);
          }
          toOpen.push(g);
          nextGames.push(aberto);
        }
        if (toOpen.length) {
          const { data: upd, error: upErr } = await admin
            .from("app_meta")
            .update({ data: { ...data, games: nextGames }, updated_at: new Date().toISOString() })
            .eq("key", clubId).eq("updated_at", prevUpdatedAt).select("key");
          if (upErr) { console.error("[auto-open] meta write", clubId, upErr.message); }
          else if (upd && upd.length) {
            out.opened = (out.opened as number) + toOpen.length;
            if (enabled(KIND_OPEN)) {
              const subs = await subsOfClub(clubId);
              for (const g of toOpen) {
                const gameKey = String(g.game_key || g.id || "");
                const quando = g.game_date ? ` de ${formatGameDate(String(g.game_date))}` : "";
                const fixos = fixosPorJogo.get(gameKey);
                const title = fixos ? "Jogo aberto ⚽" : "Inscrições abertas ⚽";
                const body = fixos
                  ? `Quem é fixo já está no jogo${quando}. Não vai? Avise no app.`
                  : `Já dá para confirmar presença no jogo${quando}.`;
                if (await claim(KIND_OPEN, gameKey, title, body, clubId)) {
                  const r = fixos
                    ? await pushDeFixos(subs || [], fixos, quando, clubId)
                    : await pushTo(subs || [], title, body, clubId);
                  out.push_sent = (out.push_sent as number || 0) + r.sent;
                  out.push_failed = (out.push_failed as number || 0) + r.errors.length;
                  if (r.errors.length) out.push_error = r.errors[0];
                  // Corrige a linha de dedup com o que REALMENTE aconteceu.
                  const upd = admin.from("push_log")
                    .update({ status: r.sent > 0 ? "sent" : "failed",
                              error: r.errors.length ? r.errors.join(" | ").slice(0, 500) : null })
                    .eq("kind", KIND_OPEN).eq("game_key", gameKey);
                  await (singleTenant ? upd : upd.eq("club_id", clubId));
                }
              }
            }
          }
        }
      }

      // ---------- 2) Votação do churrasco (23h do dia do jogo) → todos ----------
      if (enabled(KIND_CHURR)) {
        for (const g of games) {
          const openMs = churrascoOpenMs(String(g.game_date || ""));
          if (!openMs) continue;
          const closeMs = openMs + 13 * 3600_000; // 23h → 12h do dia seguinte
          if (nowMs < openMs || nowMs > closeMs) continue;
          const gameKey = String(g.game_key || g.id || "");
          const title = "Vote no churrasco 🥩🔥";
          const body = `Dê a nota da dupla da carne${g.game_date ? ` do jogo de ${formatGameDate(String(g.game_date))}` : ""}.`;
          if (!(await claim(KIND_CHURR, gameKey, title, body, clubId))) continue;
          await pushTo(await subsOfChurrasco(clubId, gameKey), title, body, clubId);
          out.churrasco = (out.churrasco as number) + 1;
        }
      }

      // ---------- 3) Votação de desempenho encerrada → Notas da rodada → todos ----------
      // Mesmas condições em que o app mostra o card (getNotasRodadaAMostra):
      // módulo de votação ligado, modo diferente de 'desligado', janela > 0.
      const profile = (data.profile || {}) as Record<string, unknown>;
      const modules = (profile.modules || {}) as Record<string, unknown>;
      const modoNotas = String(settings.ratings_reveal_mode || "completo");
      const horasVotacao = Number(settings.ratings_perf_window_hours) || 0;
      if (enabled(KIND_NOTAS) && modules.votacao_desempenho !== false && modoNotas !== "desligado" && horasVotacao > 0) {
        const champ = (data.championship || {}) as Record<string, unknown>;
        const active = (champ.active || {}) as Record<string, unknown>;
        const results = Array.isArray(active.results) ? (active.results as Array<Record<string, unknown>>) : [];
        for (const g of games) {
          const fimMs = fimDaVotacaoMs(results, String(g.game_date || ""), horasVotacao);
          if (!Number.isFinite(fimMs)) continue;
          if (nowMs < fimMs || nowMs >= fimMs + NOTAS_RODADA_HORAS * 3600_000) continue;
          const gameKey = String(g.game_key || g.id || "");
          if (!gameKey) continue;
          const title = "Votação encerrada ⭐";
          const body = `Saíram as notas do jogo${g.game_date ? ` de ${formatGameDate(String(g.game_date))}` : ""}. Veja quem foi o craque.`;
          if (!(await claimUmaVez(KIND_NOTAS, gameKey, title, body, clubId))) continue;
          const r = await pushTo(await subsOfClub(clubId), title, body, clubId);
          out.notas = (out.notas as number) + 1;
          const upd = admin.from("push_log")
            .update({ status: r.sent > 0 ? "sent" : "failed",
                      error: r.errors.length ? r.errors.join(" | ").slice(0, 500) : null })
            .eq("kind", KIND_NOTAS).eq("game_key", gameKey);
          await (singleTenant ? upd : upd.eq("club_id", clubId));
        }
      }
    } catch (err) {
      const message = String((err as Error)?.message || err).slice(0, 200);
      console.error("[auto-open] clube falhou", String(club.id), message);
      failures.push({ club: String(club.id), error: message });
    }
  }

  if (failures.length) out.failed = failures;
  return json({ ok: true, ...out });
});
