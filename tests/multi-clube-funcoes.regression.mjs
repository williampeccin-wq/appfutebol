// Edge Functions com uma pessoa em dois clubes.
//
// Roda o código de verdade de cada função: tira os tipos (node:module), troca os
// imports remotos por um Supabase de mentira em memória e chama o handler.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { cadastroNoClube, temOutroClube } from '../supabase/functions/_shared/clube.js';

const A = 'clube-a';
const B = 'clube-b';
const [ANA, DUDU, BIA] = ['user-ana', 'user-dudu', 'user-bia'];

function banco() {
  const jogador = (id, club_id, auth_user_id, is_admin, phone) => ({
    id, club_id, auth_user_id, is_admin,
    data: { id, name: id, phone, birthDate: '1990-01-01', role: 'player', position: 'meia' },
  });
  return {
    players: [
      jogador('anaA', A, ANA, true, '11900000001'), //  admin só do A
      jogador('duduA', A, DUDU, false, '11900000002'), // jogador no A…
      jogador('duduB', B, DUDU, true, '11900000002'), //  …e admin no B
      jogador('biaA', A, BIA, false, '11900000003'), //  só do A
      jogador('biaB2', B, 'user-outro', true, '11900000009'),
      jogador('soFicha', B, null, false, '11900000001'), // Ana, anotada à mão pelo admin do B
    ],
    clubs: [
      { id: A, name: 'Clube A', plan: 'pro', invite_code: 'AAAAAA' },
      { id: B, name: 'Clube B', plan: 'free', invite_code: 'BBBBBB' },
    ],
    app_meta: [
      { key: A, data: { settings: { mens_amount: 50, mens_beneficiary: 'Fulano A' } } },
      { key: B, data: { settings: { mens_amount: 90, mens_beneficiary: 'Fulano B' } } },
    ],
    game_state: [], push_subscriptions: [], push_log: [], pix_receipts: [], finance_entries: [],
    ratings: [], presence_confirmations: [], register_rate_limit: [],
  };
}

function supabaseFalso(db, contas, opcoes = {}) {
  const registro = { senhas: [], apagados: [] };
  function consulta(tabela) {
    const filtros = [];
    let acao = { tipo: 'select' };
    let modo = 'lista';
    let opts = {};
    const valor = (l, c) => (c.startsWith('data->>') ? l.data?.[c.slice(7)] : l[c]);
    const rodar = () => {
      const linhas = db[tabela];
      assert.ok(linhas, `tabela inesperada: ${tabela}`);
      const alvo = linhas.filter((l) => filtros.every((f) => f(l)));
      if (acao.tipo === 'insert') {
        const novas = [].concat(acao.v).map((n) => ({ id: `novo-${linhas.length}`, ...structuredClone(n) }));
        linhas.push(...novas);
        return { data: modo === 'lista' ? novas : novas[0], error: null };
      }
      if (acao.tipo === 'upsert') {
        if (opcoes.semMigration && acao.conflito === 'endpoint,club_id') return { data: null, error: { code: '42P10', message: 'x' } };
        const chaves = acao.conflito.split(',');
        for (const n of [].concat(acao.v)) {
          const i = linhas.findIndex((l) => chaves.every((c) => l[c] === n[c]));
          if (i >= 0) linhas[i] = { ...linhas[i], ...n }; else linhas.push({ ...n });
        }
        return { data: null, error: null };
      }
      if (acao.tipo === 'update') alvo.forEach((l) => Object.assign(l, structuredClone(acao.v)));
      if (acao.tipo === 'delete') db[tabela] = linhas.filter((l) => !alvo.includes(l));
      if (opts.head) return { count: alvo.length, error: null };
      if (modo === 'talvez' && alvo.length > 1) return { data: null, error: { message: 'mais de uma linha' } };
      return { data: modo === 'lista' ? structuredClone(alvo) : (structuredClone(alvo[0]) ?? null), error: null };
    };
    const q = {
      select(_c, o) { if (o) opts = o; return q; },
      insert(v) { acao = { tipo: 'insert', v }; return q; },
      update(v) { acao = { tipo: 'update', v }; return q; },
      upsert(v, o) { acao = { tipo: 'upsert', v, conflito: o.onConflict }; return q; },
      delete() { acao = { tipo: 'delete' }; return q; },
      eq(c, v) { filtros.push((l) => String(valor(l, c)) === String(v)); return q; },
      is(c, v) { filtros.push((l) => (valor(l, c) ?? null) === v); return q; },
      in(c, v) { filtros.push((l) => v.includes(valor(l, c))); return q; },
      gte() { return q; }, lt() { return q; }, order() { return q; },
      limit() { return q; },
      maybeSingle() { modo = 'talvez'; return q; },
      single() { modo = 'um'; return q; },
      then(ok, erro) { return Promise.resolve().then(rodar).then(ok, erro); },
    };
    return q;
  }
  const createClient = (_url, _chave, o) => {
    const doHeader = String(o?.global?.headers?.Authorization || '').replace('Bearer ', '');
    const achar = (t) => Object.values(contas).find((c) => c.id === t) || null;
    return {
      from: consulta,
      storage: { from: () => ({ remove: async () => ({ error: null }) }) },
      auth: {
        getUser: async (t) => ({ data: { user: achar(t || doHeader) }, error: null }),
        signInWithPassword: async ({ email, password }) => {
          const c = contas[email];
          return c && c.senha === password
            ? { data: { user: c, session: { access_token: c.id, user: c } }, error: null }
            : { data: {}, error: { message: 'invalid' } };
        },
        admin: {
          createUser: async ({ email, password }) => {
            if (contas[email]) return { data: null, error: { message: 'already registered' } };
            contas[email] = { id: `user-${email}`, email, senha: password };
            return { data: { user: contas[email] }, error: null };
          },
          updateUserById: async (id, { password }) => { registro.senhas.push(id); achar(id).senha = password; return { error: null }; },
          deleteUser: async (id) => { registro.apagados.push(id); return { error: null }; },
          listUsers: async () => ({ data: { users: Object.values(contas) }, error: null }),
        },
      },
    };
  };
  return { createClient, registro };
}

