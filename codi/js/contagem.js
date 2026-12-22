// Tela de contagem: leitura por câmera/leitor/teclado, divergências e transferência.
import { esc, $, $$, uuid, beep, toast, ehMac, normMac, fmtN, dataHora, hora, baixar, csvTexto, debounce } from './util.js';
import * as db from './db.js';
import { analisar } from './analise.js';
import { progresso, rosca } from './charts.js';
import { modal, confirmar, campo, dados } from './ui.js';
import { lerLista } from './parse.js';

export const STATUS = { ok: ['Conferido', 'ok'], falta: ['Falta', 'bad'], sobra: ['Sobra', 'warn'], extra: ['Fora da lista', 'warn'] };
let camera = null;

async function acharCatalogo(cod) { const c = await db.obter('catalogo', cod); if (c) return c; return (await db.todos('catalogo')).find((x) => x.ean === cod || x.codigo.toLowerCase() === cod.toLowerCase()); }

export async function registrar(inv, texto, qtd = 1, local = '', extra = {}) {
  const t = String(texto || '').trim(); if (!t) return null;
  const ls = await db.leiturasDe(inv.id);
  let l = { id: uuid(), inv: inv.id, ts: Date.now(), qtd: 1, local: local || inv.local || '', serial: '', mac: '', codigo: '', descricao: '' };
  if (ehMac(t)) { l.mac = normMac(t); l.descricao = 'Equipamento (MAC)'; if (ls.some((x) => x.mac === l.mac)) return { dup: true, l }; }
  else {
    const c = await acharCatalogo(t);
    if (c) { l.codigo = c.codigo; l.descricao = c.descricao; l.qtd = qtd > 0 ? qtd : 1; if (c.serial) { l.serial = ''; } }
    else { const esp = (inv.esperado || []).find((e) => (e.codigo || '').toLowerCase() === t.toLowerCase() && !e.serial && !e.mac); if (esp) { l.codigo = esp.codigo; l.descricao = esp.descricao; l.qtd = qtd > 0 ? qtd : 1; } else if (POR_CODIGO.has(inv.tipo)) { l.codigo = t; l.descricao = 'Item ' + t + ' (sem cadastro)'; l.qtd = qtd > 0 ? qtd : 1; } else { l.serial = t; l.descricao = 'Equipamento (serial)'; const e2 = (inv.esperado || []).find((e) => (e.serial || '').toLowerCase() === t.toLowerCase()); if (e2) { l.descricao = e2.descricao || l.descricao; l.codigo = e2.codigo || ''; } if (ls.some((x) => x.serial.toLowerCase() === t.toLowerCase())) return { dup: true, l }; } }
  }
  const mac = (inv.esperado || []).find((e) => l.mac && e.mac === l.mac); if (mac) { l.descricao = mac.descricao || l.descricao; l.codigo = mac.codigo || ''; }
  for (const k of ['lote', 'validade', 'estado', 'obs', 'contador']) if (extra[k]) l[k] = String(extra[k]).trim();
  await db.gravar('leituras', l); return { l };
}

