// Testa a migration 20261225120000_admin_por_clube.sql no PGlite.
// Como rodar: ver o topo de promove-fila.pglite.mjs.
//
// O banco de partida copia as policies e os gatilhos que estavam no
// convocados-prod em 24/12/2026. O teste primeiro PROVA que a brecha existe nele
// e depois que a migration a fecha.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [raiz, pgdir] = process.argv.slice(2);
const { PGlite } = await import(pathToFileURL(path.join(pgdir, 'node_modules/@electric-sql/pglite/dist/index.js')).href);
const MIG = fs.readFileSync(path.join(raiz, 'supabase/migrations/20261225120000_admin_por_clube.sql'), 'utf8');
const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const u = (n) => `00000000-0000-0000-0000-0000000000${n}`;
const [ADM_A, JOG_A, ADM_B, DUPLO] = [u('01'), u('02'), u('03'), u('04')];

async function banco() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true),'')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select nullif(current_setting('t.role', true),'') $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    create table players (id text primary key, club_id uuid, auth_user_id text, is_admin boolean, data jsonb, updated_at timestamptz default now());
    create table app_meta (key text primary key, data jsonb);
    create table game_state (key text primary key, data jsonb);
    create table presence_confirmations (game_key text, player_id text, club_id uuid, status text, primary key (game_key, player_id));
    create table finance_entries (id int primary key, club_id uuid, amount numeric);
    create table finance_public (club_id uuid primary key, data jsonb);
    create table push_subscriptions (endpoint text primary key, club_id uuid not null, player_id text);
    create table ratings (id int primary key, kind text, game_key text, voter_id text, target_id text, score int, club_id uuid);

    create function current_club_ids() returns uuid[] language sql stable security definer set search_path = public as
      $$ select coalesce(array_agg(distinct club_id), array[]::uuid[]) from players where auth_user_id = auth.uid()::text $$;
    create function admin_club_ids() returns uuid[] language sql stable security definer set search_path = public as
      $$ select coalesce(array_agg(distinct club_id), array[]::uuid[]) from players where auth_user_id = auth.uid()::text and is_admin $$;
    create function harmonia_is_admin() returns boolean language sql security definer set search_path = public as
      $$ select exists (select 1 from players where auth_user_id = auth.uid()::text and is_admin) $$;
    create function harmonia_has_any_player() returns boolean language sql security definer set search_path = public as
      $$ select exists (select 1 from players) $$;
    create function harmonia_is_own_player_id(t text) returns boolean language sql security definer set search_path = public as
      $$ select exists (select 1 from players where id = t and auth_user_id = auth.uid()::text) $$;

    create function harmonia_guard_player_insert() returns trigger language plpgsql as $$ begin return new; end $$;
    create function harmonia_guard_player_update() returns trigger language plpgsql as $$ begin return new; end $$;
    create function prevent_non_admin_player_privilege_changes() returns trigger language plpgsql as $$ begin return new; end $$;
    create trigger a before insert on players for each row execute function harmonia_guard_player_insert();
    create trigger b before update on players for each row execute function harmonia_guard_player_update();
    create trigger c before update on players for each row execute function prevent_non_admin_player_privilege_changes();

    create view ratings_public as select kind, game_key, target_id, score from ratings where club_id = any (current_club_ids());
  `);
  const abertas = {
    app_meta: ['key = any (current_club_ids()::text[])', 'harmonia_is_admin()'],
    game_state: ['key = any (current_club_ids()::text[])', 'harmonia_is_admin()'],
    finance_public: ['club_id = any (current_club_ids())', 'harmonia_is_admin()'],
    finance_entries: ['club_id = any (current_club_ids())', 'harmonia_is_admin()'],
    players: ['club_id = any (current_club_ids())', 'harmonia_is_admin() or auth_user_id = auth.uid()::text'],
    presence_confirmations: ['club_id = any (current_club_ids())', 'harmonia_is_admin() or harmonia_is_own_player_id(player_id)'],
  };
  for (const [t, [clube, escrita]] of Object.entries(abertas)) {
    await db.exec(`
      alter table ${t} enable row level security;
      create policy tenant on ${t} as restrictive for all to authenticated using (${clube}) with check (${clube});
      create policy gravar on ${t} for all to authenticated using (${escrita}) with check (${escrita});
      ${t === 'finance_entries' ? '' : `create policy ler on ${t} for select to authenticated using (true);`}`);
  }
  const novo = (id, club, uid, admin) => db.query('insert into players values ($1,$2,$3,$4,$5)', [id, club, uid, admin, { id, auth_user_id: uid, is_admin: admin, name: id, mens_ok: false }]);
  await novo('admA', A, ADM_A, true);
  await novo('jogA', A, JOG_A, false);
  await novo('semLogin', A, null, false);
  await novo('admB', B, ADM_B, true);
  await novo('duploA', A, DUPLO, false); // jogador comum no A…
  await novo('duploB', B, DUPLO, true); //  …e admin no B
  await db.exec(`
    insert into app_meta values ('${A}','{"v":0}'),('${B}','{"v":0}');
    insert into game_state values ('${A}','{"v":0}'),('${B}','{"v":0}');
    insert into finance_entries values (1,'${A}',10),(2,'${B}',20);
    insert into finance_public values ('${A}','{}'),('${B}','{}');
    insert into presence_confirmations values ('g','jogA','${A}','confirmed'),('g','duploB','${B}','confirmed');
    insert into push_subscriptions values ('https://push/1','${B}','duploB');
    insert into ratings values (1,'desempenho','g','x','y',5,'${A}'),(2,'desempenho','g','x','y',1,'${B}');`);
  return db;
}

const como = (db) => async (uid, sql) => {
  await db.exec(`set t.uid = '${uid}'; set t.role = 'authenticated'; set role authenticated;`);
  try { return (await db.query(sql)).rows; } finally { await db.exec(`reset role; set t.uid = ''; set t.role = '';`); }
};
// "Não gravou": ou o banco recusa, ou a RLS não acha linha nenhuma.
const barrado = async (promessa, msg) => {
  let linhas = 0;
  try { linhas = (await promessa).length; } catch (e) { assert.match(e.message, /row-level security|not_allowed|immutable|Only admins|admin_only/, `${msg}: ${e.message}`); }
  assert.equal(linhas, 0, msg);
};

// ---------- a brecha existia ----------
{
  const db = await banco();
  const q = como(db);
  assert.equal((await q(DUPLO, `update app_meta set data='{"v":9}' where key='${A}' returning 1`)).length, 1, 'antes: admin do B grava no A');
  assert.equal((await q(DUPLO, 'select * from finance_entries')).length, 2, 'antes: e lê o caixa do A');
  assert.equal((await q(DUPLO, `update players set club_id='${A}' where id='duploB' returning 1`)).length, 1, 'antes: e muda a própria linha de clube');
}

// ---------- e fecha ----------
const db = await banco();
for (let vez = 0; vez < 2; vez += 1) await db.exec(MIG); // idempotente
const q = como(db);

for (const t of ['app_meta', 'game_state']) {
  await barrado(q(DUPLO, `update ${t} set data='{"v":9}' where key='${A}' returning 1`), `${t} do A`);
  await barrado(q(DUPLO, `delete from ${t} where key='${A}' returning 1`), `${t} do A, apagar`);
  await barrado(q(DUPLO, `insert into ${t} values ('${A}','{"v":9}') on conflict (key) do update set data=excluded.data returning 1`), `${t} do A, upsert`);
  assert.equal((await q(DUPLO, `insert into ${t} values ('${B}','{"v":1}') on conflict (key) do update set data=excluded.data returning 1`)).length, 1, `${t} do B segue gravando`);
  assert.equal((await q(DUPLO, `select * from ${t}`)).length, 2, `${t}: lê os dois clubes`);
  assert.equal((await q(JOG_A, `select * from ${t}`)).length, 1, `${t}: quem é só do A lê só o A`);
}
await barrado(q(DUPLO, `update players set data='{"mens_ok":true}' where id='jogA' returning 1`), 'cadastro alheio no A');
await barrado(q(DUPLO, `update players set data='{"mens_ok":true}' where id='duploA' returning 1`), 'a própria mensalidade no A');
await barrado(q(DUPLO, `delete from players where id='jogA' returning 1`), 'apagar jogador do A');
await barrado(q(DUPLO, `insert into players values ('intruso','${A}',null,false,'{}') returning 1`), 'incluir jogador no A');
await barrado(q(DUPLO, `insert into players values ('eu2','${A}','${DUPLO}',true,'{}') returning 1`), 'incluir a si mesmo como admin no A');
await barrado(q(DUPLO, `update players set club_id='${A}' where id='duploB' returning 1`), 'levar a linha de admin do B para o A');
await q(DUPLO, `update players set is_admin=true, data='{"name":"eu","mens_ok":false}' where id='duploA'`).catch(() => {});
assert.equal((await db.query(`select is_admin from players where id='duploA'`)).rows[0].is_admin, false, 'não se promove no A');

assert.equal((await q(DUPLO, `update players set data='{"name":"apelido","mens_ok":false}' where id='duploA' returning 1`)).length, 1, 'mas edita o próprio nome no A');
assert.equal((await q(DUPLO, `update players set data='{"name":"adm","mens_ok":true}' where id='admB' returning 1`)).length, 1, 'e no B administra');
assert.equal((await q(ADM_A, `update players set data='{"mens_ok":true}' where id='jogA' returning 1`)).length, 1, 'o admin do A administra o A');
assert.equal((await q(ADM_A, `insert into players values ('novo','${A}',null,false,'{}') returning 1`)).length, 1);
assert.equal((await q(ADM_A, `update players set is_admin=true where id='jogA' returning 1`)).length, 1, 'e promove');

await barrado(q(DUPLO, `update presence_confirmations set status='cancelled' where player_id='jogA' returning 1`), 'presença alheia no A');
await barrado(q(DUPLO, `delete from presence_confirmations where player_id='jogA' returning 1`), 'apagar presença alheia no A');
await barrado(q(DUPLO, `insert into presence_confirmations values ('h','duploB','${A}','confirmed') returning 1`), 'entrar no jogo do A com o cadastro do B');
assert.equal((await q(DUPLO, `insert into presence_confirmations values ('g','duploA','${A}','confirmed') returning 1`)).length, 1, 'confirma a própria presença no A');

assert.deepEqual((await q(DUPLO, 'select id from finance_entries')).map((r) => r.id), [2], 'o caixa do A não aparece');
await barrado(q(DUPLO, `insert into finance_entries values (3,'${A}',1) returning 1`), 'lançar no caixa do A');
await barrado(q(DUPLO, `update finance_public set data='{"x":1}' where club_id='${A}' returning 1`), 'resumo do caixa do A');
assert.equal((await q(DUPLO, 'select * from finance_public')).length, 2, 'o resumo público segue legível');

await db.exec(`insert into push_subscriptions values ('https://push/1','${A}','duploA')`);
assert.equal((await db.query('select * from push_subscriptions')).rows.length, 2, 'um aparelho, dois clubes');

assert.deepEqual((await q(DUPLO, `select score from ratings_public where club_id='${A}'`)).map((r) => r.score), [5], 'notas de um clube só');
await barrado(q(JOG_A, `update ratings_public set score=1 returning 1`).catch((e) => { assert.match(e.message, /permission denied/); return []; }), 'a view segue só leitura');

await assert.rejects(db.exec(`set t.role='service_role'; insert into players values ('dobro','${A}','${JOG_A}',false,'{}')`), /uq_players_club_auth_user/, 'um cadastro por clube');
console.log('OK — ser admin vale só no próprio clube.');
