// Regras de contagem: um nome + quais itens do catálogo entram numa contagem (por categoria e/ou por código).
// O inventário que usa uma regra mostra, em cada item, se ele "estava na regra" e ganha o filtro "Fora da regra".
// A regra só rotula e filtra: não muda os totais de falta e sobra.
import { esc, $, $$, uuid, toast } from './util.js';
import * as db from './db.js';
import { modal, confirmar, campo, dados } from './ui.js';

export const listarRegras = async () => (await db.cfg('regras')) || [];
const salvar = (l) => db.cfg('regras', l);

export function itemNaRegra(regra, cat, codigo) {
  if (!regra || !codigo) return null;
  const c = String(codigo).trim().toLowerCase();
  if ((regra.codigos || []).some((x) => String(x).trim().toLowerCase() === c)) return true;
  const it = cat.get(codigo) || cat.get(String(codigo).trim());
  return !!(it && it.categoria && (regra.categorias || []).includes(it.categoria));
}

export async function opcoesRegra(atual = '') {
  const l = await listarRegras();
  return `<label class="f"><span>Regra de contagem (opcional)</span><select name="regra"><option value="">Sem regra</option>${l.map((r) => `<option value="${esc(r.id)}" ${r.id === atual ? 'selected' : ''}>${esc(r.nome)}</option>`).join('')}</select></label>`;
}

async function formRegra(r, voltar) {
  const cat = await db.todos('catalogo'), cats = [...new Set(cat.map((c) => c.categoria).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const novo = !r;
  r = r || { id: uuid(), nome: '', categorias: [], codigos: [] };
  modal(novo ? 'Nova regra de contagem' : 'Editar regra', `<form>${campo('Nome da regra', 'nome', r.nome, 'text', 'required placeholder="ex.: Contagem semanal — cabos e patrimônios"')}
    <p class="mu">Marque as categorias do catálogo que entram nesta contagem:</p>
    <div class="linha gap" style="flex-wrap:wrap">${cats.length ? cats.map((c) => `<label class="chk"><input type="checkbox" name="cat" value="${esc(c)}" ${(r.categorias || []).includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('') : '<span class="mu">O catálogo ainda não tem categorias. Você pode usar só os códigos abaixo.</span>'}</div>
    <label class="f"><span>Códigos avulsos (um por linha ou separados por vírgula)</span><textarea name="codigos" rows="4" placeholder="ex.: 10188&#10;10916">${esc((r.codigos || []).join('\n'))}</textarea></label></form>`,
  [{ t: 'Cancelar', s: 1 }, { t: 'Salvar', f: async (d) => {
    const v = dados(d), nome = (v.nome || '').trim(); if (!nome) return false;
    const categorias = $$('input[name=cat]:checked', d).map((x) => x.value), codigos = String(v.codigos || '').split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);
    if (!categorias.length && !codigos.length) { toast('Marque ao menos uma categoria ou informe um código.', 'aviso'); return false; }
    const l = await listarRegras(), i = l.findIndex((x) => x.id === r.id), nova = { id: r.id, nome, categorias, codigos };
    if (i >= 0) l[i] = nova; else l.push(nova); await salvar(l); toast('Regra salva.'); voltar();
  } }]);
}

export async function telaRegras(el) {
  const l = (await listarRegras()).sort((a, b) => a.nome.localeCompare(b.nome)), invs = await db.todos('inventarios');
  el.innerHTML = `<div class="topo"><div><h1>Regras de contagem</h1><p class="mu">Defina quais itens entram em cada tipo de contagem (por exemplo, a contagem semanal de cabos). No inventário, escolha a regra em <b>Editar</b>.</p></div><div class="acoes"><button class="btn" id="nova">+ Nova regra</button></div></div>
  ${l.length ? `<div class="tabela"><table><thead><tr><th>Regra</th><th>Categorias</th><th>Códigos avulsos</th><th>Inventários</th><th></th></tr></thead><tbody>${l.map((r) => `<tr><td><b>${esc(r.nome)}</b></td><td>${esc((r.categorias || []).join(', ') || '–')}</td><td>${(r.codigos || []).length || '–'}</td><td>${invs.filter((i) => i.regra === r.id).length}</td><td><button class="btn sec" data-e="${esc(r.id)}">Editar</button> <button class="btn sec" data-x="${esc(r.id)}" title="Excluir">🗑</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="cartao"><b>Nenhuma regra ainda.</b><p class="mu">Crie a primeira para marcar, em cada contagem, quais itens estavam ou não na regra.</p></div>'}`;
  const de = () => telaRegras(el);
  $('#nova', el).onclick = () => formRegra(null, de);
  $$('[data-e]', el).forEach((b) => (b.onclick = () => formRegra(l.find((x) => x.id === b.dataset.e), de)));
  $$('[data-x]', el).forEach((b) => (b.onclick = async () => {
    if (!(await confirmar('Excluir regra', 'Os inventários que usam esta regra continuam existindo, só deixam de marcar "na regra".', 'Excluir', true))) return;
    await salvar((await listarRegras()).filter((x) => x.id !== b.dataset.x)); toast('Regra excluída.'); de();
  }));
}