export async function telaInventario(el, id, ir) {
  const inv = await db.obter('inventarios', id); if (!inv) { el.innerHTML = '<p>Inventário não encontrado.</p>'; return; }
  let aba = sessionStorage.getItem('aba-' + id) || 'contar';
  const aberto = inv.status === 'aberto';
  async function desenhar() {
    const ls = (await db.leiturasDe(id)).sort((a, b) => b.ts - a.ts);
    const a = analisar(inv, ls);
    el.innerHTML = `<div class="topo"><div><a href="#/inventarios" class="voltar">← Inventários</a><h1>${esc(inv.nome)}</h1><p class="mu">${esc(TIPOS[inv.tipo])} · ${esc(inv.local || 'sem local')} · ${esc(inv.resp || 'sem responsável')} · <span class="tag ${aberto ? 'ok' : 'mu'}">${aberto ? 'aberto' : 'fechado'}</span></p></div>
      <div class="acoes">${aberto ? '<button class="btn sec" id="fechar">Fechar inventário</button>' : '<button class="btn sec" id="reabrir">Reabrir</button>'}<button class="btn sec" id="editar">Editar</button></div></div>
      <div class="kpis"><div class="kpi"><b>${fmtN(a.totCnt)}</b><span>contados</span></div><div class="kpi"><b>${a.totEsp ? fmtN(a.totEsp) : '–'}</b><span>esperados</span></div><div class="kpi"><b>${a.cont.falta}</b><span>com falta</span></div><div class="kpi"><b>${a.cont.sobra + a.cont.extra}</b><span>sobras / fora da lista</span></div><div class="kpi"><b>${a.acuracia == null ? '–' : a.acuracia + '%'}</b><span>acerto</span></div></div>
      ${a.avanco == null ? '' : `<div class="cartao">Avanço da conferência ${progresso(a.avanco)}</div>`}
      <nav class="abas">${[['contar', 'Contagem'], ['dif', 'Divergências'], ['lista', 'Leituras'], ['nota', inv.tipo === 'transferencia' ? 'Nota de transferência' : 'Relatório']].map(([k, t]) => `<button data-aba="${k}" class="${aba === k ? 'on' : ''}">${t}</button>`).join('')}</nav><div id="aba"></div>`;
    $$('[data-aba]', el).forEach((b) => (b.onclick = () => { aba = b.dataset.aba; sessionStorage.setItem('aba-' + id, aba); desenhar(); }));
    $('#fechar', el)?.addEventListener('click', async () => { if (await confirmar('Fechar inventário', 'Depois de fechado não recebe novas leituras (dá para reabrir).')) { inv.status = 'fechado'; inv.fechadoEm = Date.now(); await db.gravar('inventarios', inv); toast('Inventário fechado.'); location.reload(); } });
    $('#reabrir', el)?.addEventListener('click', async () => { inv.status = 'aberto'; await db.gravar('inventarios', inv); location.reload(); });
    $('#editar', el).onclick = () => editar(inv, () => location.reload());
    const box = $('#aba', el);
    if (aba === 'contar') contar(box, inv, ls, a, desenhar);
    else if (aba === 'dif') divergencias(box, inv, a);
    else if (aba === 'lista') listaLeituras(box, inv, ls, desenhar);
    else nota(box, inv, ls, a);
  }
  await desenhar();
}

export const TIPOS = {
  inventario: 'Inventário geral', estoque: 'Estoque / almoxarifado', loja: 'Loja / varejo (gôndola e depósito)', ciclico: 'Contagem cíclica / rotativa',
  patrimonio: 'Patrimônio / ativo fixo', equipamentos: 'Equipamentos de TI / telecom', ferramentas: 'Ferramentas e EPI', acervo: 'Acervo (biblioteca, arquivo, documentos)',
  carga_tecnico: 'Carga do técnico', transferencia: 'Transferência entre unidades',
};
// Tipos em que um código desconhecido é um item por quantidade (não um serial).
const POR_CODIGO = new Set(['estoque', 'loja', 'ciclico', 'acervo']);
export const ESTADOS = ['', 'Bom', 'Regular', 'Ruim', 'Danificado', 'Obsoleto', 'Em manutenção'];
// Dicas por tipo: o que contar e quais detalhes valem a pena.
export const DICAS = {
  inventario: 'Contagem livre: leia códigos, seriais ou MACs. Serve para qualquer coisa.',
  estoque: 'Leia o código do item e informe a quantidade. Use Lote e Validade para controlar vencimentos.',
  loja: 'Conte gôndola e depósito como locais diferentes (campo Local). Compare com o saldo do sistema.',
  ciclico: 'Conte só uma parte do estoque por vez (um corredor ou uma categoria) e repita ao longo do mês.',
  patrimonio: 'Leia a plaqueta (patrimônio) de cada bem e marque o Estado de conservação.',
  equipamentos: 'Leia serial ou MAC; seriais repetidos são barrados.',
  ferramentas: 'Registre quem está com a ferramenta/EPI (campo Responsável pela leitura) e o Estado; para EPI use Validade (CA).',
  acervo: 'Leia o código de cada livro/pasta/documento; use Observação para anotar localização ou conservação.',
  carga_tecnico: 'Confira o que o técnico está levando: leia seriais/MACs e quantidades.',
  transferencia: 'Confira o que sai/chega entre unidades e imprima a nota de transferência.',
};

