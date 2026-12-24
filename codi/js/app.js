import { esc, $, $$, uuid, toast, fmtN, dia, isoDia, dataHora, norm, debounce, baixar, csvTexto } from './util.js';
import * as db from './db.js';
import { analisar } from './analise.js';
import { barras, rosca, linha, progresso } from './charts.js';
import { modal, confirmar, campo, dados } from './ui.js';
import { telaInventario, TIPOS, pararCamera } from './contagem.js';
import { telaExportar, importarEsperado } from './exportar.js';
import { lerCsv, matrizParaItens, lerLista } from './parse.js';
import { lerXlsx } from './xlsx.js';
import { estadoLicenca, faixa, telaLicenca, ROTAS_LIVRES } from './licenca.js';
import { dominioOficial, telaCopiaNaoAutorizada } from './trava.js';
import { telaRegras, opcoesRegra } from './regras.js';

const view = $('#view');
const ROTAS = [['painel', 'Painel', '▦'], ['inventarios', 'Inventários', '☰'], ['catalogo', 'Catálogo', '▤'], ['locais', 'Locais', '⌂'], ['regras', 'Regras de contagem', '✓'], ['exportar', 'Exportar e conectar', '⇪'], ['licenca', 'Licença', '🔑'], ['ajuda', 'Ajuda', '?']];

async function rota() {
  pararCamera();
  const [, r, arg] = (location.hash || '#/painel').split('/');
  $$('#menu a').forEach((a) => a.classList.toggle('on', a.dataset.r === (r === 'inv' ? 'inventarios' : r)));
  document.body.classList.remove('menu-aberto');
  view.innerHTML = '<p class="mu">Carregando…</p>';
  try {
    const lic = await estadoLicenca();
    if (lic.bloqueado && !ROTAS_LIVRES.includes(r)) { await telaLicenca(view); view.insertAdjacentHTML('afterbegin', faixa(lic)); return; }
    if (r === 'licenca') { await telaLicenca(view); return; }
    if (r === 'inv') await telaInventario(view, arg);
    else if (r === 'inventarios') await telaInventarios();
    else if (r === 'catalogo') await telaCatalogo();
    else if (r === 'locais') await telaLocais();
    else if (r === 'regras') await telaRegras(view);
    else if (r === 'exportar') await telaExportar(view);
    else if (r === 'ajuda') ajuda();
    else await painel();
  } catch (e) { view.innerHTML = `<div class="cartao"><b>Erro ao abrir a tela.</b><p class="mu">${esc(e.message)}</p></div>`; }
  { const lic = await estadoLicenca().catch(() => null); if (lic && r !== 'licenca') view.insertAdjacentHTML('afterbegin', faixa(lic)); }
  view.scrollTop = 0; window.scrollTo(0, 0);
}

