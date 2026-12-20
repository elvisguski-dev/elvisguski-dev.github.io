// Leitura de listas coladas, CSV/TSV e mapeamento de colunas (nomes comuns em português).
import { ehMac, normMac, num, norm } from './util.js';
const SEP = /[;\t|]/;

/** Lista colada: "modelo;serial;mac", "serial mac" sob "Modelo:", "50x Cabide", "Cabo drop;350;m". */
export function lerLista(texto) {
  const itens = [], ignoradas = []; let modelo = '';
  for (const bruto of String(texto || '').split(/\r?\n/)) {
    const l = bruto.trim(); if (!l) continue;
    const cab = l.match(/^(.+?):\s*$/); if (cab) { modelo = cab[1].trim(); continue; }
    const q = l.match(/^(\d+(?:[.,]\d+)?)\s*[xX]\s+(.+)$/); if (q && !SEP.test(l)) { itens.push({ descricao: q[2].trim(), quantidade: num(q[1]), unidade: 'un', serial: '', mac: '' }); continue; }
    const partes = (SEP.test(l) ? l.split(SEP) : l.split(/[\s,]+/)).map((x) => x.trim()).filter(Boolean);
    let mac = '', serial = '', desc = modelo, quant = null, unid = 'un'; const sobra = [];
    for (const p of partes) { if (ehMac(p) && !mac) mac = normMac(p); else sobra.push(p); }
    if (sobra.length >= 2 && /^\d+([.,]\d+)?$/.test(sobra[1]) && !/^\d{6,}$/.test(sobra[1]) && (sobra.length === 2 || /^[a-zA-Z]{1,4}$/.test(sobra[2]))) { desc = sobra[0]; quant = num(sobra[1]); unid = sobra[2] || 'un'; }
    else if (SEP.test(l) && sobra.length >= 2) { desc = sobra[0]; serial = sobra[1]; }
    else if (modelo && sobra.length >= 1) serial = sobra[0];
    else if (sobra.length >= 2) { desc = sobra[0]; serial = sobra[1]; }
    else if (sobra.length === 1 && mac) desc = modelo || 'Item';
    else if (sobra.length === 1) desc = sobra[0];
    if (!desc) { ignoradas.push(l); continue; }
    itens.push({ descricao: desc, quantidade: quant ?? 1, unidade: unid, serial, mac });
  }
  return { itens, ignoradas };
}

/** CSV/TSV com aspas; detecta separador (; , tab |). Devolve matriz de linhas. */
export function lerCsv(texto) {
  let t = String(texto || '').replace(/^\ufeff/, '');
  const prim = t.split(/\r?\n/).find((l) => l.trim()) || '';
  const sep = [';', '\t', ',', '|'].map((s) => [s, prim.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const linhas = []; let cel = '', lin = [], asp = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (asp) { if (c === '"') { if (t[i + 1] === '"') { cel += '"'; i++; } else asp = false; } else cel += c; }
    else if (c === '"') asp = true;
    else if (c === sep) { lin.push(cel); cel = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; lin.push(cel); cel = ''; if (lin.some((x) => x.trim() !== '')) linhas.push(lin); lin = []; }
    else cel += c;
  }
  lin.push(cel); if (lin.some((x) => x.trim() !== '')) linhas.push(lin);
  return linhas;
}

const SINON = {
  codigo: ['codigo', 'cod', 'sku', 'referencia', 'ref', 'ean', 'codigo de barras', 'cod barras', 'patrimonio', 'tombamento', 'item'],
  descricao: ['descricao', 'produto', 'nome', 'material', 'modelo', 'equipamento', 'descricao do item'],
  quantidade: ['quantidade', 'qtd', 'qtde', 'saldo', 'estoque', 'qtd esperada', 'quant'],
  serial: ['serial', 'numero de serie', 'n serie', 'ns', 'sn', 'serie'],
  mac: ['mac', 'endereco mac', 'mac address'],
  local: ['local', 'deposito', 'unidade', 'setor', 'localizacao', 'filial'],
  unidade: ['un', 'und', 'medida', 'unid'],
  categoria: ['categoria', 'grupo', 'familia', 'tipo'],
};
/** Matriz -> objetos usando a 1ª linha como cabeçalho quando reconhecida; senão assume codigo;descricao;quantidade. */
export function matrizParaItens(m) {
  if (!m.length) return { itens: [], colunas: [] };
  const cab = m[0].map((c) => norm(c));
  const mapa = {}; cab.forEach((c, i) => { for (const [k, ss] of Object.entries(SINON)) if (!(k in mapa) && ss.includes(c)) mapa[k] = i; });
  let corpo = m.slice(1);
  if (Object.keys(mapa).length < 2) { mapa.codigo = 0; mapa.descricao = 1; mapa.quantidade = 2; corpo = m; }
  const itens = corpo.map((r) => {
    const g = (k) => (k in mapa ? String(r[mapa[k]] ?? '').trim() : '');
    const q = num(g('quantidade'));
    return { codigo: g('codigo'), descricao: g('descricao') || g('codigo'), quantidade: Number.isFinite(q) ? q : 1, serial: g('serial'), mac: g('mac') ? normMac(g('mac')) : '', local: g('local'), unidade: g('unidade') || 'un', categoria: g('categoria') };
  }).filter((x) => x.codigo || x.descricao || x.serial || x.mac);
  return { itens, colunas: Object.keys(mapa) };
}