export function editar(inv, ok) {
  modal('Editar inventário', `<form>${campo('Nome', 'nome', inv.nome)}${campo('Local / unidade', 'local', inv.local || '')}${campo('Responsável', 'resp', inv.resp || '')}${inv.tipo === 'transferencia' ? campo('Origem', 'origem', inv.origem || '') + campo('Destino', 'destino', inv.destino || '') : ''}</form>`, [{ t: 'Cancelar', s: 1 }, { t: 'Salvar', f: async (d) => { Object.assign(inv, dados(d)); await db.gravar('inventarios', inv); ok(); } }]);
}

function contar(box, inv, ls, a, redesenhar) {
  const aberto = inv.status === 'aberto';
  box.innerHTML = `${aberto ? `<div class="cartao leitor"><form id="lf"><div class="linha"><input id="cod" placeholder="Leia ou digite serial, MAC ou código e tecle Enter" autocomplete="off" autocapitalize="off" spellcheck="false"><input id="qt" type="number" min="0.001" step="any" value="1" title="Quantidade (para itens por código)"><button class="btn">Registrar</button></div></form>
      <details class="det"><summary>Detalhes da leitura (lote, validade, estado…)</summary><div class="linha gap"><input id="d-lote" placeholder="Lote"><input id="d-val" type="date" title="Validade"><select id="d-est">${ESTADOS.map((e) => `<option value="${e}">${e || 'Estado…'}</option>`).join('')}</select><input id="d-cont" placeholder="Contador / quem leu" value="${esc(sessionStorage.getItem('codi-cont') || inv.resp || '')}"><input id="d-obs" placeholder="Observação"></div></details>
      <p class="mu">${esc(DICAS[inv.tipo] || '')}</p>
      <div class="linha gap"><button class="btn sec" id="cam">📷 Câmera</button><button class="btn sec" id="col">Colar lista</button><span class="mu">Leitores Bluetooth/USB funcionam direto: o código chega como teclado.</span></div><div id="camera" hidden><video id="vid" playsinline muted></video><p class="mu" id="camst"></p></div><div id="msg" class="msg" aria-live="polite"></div></div>` : '<p class="mu">Inventário fechado.</p>'}
    <h3>Últimas leituras</h3>${tabelaLeituras(ls.slice(0, 12))}`;
  if (!aberto) return;
  const cod = $('#cod', box), msg = $('#msg', box); cod.focus();
  const mostrar = (t, tipo) => { msg.className = 'msg ' + tipo; msg.textContent = t; };
  async function processar(v) {
    const q = parseFloat(String($('#qt', box).value).replace(',', '.')) || 1;
    const ex = { lote: $('#d-lote', box)?.value, validade: $('#d-val', box)?.value, estado: $('#d-est', box)?.value, obs: $('#d-obs', box)?.value, contador: $('#d-cont', box)?.value };
    try { sessionStorage.setItem('codi-cont', ex.contador || ''); } catch {}
    const r = await registrar(inv, v, q, '', ex); if (!r) return;
    ['#d-lote', '#d-val', '#d-est', '#d-obs'].forEach((k) => { const e = $(k, box); if (e) e.value = ''; });
    if (r.dup) { beep(false); mostrar(`Já lido neste inventário: ${r.l.mac || r.l.serial}`, 'bad'); return; }
    beep(true); mostrar(`✓ ${r.l.descricao}${r.l.serial ? ' · ' + r.l.serial : ''}${r.l.mac ? ' · ' + r.l.mac : ''}${r.l.codigo && !r.l.serial ? ' × ' + fmtN(r.l.qtd) : ''}`, 'ok');
    $('#qt', box).value = 1; await redesenhar(); const c2 = $('#cod'); c2 && c2.focus(); const m2 = $('#msg'); if (m2) { m2.className = 'msg ok'; m2.textContent = `✓ ${r.l.descricao} ${r.l.serial || r.l.mac || ''}`; }
  }
  $('#lf', box).onsubmit = async (e) => { e.preventDefault(); const v = cod.value; cod.value = ''; await processar(v); };
  $('#col', box).onclick = () => modal('Colar lista de equipamentos', `<p class="mu">Uma linha por item. Aceita <code>modelo;serial;mac</code>, blocos “ONU X:” seguidos de seriais, e <code>50x Cabide</code>.</p><textarea id="lt" rows="10" style="width:100%"></textarea>`, [{ t: 'Cancelar', s: 1 }, { t: 'Adicionar', f: async (d) => {
    const { itens, ignoradas } = lerLista($('#lt', d).value); let n = 0, dup = 0;
    for (const it of itens) { const t = it.mac || it.serial; if (t) { const r = await registrar(inv, t); if (r?.dup) dup++; else if (r) { if (it.descricao && it.descricao !== 'Item') { r.l.descricao = it.descricao; await db.gravar('leituras', r.l); } n++; } } else { const l = { id: uuid(), inv: inv.id, ts: Date.now(), qtd: it.quantidade, local: inv.local || '', serial: '', mac: '', codigo: '', descricao: it.descricao }; await db.gravar('leituras', l); n++; } }
    toast(`${n} adicionados${dup ? `, ${dup} repetidos ignorados` : ''}${ignoradas.length ? `, ${ignoradas.length} linhas ignoradas` : ''}.`, dup || ignoradas.length ? 'aviso' : 'ok'); redesenhar(); } }]);
  $('#cam', box).onclick = () => alternarCamera(box, processar);
  ligarExclusao(box, redesenhar);
}