function carregar(nome, db, opcoes) {
  const contas = {};
  for (const [id, fone] of [[ANA, '11900000001'], [DUDU, '11900000002'], [BIA, '11900000003']]) {
    contas[`${fone}@harmonia.app`] = { id, email: `${fone}@harmonia.app`, senha: `senha-${id}` };
  }
  const { createClient, registro } = supabaseFalso(db, contas, opcoes);
  const enviados = [];
  const webpush = { setVapidDetails() {}, sendNotification: async (s) => { enviados.push(s.endpoint); } };
  const fonte = readFileSync(new URL(`../supabase/functions/${nome}/index.ts`, import.meta.url), 'utf8')
    .replace(/^import [\s\S]*?;$/gm, '');
  let handler;
  const Deno = { env: { get: (k) => k }, serve: (h) => { handler = h; } };
  new Function('createClient', 'webpush', 'cadastroNoClube', 'temOutroClube', 'Deno', 'console', stripTypeScriptTypes(fonte))(
    createClient, webpush, cadastroNoClube, temOutroClube, Deno, { ...console, warn() {}, error() {}, log() {} },
  );
  const chamar = async (quem, corpo) => {
    const r = await handler(new Request('https://x/', {
      method: 'POST', body: JSON.stringify(corpo),
      headers: { Authorization: quem ? `Bearer ${quem}` : 'Bearer SUPABASE_ANON_KEY' },
    }));
    return { status: r.status, ...(await r.json()) };
  };
  return { chamar, registro, enviados, contas, db };
}
const linha = (db, id) => db.players.find((p) => p.id === id);

test('o clube pedido só escolhe entre os cadastros da própria pessoa', async () => {
  const { createClient } = supabaseFalso(banco(), {});
  const c = createClient();
  assert.equal((await cadastroNoClube(c, DUDU, A, '*')).player.id, 'duduA');
  assert.equal((await cadastroNoClube(c, DUDU, B, '*')).player.id, 'duduB');
  assert.equal((await cadastroNoClube(c, DUDU, '', '*')).motivo, 'club_required');
  assert.equal((await cadastroNoClube(c, BIA, B, '*')).player, null, 'clube alheio não dá cadastro');
  assert.equal((await cadastroNoClube(c, BIA, '', '*')).player.id, 'biaA', 'app antigo com um clube só segue valendo');
});

test('senha: admin redefine a de quem é só do clube dele', async () => {
  const f = carregar('admin-reset-password', banco());
  assert.equal((await f.chamar(ANA, { club_id: A, player_id: 'biaA', new_password: 'nova123' })).ok, true);
  assert.deepEqual(f.registro.senhas, [BIA]);
});

test('senha: quem está em dois clubes, nenhum admin redefine', async () => {
  const f = carregar('admin-reset-password', banco());
  assert.equal((await f.chamar(ANA, { club_id: A, player_id: 'duduA', new_password: 'nova123' })).error, 'multi_club_player');
  assert.deepEqual(f.registro.senhas, []);
});

