// Exportação (Origami Office, Excel, LibreOffice, SIGEN), backup e conexão com o SIGEN.
import { esc, $, toast, baixar, csvTexto, fmtN, dataHora, isoDia, uuid } from './util.js';
import * as db from './db.js';
import { analisar } from './analise.js';
import { TIPOS, STATUS, textoRelatorio } from './contagem.js';
import { gerarXlsx, lerXlsx } from './xlsx.js';
import { lerCsv, matrizParaItens } from './parse.js';
import * as sigen from './sigen.js';
import { modal, campo, dados } from './ui.js';

const slug = (s) => String(s).normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'inventario';
async function carregar(id) { const inv = await db.obter('inventarios', id); const ls = (await db.leiturasDe(id)).sort((a, b) => a.ts - b.ts); return { inv, ls, a: analisar(inv, ls) }; }

export async function xlsxDe(id) {
  const { inv, ls, a } = await carregar(id);
  return gerarXlsx([
    { nome: 'Resumo', linhas: [['Campo', 'Valor'], ['Inventário', inv.nome], ['Tipo', TIPOS[inv.tipo]], ['Local', inv.local || ''], ['Responsável', inv.resp || ''], ['Situação', inv.status], ['Gerado em', dataHora(Date.now())], ['Total contado', a.totCnt], ['Total esperado', a.totEsp], ['Acerto (%)', a.acuracia ?? ''], ['Itens com falta', a.cont.falta], ['Itens com sobra', a.cont.sobra], ['Fora da lista', a.cont.extra]] },
    { nome: 'Leituras', linhas: [['Data/hora', 'Código', 'Descrição', 'Serial', 'MAC', 'Quantidade', 'Local', 'Lote', 'Validade', 'Estado', 'Contador', 'Observação'], ...ls.map((l) => [dataHora(l.ts), l.codigo, l.descricao, l.serial, l.mac, l.qtd, l.local, l.lote || '', l.validade || '', l.estado || '', l.contador || '', l.obs || ''])] },
    { nome: 'Divergências', linhas: [['Descrição', 'Código/serial', 'Esperado', 'Contado', 'Diferença', 'Situação'], ...a.linhas.map((r) => [r.desc, r.serial || r.codigo, r.esp ?? '', r.cnt, r.dif, STATUS[r.status][0]])] },
  ]);
}
export async function csvSigen(id) { // layout lido pelo "Importar de coletor" do SIGEN: codigo;descricao;quantidade;serial;mac
  const { ls } = await carregar(id);
  return csvTexto(ls, [['codigo', 'codigo'], ['descricao', 'descricao'], ['qtd', 'quantidade'], ['serial', 'serial'], ['mac', 'mac']]);
}

export async function importarEsperado(inv, arquivo) {
  let m; if (/\.xlsx$/i.test(arquivo.name)) m = await lerXlsx(await arquivo.arrayBuffer()); else m = lerCsv(await arquivo.text());
  const { itens } = matrizParaItens(m); return itens;
}

