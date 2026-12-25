// Aniversariantes da semana corrente, de segunda a domingo, no fuso do aparelho.
//
// A janela antiga ia do último jogo até o próximo: com um mês sem jogo, o Início
// ainda mostrava em 24/12/2026 o aniversário do dia 11.
import { diaLocalIso } from './proximo-jogo.js';

function mesDia(nascimento) {
  const texto = String(nascimento || '').trim();
  const iso = texto.match(/^\d{4}-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}`;
  const br = texto.match(/^(\d{2})\/(\d{2})/);
  return br ? `${br[2]}-${br[1]}` : '';
}

export function aniversariantesDaSemana(players, hoje = new Date()) {
  const segunda = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - ((hoje.getDay() + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, i) =>
    diaLocalIso(new Date(segunda.getFullYear(), segunda.getMonth(), segunda.getDate() + i)));
  const ativos = (Array.isArray(players) ? players : [])
    .filter((p) => p && !p.deleted && p.pending !== true && p.left_team !== true && p.active !== false);
  return dias.flatMap((dia) => ativos
    .filter((p) => mesDia(p.birthDate) === dia.slice(5))
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'pt-BR'))
    .map((player) => ({ player, dia })));
}
