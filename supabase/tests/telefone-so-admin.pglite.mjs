// Testa a migration 20261224120000_telefone_so_para_admin.sql no PGlite.
// Como rodar: ver o topo de promove-fila.pglite.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [raiz, pgdir] = process.argv.slice(2);
const { PGlite } = await import(pathToFileURL(path.join(pgdir, 'node_modules/@electric-sql/pglite/dist/index.js')).href);
const mig = (nome) => fs.readFileSync(path.join(raiz, 'supabase/migrations', nome), 'utf8');
const db = new PGlite();
const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const u = (n) => `00000000-0000-0000-0000-0000000000${n}`;

await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true),'')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  create table players (id text primary key, club_id uuid, auth_user_id text, is_admin boolean, data jsonb, updated_at timestamptz default now());
  alter table players enable row level security;
  create policy ler on players for select to authenticated using (true);
  create policy gravar on players for update to authenticated using (auth_user_id = auth.uid()::text) with check (auth_user_id = auth.uid()::text);
  create policy incluir on players for insert to authenticated with check (auth_user_id = auth.uid()::text);
  create function current_club_ids() returns uuid[] language sql stable security definer set search_path = public as
    $$ select coalesce(array_agg(distinct club_id), array[]::uuid[]) from players where auth_user_id = auth.uid()::text $$;
  create policy tenant on players as restrictive for all to authenticated using (club_id = any (current_club_ids()));
`);
const novo = (id, club, uid, admin) => db.query('insert into players values ($1,$2,$3,$4,$5)',
  [id, club, uid, admin, { name: id, phone: `48-${id}`, login_phone: `48-${id}`, email: `48-${id}@harmonia.app` }]);
await novo('admA', A, u('01'), true);
await novo('jogA', A, u('02'), false);
await novo('semLogin', A, null, false);
await novo('admB', B, u('03'), true);
// Admin no clube B e jogador comum no A: no A não pode ver telefone de ninguém.
await novo('duploA', A, u('04'), false);
await novo('duploB', B, u('04'), true);

for (let vez = 0; vez < 2; vez += 1) await db.exec(mig('20261224120000_telefone_so_para_admin.sql')); // idempotente

const como = async (uid, sql) => {
  await db.exec(`set t.uid = '${uid}'; set role authenticated;`);
  try { return (await db.query(sql)).rows; } finally { await db.exec('reset role'); }
};
const comFone = (rows) => rows.filter((r) => /48-/.test(JSON.stringify(r.data))).map((r) => r.id).sort();

let r = await como(u('02'), 'select * from players_visiveis');
assert.equal(r.length, 4, 'o jogador vê o clube inteiro');
assert.deepEqual(comFone(r), ['jogA'], 'e só o próprio telefone');
assert.equal(r.find((x) => x.id === 'admA').data.contato_oculto, true);
assert.deepEqual((await como(u('02'), 'select id from players')).map((x) => x.id), ['jogA'], 'a tabela só devolve a própria linha');

r = await como(u('01'), 'select * from players_visiveis');
assert.equal(comFone(r).length, 4, 'o admin vê todos do clube');
assert.equal((await como(u('01'), 'select id from players')).length, 4);

r = await como(u('04'), 'select * from players_visiveis');
assert.deepEqual(comFone(r), ['admB', 'duploA', 'duploB'], 'admin de B não vira admin de A');

// O upsert do app (insert ... on conflict ... returning) segue valendo na própria linha.
r = await como(u('02'), `insert into players (id, club_id, auth_user_id, is_admin, data) values ('jogA','${A}','${u('02')}',false,'{"name":"novo"}')
  on conflict (id) do update set data = excluded.data returning id`);
assert.equal(r.length, 1);

await assert.rejects(como(u('02'), `update players_visiveis set is_admin = true where id = 'jogA'`), /permission denied/, 'a view é só leitura');
await db.exec('set role anon');
await assert.rejects(db.query('select * from players_visiveis'), /permission denied/);
await db.exec('reset role');
console.log('OK — telefone só para o admin do próprio clube.');