export async function telaExportar(el) {
  const invs = (await db.todos('inventarios')).sort((a, b) => b.criado - a.criado);
  el.innerHTML = `<div class="topo"><div><h1>Exportar e conectar</h1><p class="mu">Leve a contagem para o Origami Office, Excel, LibreOffice ou SIGEN.</p></div></div>
  <div class="cartao"><label class="f"><span>Inventário</span><select id="sel">${invs.map((i) => `<option value="${i.id}">${esc(i.nome)}</option>`).join('') || '<option value="">(nenhum)</option>'}</select></label></div>
  <div class="grade">
   <div class="cartao"><h3>Origami Office</h3><p class="mu">Baixa uma planilha .xlsx com 3 abas (Resumo, Leituras, Divergências). Com o Origami Office instalado e como programa padrão de .xlsx, ela abre nele (e com o ícone dele).</p><button class="btn" id="ori">Baixar e abrir no Origami</button></div>
   <div class="cartao"><h3>Excel / LibreOffice</h3><p class="mu">O mesmo arquivo .xlsx abre no Microsoft Office e no LibreOffice. Também há CSV (ponto e vírgula, acentos corretos).</p><div class="linha gap"><button class="btn sec" id="xl">Baixar .xlsx</button><button class="btn sec" id="cs">Baixar .csv</button></div></div>
   <div class="cartao"><h3>SIGEN (arquivo)</h3><p class="mu">CSV no layout do “Importar de coletor” do SIGEN: código; descrição; quantidade; serial; MAC.</p><button class="btn sec" id="sg">Baixar CSV do SIGEN</button></div>
   <div class="cartao"><h3>SIGEN (direto)</h3><p class="mu">Entre com o seu usuário do SIGEN e envie como coleta. A senha só é usada agora e não fica guardada.</p><button class="btn" id="sgc">Conectar e enviar</button></div>
   <div class="cartao"><h3>Backup</h3><p class="mu">Tudo fica só neste aparelho. Guarde uma cópia de segurança de vez em quando.</p><div class="linha gap"><button class="btn sec" id="bk">Baixar backup (.json)</button><label class="btn sec" style="cursor:pointer">Restaurar<input type="file" id="rs" accept=".json" hidden></label></div></div>
   <div class="cartao"><h3>Relatório em texto</h3><p class="mu">Para colar no WhatsApp ou e-mail.</p><button class="btn sec" id="tx">Copiar relatório</button></div>
  </div>`;
  const id = () => $('#sel', el).value; const ok = () => { if (!id()) { toast('Crie um inventário primeiro.', 'aviso'); return false; } return true; };
  const nome = async () => slug((await db.obter('inventarios', id())).nome);
  $('#ori', el).onclick = async () => { if (!ok()) return; baixar(`${await nome()}.xlsx`, await xlsxDe(id())); toast('Arquivo baixado. Abra-o pela pasta Downloads: ele abre no programa padrão de .xlsx (Origami Office, se estiver definido).'); };
  $('#xl', el).onclick = async () => { if (!ok()) return; baixar(`${await nome()}.xlsx`, await xlsxDe(id())); };
  $('#cs', el).onclick = async () => { if (!ok()) return; const { ls } = await carregar(id()); baixar(`${await nome()}.csv`, csvTexto(ls, [['codigo', 'Código'], ['descricao', 'Descrição'], ['serial', 'Serial'], ['mac', 'MAC'], ['qtd', 'Quantidade'], ['local', 'Local'], ['lote', 'Lote'], ['validade', 'Validade'], ['estado', 'Estado'], ['contador', 'Contador'], ['obs', 'Observação']]), 'text/csv'); };
  $('#sg', el).onclick = async () => { if (!ok()) return; baixar(`${await nome()}-sigen.csv`, await csvSigen(id()), 'text/csv'); };
  $('#tx', el).onclick = async () => { if (!ok()) return; const { inv, ls, a } = await carregar(id()); navigator.clipboard?.writeText(textoRelatorio(inv, ls, a)).then(() => toast('Relatório copiado.'), () => toast('Não foi possível copiar.', 'erro')); };
  $('#bk', el).onclick = async () => baixar(`codi-backup-${isoDia(Date.now())}.json`, JSON.stringify({ versao: 1, inventarios: await db.todos('inventarios'), leituras: await db.todos('leituras'), catalogo: await db.todos('catalogo'), locais: await db.todos('locais') }), 'application/json');
  $('#rs', el).onchange = async (e) => { try { const j = JSON.parse(await e.target.files[0].text()); for (const k of ['inventarios', 'leituras', 'catalogo', 'locais']) await db.gravarLote(k, j[k] || []); toast('Backup restaurado.'); location.hash = '#/painel'; location.reload(); } catch (er) { toast('Arquivo de backup inválido.', 'erro'); } };
  $('#sgc', el).onclick = () => { if (!ok()) return; conectarSigen(id()); };
}

function conectarSigen(invId) {
  modal('Enviar ao SIGEN', `<form id="sf">${campo('E-mail do SIGEN', 'email', '', 'email', 'autocomplete="username" required')}${campo('Senha', 'senha', '', 'password', 'autocomplete="current-password" required')}</form><p class="mu">Use o seu acesso normal ao SIGEN. Nada é guardado.</p><p id="se" class="neg"></p>`, [{ t: 'Cancelar', s: 1 }, { t: 'Entrar', f: async (d) => {
    const v = dados(d); const e = $('#se', d); e.textContent = '';
    try { const deps = await sigen.entrar(v.email, v.senha); escolherDeposito(invId, deps); } catch (er) { e.textContent = er.message; return false; }
  } }]);
}
function escolherDeposito(invId, deps) {
  modal('Depósito de destino no SIGEN', `<label class="f"><span>Depósito / unidade</span><select id="dp">${deps.map((x) => `<option value="${x.id}">${esc(x.nome)}</option>`).join('')}</select></label><p class="mu">Será criada uma coleta no SIGEN com todas as leituras, pronta para conferir em “Coletor de dados”.</p>`, [{ t: 'Cancelar', s: 1, f: () => sigen.sair() }, { t: 'Enviar', f: async (d) => {
    try {
      const { inv, ls } = await carregar(invId);
      const j = await sigen.enviar({ id: uuid(), tipo: inv.tipo, titulo: inv.nome, resp: inv.resp, dep: $('#dp', d).value || null, itens: ls.map((l) => ({ id: l.id, produto_id: '', descricao: l.descricao, serial: l.serial || '', mac: l.mac || '', quantidade: l.qtd, unidade: 'un', origem: 'codi' })) });
      toast('Enviado ao SIGEN.' + (j?.nota ? ' Nota ' + j.nota : '')); sigen.sair();
    } catch (er) { toast('Falha no envio: ' + er.message, 'erro'); return false; }
  } }]);
}