test('senha: admin do B não vira admin do A, nem com o clube trocado no corpo', async () => {
  const f = carregar('admin-reset-password', banco());
  assert.equal((await f.chamar(DUDU, { club_id: A, player_id: 'biaA', new_password: 'nova123' })).error, 'not_admin');
  assert.equal((await f.chamar(DUDU, { club_id: B, player_id: 'biaA', new_password: 'nova123' })).error, 'player_not_found');
  assert.deepEqual(f.registro.senhas, []);
});

test('criar acesso com o telefone de quem já tem conta em outro clube não toma a conta', async () => {
  const f = carregar('admin-reset-password', banco());
  const r = await f.chamar(DUDU, { club_id: B, mode: 'create_access', player_id: 'soFicha', new_password: 'roubada1' });
  assert.equal(r.error, 'phone_has_account');
  assert.deepEqual(f.registro.senhas, []);
  assert.equal(linha(f.db, 'soFicha').auth_user_id, null);
});

test('entrar em outro clube já logado: mesma conta, pendente, ficha copiada', async () => {
  const f = carregar('register-player', banco());
  const r = await f.chamar(BIA, { mode: 'add_club', clubMode: 'join', inviteCode: 'bbbbbb', name: 'Outro Nome' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.club_id, B);
  const nova = f.db.players.find((p) => p.club_id === B && p.auth_user_id === BIA);
  assert.equal(nova.is_admin, false);
  assert.equal(nova.data.pending, true);
  assert.equal(nova.data.name, 'biaA', 'o nome vem do cadastro, não do corpo');
  assert.equal(nova.data.phone, '11900000003');
  assert.equal((await f.chamar(BIA, { mode: 'add_club', clubMode: 'join', inviteCode: 'BBBBBB' })).error, 'already_member');
});

test('add_club sem sessão é recusado', async () => {
  const f = carregar('register-player', banco());
  assert.equal((await f.chamar(null, { mode: 'add_club', clubMode: 'join', inviteCode: 'BBBBBB' })).status, 401);
});

test('assume a ficha que o admin do outro clube já tinha feito, sem duplicar', async () => {
  const f = carregar('register-player', banco());
  linha(f.db, 'soFicha').data.mens_ok = true;
  const antes = f.db.players.length;
  assert.equal((await f.chamar(ANA, { mode: 'add_club', clubMode: 'join', inviteCode: 'BBBBBB' })).ok, true);
  assert.equal(f.db.players.length, antes);
  const ficha = linha(f.db, 'soFicha');
  assert.equal(ficha.auth_user_id, ANA);
  assert.equal(ficha.is_admin, false);
  assert.equal(ficha.data.pending, true);
  assert.equal(ficha.data.mens_ok, true, 'o que o admin anotou fica');
});

const FORM = { name: 'Bia', phone: '11900000003', birthDate: '1990-01-01', role: 'player', position: 'gol' };
test('cadastro com telefone que já tem conta pede a senha DELA', async () => {
  const f = carregar('register-player', banco());
  const errada = await f.chamar(null, { ...FORM, password: 'chutei1', clubMode: 'join', inviteCode: 'BBBBBB' });
  assert.equal(errada.error, 'account_exists');
  assert.equal(f.db.players.filter((p) => p.club_id === B && p.auth_user_id === BIA).length, 0);
  const certa = await f.chamar(null, { ...FORM, password: `senha-${BIA}`, clubMode: 'join', inviteCode: 'BBBBBB' });
  assert.equal(certa.ok, true, JSON.stringify(certa));
  assert.equal(certa.club_id, B);
  assert.equal(f.db.players.filter((p) => p.auth_user_id === BIA).length, 2);
  assert.deepEqual(f.registro.apagados, []);
});

test('cadastro novo segue como era, e criar clube dá admin só nele', async () => {
  const f = carregar('register-player', banco());
  const r = await f.chamar(null, { ...FORM, phone: '11955555555', password: 'senha123', clubMode: 'create', clubName: 'Novo' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(r.session);
  const eu = f.db.players.at(-1);
  assert.equal(eu.is_admin, true);
  assert.equal(eu.club_id, r.club_id);
});

test('sair de um clube mantém a conta e o outro clube', async () => {
  const f = carregar('delete-account', banco());
  assert.equal((await f.chamar(DUDU, {})).error, 'scope_required', 'app antigo não adivinha');
  const r = await f.chamar(DUDU, { scope: 'club', club_id: B });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.account_deleted, false);
  assert.equal(linha(f.db, 'duduB').auth_user_id, null);
  assert.equal(linha(f.db, 'duduA').auth_user_id, DUDU);
  assert.deepEqual(f.registro.apagados, []);
});

test('excluir tudo limpa os dois clubes e a conta; último admin segura antes de apagar', async () => {
  const f = carregar('delete-account', banco());
  f.db.players = f.db.players.filter((p) => p.id !== 'biaB2'); // Dudu fica o único admin do B
  const preso = await f.chamar(DUDU, { scope: 'account' });
  assert.equal(preso.error, 'last_admin');
  assert.match(preso.message, /Clube B/);
  assert.equal(linha(f.db, 'duduA').auth_user_id, DUDU, 'nada foi apagado pela metade');

  const g = carregar('delete-account', banco());
  assert.equal((await g.chamar(DUDU, { scope: 'account' })).account_deleted, true);
  assert.deepEqual(g.registro.apagados, [DUDU]);
  assert.equal(g.db.players.some((p) => p.auth_user_id === DUDU), false);
});

test('app antigo com um clube só exclui a conta como sempre', async () => {
  const f = carregar('delete-account', banco());
  assert.equal((await f.chamar(BIA, {})).ok, true);
  assert.deepEqual(f.registro.apagados, [BIA]);
});

const APARELHO = { endpoint: 'https://push/1', p256dh: 'k', auth: 's' };
test('um aparelho recebe os avisos dos dois clubes', async () => {
  const f = carregar('register-push', banco());
  assert.equal((await f.chamar(DUDU, APARELHO)).ok, true);
  assert.deepEqual(f.db.push_subscriptions.map((s) => s.player_id).sort(), ['duduA', 'duduB']);
  await f.chamar(BIA, APARELHO);
  assert.deepEqual(f.db.push_subscriptions.map((s) => s.player_id), ['biaA'], 'trocou de dono: os avisos do anterior param');
});

test('register-push funciona antes da migration, com o clube aberto', async () => {
  const f = carregar('register-push', banco(), { semMigration: true });
  assert.equal((await f.chamar(DUDU, { ...APARELHO, club_id: B })).ok, true);
  assert.deepEqual(f.db.push_subscriptions.map((s) => s.player_id), ['duduB']);
});

test('aviso do admin sai só para o clube em que ele é admin', async () => {
  const f = carregar('send-push', banco());
  f.db.push_subscriptions = [
    { endpoint: 'eA', club_id: A, player_id: 'anaA' }, { endpoint: 'eB', club_id: B, player_id: 'duduB' },
  ];
  assert.equal((await f.chamar(DUDU, { club_id: A, title: 'oi' })).status, 403);
  assert.equal((await f.chamar(DUDU, { club_id: B, title: 'oi' })).sent, 1);
  assert.deepEqual(f.enviados, ['eB']);
});

test('lembrete e aniversário: ser admin do B não dispara no A', async () => {
  for (const nome of ['send-overdue-reminders', 'send-birthday-push']) {
    const f = carregar(nome, banco());
    assert.equal((await f.chamar(DUDU, { club_id: A })).status, 401, nome);
    assert.notEqual((await f.chamar(DUDU, { club_id: B })).status, 401, nome);
  }
});

test('voto: apagar os votos de um jogo exige ser admin daquele clube', async () => {
  const f = carregar('submit-rating', banco());
  f.db.ratings = [{ id: 1, club_id: A, game_key: 'g' }, { id: 2, club_id: B, game_key: 'g' }];
  assert.equal((await f.chamar(DUDU, { club_id: A, action: 'delete_game', game_key: 'g' })).status, 403);
  assert.equal((await f.chamar(DUDU, { club_id: B, action: 'delete_game', game_key: 'g' })).ok, true);
  assert.deepEqual(f.db.ratings.map((r) => r.club_id), [A]);
});

test('PIX confere o valor e o recebedor do clube do jogador', async (t) => {
  const lido = { is_receipt: true, beneficiary_name: 'Fulano A', amount: 50, date: '', bank: 'X' };
  const agora = new Date(Date.now() - 3 * 3600_000).toISOString().slice(0, 10);
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    content: [{ type: 'text', text: JSON.stringify({ ...lido, date: agora, e2e_id: 'E03419786202609100158IIMVEFW5KVF' }) }],
  }));
  const f = carregar('read-pix-receipt', banco());
  const img = { imageBase64: 'aaaa', mediaType: 'image/png' };
  assert.equal((await f.chamar(DUDU, { ...img, club_id: B })).error, 'pro_required', 'o plano é o do clube aberto');
  assert.equal((await f.chamar(DUDU, img)).error, 'club_required');
  const r = await f.chamar(DUDU, { ...img, club_id: A });
  assert.equal(r.result, 'marked', JSON.stringify(r));
  assert.equal(linha(f.db, 'duduA').data.mens_ok, true);
  assert.notEqual(linha(f.db, 'duduB').data.mens_ok, true);
  assert.equal(f.db.pix_receipts[0].club_id, A);
  assert.equal(f.db.finance_entries[0].club_id, A);
});
