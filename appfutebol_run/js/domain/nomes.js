// Como o nome aparece em coluna estreita, e quem vem primeiro na lista.

// Nome + inicial do sobrenome ("João P."). Se dois jogadores da mesma lista
// ficarem iguais, os dois usam o último sobrenome inteiro; se ainda empatar, o
// nome completo. Nunca dois rótulos iguais para pessoas diferentes.
export function nomesCurtos(jogadores) {
  const lista = (Array.isArray(jogadores) ? jogadores : []).filter(Boolean)
    .map((j) => ({ id: String(j.id), partes: String(j.name || '').trim().split(/\s+/).filter(Boolean) }));
  const formas = [
    (p) => (p.length > 1 ? `${p[0]} ${p[p.length - 1][0].toUpperCase()}.` : (p[0] || '')),
    (p) => (p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : (p[0] || '')),
    (p) => p.join(' '),
  ];
  const curtos = new Map();
  let faltam = lista;
  formas.forEach((forma, i) => {
    const vezes = new Map();
    faltam.forEach((j) => vezes.set(forma(j.partes), (vezes.get(forma(j.partes)) || 0) + 1));
    faltam = faltam.filter((j) => {
      const nome = forma(j.partes);
      if (vezes.get(nome) > 1 && i < formas.length - 1) return true;
      curtos.set(j.id, nome);
      return false;
    });
  });
  return curtos;
}

// A própria linha no topo, o resto na ordem em que veio.
export function euPrimeiro(lista, ehMinha) {
  const minhas = lista.filter(ehMinha);
  return minhas.length ? [...minhas, ...lista.filter((item) => !ehMinha(item))] : lista;
}