async function painel() {
  const invs = await db.todos('inventarios'), ls = await db.todos('leituras'), cat = await db.todos('catalogo');
  const hoje = isoDia(Date.now()), dias = [...Array(14)].map((_, i) => { const d = new Date(Date.now() - (13 - i) * 864e5); return isoDia(d); });
  const porDia = dias.map((d) => ({ r: d.slice(8) + '/' + d.slice(5, 7), v: ls.filter((l) => isoDia(l.ts) === d).reduce((s, l) => s + (Number(l.qtd) || 0), 0) }));
  const abertos = invs.filter((i) => i.status === 'aberto');
  let falta = 0, sobra = 0; const stat = { ok: 0, falta: 0, sobra: 0, extra: 0 };
  const lista = []; for (const i of invs) { const l = ls.filter((x) => x.inv === i.id), a = analisar(i, l); falta += a.cont.falta; sobra += a.cont.sobra + a.cont.extra; for (const k in stat) stat[k] += a.cont[k]; lista.push({ i, a, n: l.length }); }
  const porLocal = new Map(); ls.forEach((l) => porLocal.set(l.local || 'Sem local', (porLocal.get(l.local || 'Sem local') || 0) + (Number(l.qtd) || 0)));
  view.innerHTML = `<div class="topo"><div><h1>Painel</h1><p class="mu">Visão geral dos seus inventários e contagens.</p></div><div class="acoes"><button class="btn" id="novo">+ Novo inventário</button></div></div>
  <div class="kpis"><div class="kpi"><b>${abertos.length}</b><span>inventários abertos</span></div><div class="kpi"><b>${fmtN(ls.filter((l) => isoDia(l.ts) === hoje).reduce((s, l) => s + (Number(l.qtd) || 0), 0))}</b><span>lidos hoje</span></div><div class="kpi"><b>${fmtN(ls.reduce((s, l) => s + (Number(l.qtd) || 0), 0))}</b><span>lidos no total</span></div><div class="kpi"><b>${cat.length}</b><span>itens no catálogo</span></div><div class="kpi ${falta ? 'alerta' : ''}"><b>${falta}</b><span>itens com falta</span></div><div class="kpi"><b>${sobra}</b><span>sobras / fora da lista</span></div></div>
  <div class="grade2"><div class="cartao"><h3>Leituras nos últimos 14 dias</h3>${linha(porDia)}</div><div class="cartao"><h3>Situação dos itens conferidos</h3>${rosca([{ r: 'Conferido', v: stat.ok, c: 'var(--ok)' }, { r: 'Falta', v: stat.falta, c: 'var(--bad)' }, { r: 'Sobra', v: stat.sobra, c: 'var(--warn)' }, { r: 'Fora da lista', v: stat.extra, c: 'var(--c3)' }], { centro: String(stat.ok + stat.falta + stat.sobra + stat.extra) })}</div></div>
  <div class="grade2"><div class="cartao"><h3>Leituras por local</h3>${barras([...porLocal].map(([r, v]) => ({ r, v })).sort((a, b) => b.v - a.v).slice(0, 8))}</div><div class="cartao"><h3>Inventários recentes</h3>${lista.length ? lista.sort((a, b) => b.i.criado - a.i.criado).slice(0, 5).map(({ i, a, n }) => `<a class="item" href="#/inv/${i.id}"><b>${esc(i.nome)}</b><small class="mu">${esc(TIPOS[i.tipo])} · ${n} leituras · ${i.status}</small>${a.avanco == null ? '' : progresso(a.avanco)}</a>`).join('') : '<p class="mu">Nenhum inventário ainda. Clique em “Novo inventário”.</p>'}</div></div>`;
  $('#novo').onclick = () => novoInventario();
}

async function telaInventarios() {
  const invs = (await db.todos('inventarios')).sort((a, b) => b.criado - a.criado), ls = await db.todos('leituras');
  view.innerHTML = `<div class="topo"><div><h1>Inventários</h1><p class="mu">Contagens, cargas de técnico e transferências.</p></div><div class="acoes"><button class="btn" id="novo">+ Novo inventário</button></div></div>
  <div class="linha"><input id="q" placeholder="Buscar…" style="flex:1"></div><div id="lista" class="cards"></div>`;
  const pintar = () => { const q = norm($('#q').value); $('#lista').innerHTML = invs.filter((i) => norm(i.nome + ' ' + (i.local || '')).includes(q)).map((i) => { const l = ls.filter((x) => x.inv === i.id), a = analisar(i, l); return `<div class="cartao inv"><a href="#/inv/${i.id}"><span class="tag ${i.status === 'aberto' ? 'ok' : 'mu'}">${i.status}</span><h3>${esc(i.nome)}</h3><p class="mu">${esc(TIPOS[i.tipo])} · ${esc(i.local || 'sem local')}</p><p><b>${fmtN(a.totCnt)}</b> contados${a.totEsp ? ` de <b>${fmtN(a.totEsp)}</b>` : ''}</p>${a.avanco == null ? '' : progresso(a.avanco)}<small class="mu">${dia(i.criado)}</small></a><div class="linha gap"><button class="btn sec pq" data-imp="${i.id}">Importar esperado</button><button class="btn sec pq perigo" data-del="${i.id}">Excluir</button></div></div>`; }).join('') || '<p class="mu">Nada por aqui.</p>';
    $$('[data-del]').forEach((b) => (b.onclick = async () => { if (await confirmar('Excluir inventário', 'Apaga também todas as leituras dele. Não dá para desfazer.', 'Excluir', true)) { await db.apagarLeiturasDe(b.dataset.del); await db.apagar('inventarios', b.dataset.del); toast('Excluído.'); rota(); } }));
    $$('[data-imp]').forEach((b) => (b.onclick = () => importar(b.dataset.imp)));
  };
  $('#q').oninput = debounce(pintar, 120); pintar(); $('#novo').onclick = () => novoInventario();
}

