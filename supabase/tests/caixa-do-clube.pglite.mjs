// Testa a migration 20261225130000_caixa_do_clube.sql no PGlite.
// Como rodar: ver o topo de promove-fila.pglite.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [raiz, pgdir] = process.argv.slice(2);
const { PGlite } = await import(pathToFileURL(path.join(pgdir, 'node_modules/@electric-sql/pglite/dist/index.js')).href);
const u = (n) => `00000000-0000-0000-0000-0000000000${n}`;
const [A, B, VAZIO] = [u('0a'), u('0b'), u('0c')];
const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true),'')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  create table players (id text primary key, club_id uuid, auth_user_id text, data jsonb);
  create table finance_entries (id uuid primary key default gen_random_uuid(), club_id uuid, kind text, category text, amount numeric, date date,
    description text, player_id text, source text, pix_e2e_id text, created_by uuid, created_at timestamptz default now());
  alter table finance_entries enable row level security;
  grant select on finance_entries to authenticated;
  insert into players values ('j','${A}','${u('01')}','{}'), ('pend','${A}','${u('02')}','{"pending":true}'), ('saiu','${A}','${u('03')}','{"left_team":true}'),
    ('del','${A}','${u('04')}','{"deleted":true}'), ('b','${B}','${u('05')}','{}'), ('v','${VAZIO}','${u('06')}','{"pending":false}');
  insert into finance_entries (club_id,kind,category,amount,date,player_id,source,pix_e2e_id) values
    ('${A}','receita','outro',620,'2026-09-15',null,'manual',null), ('${A}','receita','mensalidade',130.50,'2026-12-24','j','pix_ia','E123'),
    ('${A}','despesa','quadra',50,'2026-12-31',null,'manual',null), ('${B}','receita','outro',9999,'2026-12-01',null,'manual',null);
`);
await db.exec(fs.readFileSync(path.join(raiz, 'supabase/migrations/20261225130000_caixa_do_clube.sql'), 'utf8'));
const ler = async (uid, clube, mes = '2026-12', role = 'authenticated') => {
  await db.exec(`reset role; select set_config('t.uid','${uid}',false); set role ${role};`);
  return (await db.query('select caixa_do_clube($1,$2) r', [clube, mes])).rows[0]?.r ?? null;
};
const r = await ler(u('01'), A);
assert.equal(r.saldo, 700.5, 'saldo é de todos os meses, só do clube');
assert.equal(r.total, 3);
assert.deepEqual(r.lancamentos.map((l) => l.date), ['2026-12-31', '2026-12-24']);
assert.ok(!JSON.stringify(r).includes('E123') && !('created_by' in r.lancamentos[0]));
assert.equal((await ler(u('01'), A, '2026-11')).lancamentos.length, 0);
assert.equal(await ler(u('01'), B), null, 'outro clube não');
for (const fora of ['02', '03', '04', '99']) assert.equal(await ler(u(fora), A), null, `usuário ${fora} não lê`);
assert.deepEqual(await ler(u('06'), VAZIO), { saldo: 0, total: 0, lancamentos: [] });
await assert.rejects(ler(u('01'), A, '2026-12', 'anon'), /permission denied/);
await db.exec(`reset role; select set_config('t.uid','${u('01')}',false); set role authenticated;`);
assert.equal((await db.query('select * from finance_entries')).rows.length, 0, 'a tabela segue fechada para jogador');
console.log('OK — caixa_do_clube.');