async function alternarCamera(box, processar) {
  const area = $('#camera', box), v = $('#vid', box), st = $('#camst', box);
  if (camera) { camera.parar(); camera = null; area.hidden = true; return; }
  if (!('BarcodeDetector' in window)) { toast('A câmera lê códigos no Chrome/Edge do Android e do computador. Neste navegador use um leitor ou digite.', 'aviso'); return; }
  try {
    const fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); v.srcObject = fluxo; await v.play(); area.hidden = false;
    const det = new BarcodeDetector(); let ativo = true, ultimo = '', quando = 0;
    camera = { parar() { ativo = false; fluxo.getTracks().forEach((t) => t.stop()); } };
    (async function laco() { while (ativo) { try { const r = await det.detect(v); for (const b of r) { const t = b.rawValue; if (t && (t !== ultimo || Date.now() - quando > 2500)) { ultimo = t; quando = Date.now(); st.textContent = 'Lido: ' + t; await processar(t); } } } catch { /* quadro sem código */ } await new Promise((r) => setTimeout(r, 180)); } })();
  } catch (e) { toast('Não foi possível abrir a câmera: ' + e.message, 'erro'); }
}
export const pararCamera = () => { camera?.parar(); camera = null; };

export function detalhes(l) { return [l.lote && 'Lote ' + l.lote, l.validade && 'Val. ' + l.validade.split('-').reverse().join('/'), l.estado, l.contador && 'por ' + l.contador, l.obs].filter(Boolean).join(' · '); }
function tabelaLeituras(ls, acoes = true) {
  if (!ls.length) return '<p class="mu">Nenhuma leitura ainda.</p>';
  return `<div class="tabela"><table><thead><tr><th>Hora</th><th>Item</th><th>Serial / MAC</th><th>Qtd</th><th>Local</th><th>Detalhes</th>${acoes ? '<th></th>' : ''}</tr></thead><tbody>${ls.map((l) => `<tr><td>${esc(hora(l.ts))}</td><td>${esc(l.descricao)}${l.codigo ? ` <small class="mu">${esc(l.codigo)}</small>` : ''}</td><td class="mono">${esc(l.serial || l.mac || '')}</td><td>${fmtN(l.qtd)}</td><td>${esc(l.local)}</td><td class="mu">${esc(detalhes(l))}</td>${acoes ? `<td><button class="ic" data-del="${l.id}" title="Excluir leitura">🗑</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}
function ligarExclusao(box, redesenhar) { $$('[data-del]', box).forEach((b) => (b.onclick = async () => { await db.apagar('leituras', b.dataset.del); toast('Leitura excluída.'); redesenhar(); })); }

function listaLeituras(box, inv, ls, redesenhar) {
  box.innerHTML = `<div class="linha"><input id="fb" placeholder="Filtrar por item, serial, MAC…" style="flex:1"></div><div id="tl">${tabelaLeituras(ls)}</div>`;
  const f = () => { const q = $('#fb', box).value.toLowerCase(); $('#tl', box).innerHTML = tabelaLeituras(ls.filter((l) => `${l.descricao} ${l.codigo} ${l.serial} ${l.mac}`.toLowerCase().includes(q))); ligarExclusao(box, redesenhar); };
  $('#fb', box).oninput = debounce(f, 120); ligarExclusao(box, redesenhar);
}

function divergencias(box, inv, a) {
  if (!(inv.esperado || []).length) { box.innerHTML = '<div class="cartao"><b>Sem lista esperada.</b><p class="mu">Importe o saldo do sistema (CSV, XLSX exportado do SIGEN/Origami ou lista colada) em <b>Editar → Importar esperado</b>, na tela Inventários, para ver faltas e sobras.</p></div>' + `<h3>Contagem por item</h3>${tabelaDif(a.linhas)}`; return; }
  const filtros = ['todos', 'falta', 'sobra', 'extra', 'ok'];
  box.innerHTML = `<div class="cartao">${rosca([{ r: 'Conferido', v: a.cont.ok, c: 'var(--ok)' }, { r: 'Falta', v: a.cont.falta, c: 'var(--bad)' }, { r: 'Sobra', v: a.cont.sobra, c: 'var(--warn)' }, { r: 'Fora da lista', v: a.cont.extra, c: 'var(--c3)' }], { centro: a.acuracia + '%' })}</div><nav class="abas pq">${filtros.map((f) => `<button data-f="${f}" class="${f === 'todos' ? 'on' : ''}">${f === 'todos' ? 'Todos' : STATUS[f][0]}</button>`).join('')}</nav><div id="td">${tabelaDif(a.linhas)}</div>`;
  $$('[data-f]', box).forEach((b) => (b.onclick = () => { $$('[data-f]', box).forEach((x) => x.classList.toggle('on', x === b)); $('#td', box).innerHTML = tabelaDif(b.dataset.f === 'todos' ? a.linhas : a.linhas.filter((r) => r.status === b.dataset.f)); }));
}
export function tabelaDif(linhas) {
  if (!linhas.length) return '<p class="mu">Nada para mostrar.</p>';
  return `<div class="tabela"><table><thead><tr><th>Item</th><th>Código / serial</th><th>Esperado</th><th>Contado</th><th>Diferença</th><th>Situação</th></tr></thead><tbody>${linhas.sort((x, y) => Math.abs(y.dif) - Math.abs(x.dif)).map((r) => `<tr><td>${esc(r.desc)}</td><td class="mono">${esc(r.serial || r.codigo)}</td><td>${r.esp === undefined ? '–' : fmtN(r.esp)}</td><td>${fmtN(r.cnt)}</td><td class="${r.dif < 0 ? 'neg' : r.dif > 0 ? 'pos' : ''}">${r.dif > 0 ? '+' : ''}${fmtN(r.dif)}</td><td><span class="tag ${STATUS[r.status][1]}">${STATUS[r.status][0]}</span></td></tr>`).join('')}</tbody></table></div>`;
}

export function textoRelatorio(inv, ls, a) {
  const por = new Map(); ls.forEach((l) => { const k = l.descricao; const r = por.get(k) || { q: 0, s: [] }; r.q += l.qtd; if (l.serial || l.mac) r.s.push(l.serial || l.mac); por.set(k, r); });
  let t = `${TIPOS[inv.tipo]}: ${inv.nome}\nLocal: ${inv.local || '-'}${inv.tipo === 'transferencia' ? `\nOrigem: ${inv.origem || '-'}  Destino: ${inv.destino || '-'}` : ''}\nResponsável: ${inv.resp || '-'}\nData: ${dataHora(Date.now())}\nTotal contado: ${fmtN(a.totCnt)}\n${(() => { const h = new Date().toISOString().slice(0, 10); const v = ls.filter((l) => l.validade && l.validade < h).length, d = ls.filter((l) => /ruim|danific|obsoleto/i.test(l.estado || '')).length; return (v ? `Leituras com validade vencida: ${v}\n` : '') + (d ? `Leituras em estado ruim/danificado: ${d}\n` : ''); })()}\n`;
  for (const [k, r] of por) t += `${k}: ${fmtN(r.q)}\n${r.s.map((x) => '  ' + x).join('\n')}${r.s.length ? '\n' : ''}`;
  return t;
}

function nota(box, inv, ls, a) {
  const txt = textoRelatorio(inv, ls, a);
  box.innerHTML = `<div class="cartao"><div class="linha gap"><button class="btn" id="imp">🖨 Imprimir ${inv.tipo === 'transferencia' ? 'nota de transferência' : 'relatório'}</button><button class="btn sec" id="cp">Copiar texto</button><a class="btn sec" id="mt" href="#">✉ E-mail</a></div></div><pre class="rel">${esc(txt)}</pre>`;
  $('#cp', box).onclick = () => navigator.clipboard?.writeText(txt).then(() => toast('Copiado.'), () => toast('Não foi possível copiar.', 'erro'));
  $('#mt', box).href = `mailto:?subject=${encodeURIComponent(TIPOS[inv.tipo] + ': ' + inv.nome)}&body=${encodeURIComponent(txt.slice(0, 1800))}`;
  $('#imp', box).onclick = () => imprimir(inv, ls, a);
}
export function imprimir(inv, ls, a) {
  const por = new Map(); ls.forEach((l) => { const r = por.get(l.descricao) || { q: 0, s: [] }; r.q += l.qtd; if (l.serial || l.mac) r.s.push(l.serial || l.mac); por.set(l.descricao, r); });
  const nf = inv.tipo === 'transferencia';
  const w = window.open('', '_blank'); if (!w) { toast('Libere pop-ups para imprimir.', 'aviso'); return; }
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(inv.nome)}</title><style>body{font:13px Arial;margin:28px;color:#111}h1{font-size:20px;margin:0}table{border-collapse:collapse;width:100%;margin-top:14px}td,th{border:1px solid #999;padding:5px 8px;text-align:left;vertical-align:top}th{background:#eee}.ass{display:flex;gap:60px;margin-top:70px}.ass div{flex:1;border-top:1px solid #000;padding-top:4px;text-align:center}small{color:#555}</style><h1>${nf ? 'NOTA DE TRANSFERÊNCIA' : esc(TIPOS[inv.tipo]).toUpperCase()}</h1><p><b>${esc(inv.nome)}</b><br>${nf ? `Origem: ${esc(inv.origem || '-')} &nbsp; Destino: ${esc(inv.destino || '-')}<br>` : `Local: ${esc(inv.local || '-')}<br>`}Responsável: ${esc(inv.resp || '-')} &nbsp; Data: ${esc(dataHora(Date.now()))}</p><table><tr><th>Item</th><th>Qtd</th><th>Seriais / MAC</th></tr>${[...por].map(([k, r]) => `<tr><td>${esc(k)}</td><td>${fmtN(r.q)}</td><td><small>${esc(r.s.join(', '))}</small></td></tr>`).join('')}<tr><th>Total</th><th>${fmtN(a.totCnt)}</th><th></th></tr></table><div class="ass"><div>${nf ? 'Quem enviou' : 'Responsável'}</div><div>${nf ? 'Quem recebeu' : 'Conferente'}</div></div>`);
  w.document.close(); setTimeout(() => { try { w.focus(); w.print(); } catch { /* usuário imprime manualmente */ } }, 400);
}