async function novoInventario() {
  const locais = await db.todos('locais');
  const rg = await opcoesRegra('');
  modal('Novo inventário', `<form><label class="f"><span>Tipo</span><select name="tipo">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>${campo('Nome', 'nome', 'Inventário ' + dia(Date.now()), 'text', 'required')}<label class="f"><span>Local / unidade</span><input name="local" list="ll" placeholder="ex.: Depósito central"><datalist id="ll">${locais.map((l) => `<option value="${esc(l.nome)}">`).join('')}</datalist></label>${campo('Responsável', 'resp')}${rg}${campo('Origem (só transferência)', 'origem')}${campo('Destino (só transferência)', 'destino')}</form>`, [{ t: 'Cancelar', s: 1 }, { t: 'Criar', f: async (d) => { const v = dados(d); if (!v.nome.trim()) return false; const inv = { id: uuid(), ...v, status: 'aberto', criado: Date.now(), esperado: [] }; await db.gravar('inventarios', inv); location.hash = '#/inv/' + inv.id; } }]);
}

function importar(id) {
  modal('Importar lista esperada', `<p class="mu">Saldo do sistema para comparar com a contagem. Aceita <b>.xlsx</b> e <b>.csv</b> (colunas como código, descrição, quantidade, serial, MAC) ou lista colada.</p><input type="file" id="arq" accept=".xlsx,.csv,.txt,.tsv"><p class="mu">ou cole aqui:</p><textarea id="cola" rows="6" style="width:100%"></textarea><label class="chk"><input type="checkbox" id="sub"> Substituir a lista atual (senão acrescenta)</label>`, [{ t: 'Cancelar', s: 1 }, { t: 'Importar', f: async (d) => {
    try {
      const inv = await db.obter('inventarios', id); let itens = [];
      const f = $('#arq', d).files[0];
      if (f) itens = await importarEsperado(inv, f); else if ($('#cola', d).value.trim()) { const t = $('#cola', d).value; itens = /[;\t,|]/.test(t.split('\n')[0]) && /codigo|c[oó]d|descri|serial|mac/i.test(t.split('\n')[0]) ? matrizParaItens(lerCsv(t)).itens : lerLista(t).itens.map((x) => ({ codigo: '', ...x })); }
      if (!itens.length) { toast('Nada reconhecido na lista.', 'aviso'); return false; }
      inv.esperado = $('#sub', d).checked ? itens : [...(inv.esperado || []), ...itens]; await db.gravar('inventarios', inv); toast(`${itens.length} itens esperados importados.`); if (!dominioOficial()) telaCopiaNaoAutorizada(); else rota();
    } catch (e) { toast('Não consegui ler o arquivo: ' + e.message, 'erro'); return false; }
  } }]);
}

