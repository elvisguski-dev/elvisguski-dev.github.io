// Cálculo de divergências: esperado (saldo do sistema) x contado.
export function analisar(inv, leituras) {
  const m = new Map();
  const get = (k, d) => { if (!m.has(k)) m.set(k, { k, desc: d, esp: undefined, cnt: 0, codigo: '' }); return m.get(k); };
  const chave = (x) => (x.serial ? 's:' + String(x.serial).toLowerCase() : x.mac ? 's:' + x.mac.toLowerCase() : 'c:' + String(x.codigo || x.descricao || '').toLowerCase());
  for (const e of inv.esperado || []) { const r = get(chave(e), e.descricao || e.codigo); r.codigo = e.codigo || r.codigo; r.serial = e.serial || e.mac || ''; r.esp = (r.esp || 0) + (e.serial || e.mac ? 1 : Number(e.quantidade) || 0); }
  for (const l of leituras) { const r = get(chave(l), l.descricao || l.codigo || l.serial || l.mac); r.codigo ||= l.codigo || ''; r.serial ||= l.serial || l.mac || ''; r.cnt += Number(l.qtd) || 0; }
  const linhas = [...m.values()].map((r) => { const esp = r.esp ?? 0; r.dif = r.cnt - esp; r.status = r.esp === undefined ? 'extra' : r.cnt === esp ? 'ok' : r.cnt < esp ? 'falta' : 'sobra'; return r; });
  const cont = { ok: 0, falta: 0, sobra: 0, extra: 0 }; linhas.forEach((r) => cont[r.status]++);
  const totEsp = linhas.reduce((s, r) => s + (r.esp || 0), 0), totCnt = leituras.reduce((s, l) => s + (Number(l.qtd) || 0), 0);
  const acertoEsp = linhas.reduce((s, r) => s + Math.min(r.cnt, r.esp || 0), 0);
  return { linhas, cont, totEsp, totCnt, acuracia: totEsp ? Math.round(100 * acertoEsp / totEsp) : null, avanco: totEsp ? Math.min(100, Math.round(100 * acertoEsp / totEsp)) : null };
}