async function telaCatalogo() {
  const cat = (await db.todos('catalogo')).sort((a, b) => a.descricao.localeCompare(b.descricao));
  view.innerHTML = `<div class="topo"><div><h1>Catálogo</h1><p class="mu">Itens conhecidos: ao ler o código, o app já sabe a descrição.</p></div><div class="acoes"><button class="btn sec" id="imp">Importar CSV/XLSX</button><button class="btn" id="novo">+ Novo item</button></div></div><div class="linha"><input id="q" placeholder="Buscar item…" style="flex:1"></div><div id="tb"></div>`;
  const pintar = () => { const q = norm($('#q').value), l = cat.filter((c) => norm(`${c.codigo} ${c.descricao} ${c.categoria || ''}`).includes(q)).slice(0, 500); $('#tb').innerHTML = l.length ? `<div class="tabela"><table><thead><tr><th>Código</th><th>Descrição</th><th>Categoria</th><th>Un.</th><th></th></tr></thead><tbody>${l.map((c) => `<tr><td class="mono">${esc(c.codigo)}</td><td>${esc(c.descricao)}</td><td>${esc(c.categoria || '')}</td><td>${esc(c.unidade || 'un')}</td><td><button class="ic" data-e="${esc(c.codigo)}">✎</button><button class="ic" data-d="${esc(c.codigo)}">🗑</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="mu">Catálogo vazio.</p>'; $$('[data-e]').forEach((b) => (b.onclick = () => formItem(cat.find((c) => c.codigo === b.dataset.e)))); $$('[data-d]').forEach((b) => (b.onclick = async () => { await db.apagar('catalogo', b.dataset.d); rota(); })); };
  $('#q').oninput = debounce(pintar, 120); pintar(); $('#novo').onclick = () => formItem();
  $('#imp').onclick = () => modal('Importar catálogo', '<p class="mu">CSV ou XLSX com colunas código, descrição, categoria, unidade.</p><input type="file" id="arq" accept=".xlsx,.csv,.txt">', [{ t: 'Cancelar', s: 1 }, { t: 'Importar', f: async (d) => { const f = $('#arq', d).files[0]; if (!f) return false; try { const m = /\.xlsx$/i.test(f.name) ? await lerXlsx(await f.arrayBuffer()) : lerCsv(await f.text()); const { itens } = matrizParaItens(m); const l = itens.filter((x) => x.codigo).map((x) => ({ codigo: x.codigo, descricao: x.descricao, categoria: x.categoria, unidade: x.unidade })); await db.gravarLote('catalogo', l); toast(`${l.length} itens importados.`); rota(); } catch (e) { toast(e.message, 'erro'); return false; } } }]);
}
function formItem(c = {}) {
  modal(c.codigo ? 'Editar item' : 'Novo item', `<form>${campo('Código / código de barras', 'codigo', c.codigo || '', 'text', c.codigo ? 'readonly' : 'required')}${campo('Descrição', 'descricao', c.descricao || '', 'text', 'required')}${campo('Categoria', 'categoria', c.categoria || '')}${campo('Unidade', 'unidade', c.unidade || 'un')}</form>`, [{ t: 'Cancelar', s: 1 }, { t: 'Salvar', f: async (d) => { const v = dados(d); if (!v.codigo.trim() || !v.descricao.trim()) return false; await db.gravar('catalogo', { ...c, ...v, codigo: v.codigo.trim() }); rota(); } }]);
}

async function telaLocais() {
  const l = (await db.todos('locais')).sort((a, b) => a.nome.localeCompare(b.nome));
  view.innerHTML = `<div class="topo"><div><h1>Locais</h1><p class="mu">Depósitos, unidades, veículos, setores.</p></div><div class="acoes"><button class="btn" id="novo">+ Novo local</button></div></div><div class="cards">${l.map((x) => `<div class="cartao"><h3>${esc(x.nome)}</h3><p class="mu">${esc(x.obs || '')}</p><button class="btn sec pq perigo" data-d="${x.id}">Excluir</button></div>`).join('') || '<p class="mu">Nenhum local cadastrado.</p>'}</div>`;
  $('#novo').onclick = () => modal('Novo local', `<form>${campo('Nome', 'nome', '', 'text', 'required')}${campo('Observação', 'obs')}</form>`, [{ t: 'Cancelar', s: 1 }, { t: 'Salvar', f: async (d) => { const v = dados(d); if (!v.nome.trim()) return false; await db.gravar('locais', { id: uuid(), ...v }); rota(); } }]);
  $$('[data-d]').forEach((b) => (b.onclick = async () => { await db.apagar('locais', b.dataset.d); rota(); }));
}

function ajuda() {
  view.innerHTML = `<div class="topo"><div><h1>Ajuda</h1></div></div><div class="cartao"><h3>Como usar</h3><ol><li><b>Novo inventário</b> → escolha o tipo e o local.</li><li>(Opcional) <b>Importar esperado</b>: o saldo do sistema, para ver faltas e sobras.</li><li>Em <b>Contagem</b>, leia os códigos com a câmera, com um leitor Bluetooth/USB ou digite. Seriais e MACs repetidos são barrados.</li><li>Veja as <b>Divergências</b> e feche o inventário.</li><li>Em <b>Exportar e conectar</b>: Origami Office, Excel, LibreOffice, SIGEN.</li></ol></div>
  <div class="cartao"><h3>Instalar no celular ou computador</h3><p>No Chrome/Edge: menu → <b>Instalar aplicativo</b> / <b>Adicionar à tela inicial</b>. Depois de aberto uma vez, funciona sem internet.</p></div>
  <div class="cartao"><h3>Limites honestos</h3><ul><li>A câmera lê códigos no Chrome/Edge (Android e computador); no iPhone use leitor ou digite.</li><li>Os dados ficam só neste aparelho: faça backup em Exportar.</li><li>A planilha do Origami é um .xlsx comum; abre nele se for o programa padrão de .xlsx.</li></ul></div>`;
}

$('#menu').innerHTML = ROTAS.map(([r, t, i]) => `<a href="#/${r}" data-r="${r}"><span>${i}</span>${t}</a>`).join('');
$('#hb').onclick = () => document.body.classList.toggle('menu-aberto');
window.addEventListener('hashchange', rota);
try { if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch { /* sem offline */ }
if (!dominioOficial()) telaCopiaNaoAutorizada(); else rota();
