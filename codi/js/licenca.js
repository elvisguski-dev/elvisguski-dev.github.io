// Tela de licenca, faixa de aviso e bloqueio do CODI.
import { esc, toast } from './util.js';
import { carregarLicenca, ativarChave } from './licstate.js';
import { PLANOS } from './license.js';
import { CONTATO_WHATSAPP } from './pubkey.js';

export const ROTAS_LIVRES = ['licenca', 'exportar', 'ajuda'];
let cache = null;
export async function estadoLicenca(renovar = false) { if (!cache || renovar) cache = await carregarLicenca(); return cache; }

export function faixa(st) {
  if (st.estado === 'ativa' && !st.aviso) return '';
  const cor = st.bloqueado ? 'erro' : st.aviso ? 'aviso' : 'ok';
  const txt = st.estado === 'teste' ? `Teste grátis: ${st.dias} dia(s) restante(s).` : st.mensagem;
  return `<div class="cartao faixa-lic ${cor}" style="border-left:4px solid ${st.bloqueado ? '#c0392b' : st.aviso ? '#e6a100' : '#2e8b57'}"><b>${esc(txt)}</b> <a href="#/licenca">Ver licença</a></div>`;
}

export async function telaLicenca(view) {
  const st = await estadoLicenca(true);
  const wa = `https://wa.me/${CONTATO_WHATSAPP}?text=${encodeURIComponent('Olá! Quero a licença do CODI. ID da instalação: ' + st.id)}`;
  view.innerHTML = `<div class="topo"><div><h1>Licença</h1><p class="mu">CODI — teste grátis de 30 dias; depois, licença paga.</p></div></div>
  <div class="cartao"><h3>Situação</h3><p><b>${esc(st.mensagem)}</b></p>
    ${st.cliente ? `<p class="mu">Licenciado para: ${esc(st.cliente)} · Plano: ${esc(st.plano_nome)} · Válida até ${esc(st.fim.split('-').reverse().join('/'))}</p>` : ''}
    ${st.pkConfigurada ? '' : '<p class="mu">Atenção: esta cópia ainda não tem a chave do vendedor configurada (não aceita chaves).</p>'}</div>
  <div class="cartao"><h3>ID desta instalação</h3><p><code id="lic-id">${esc(st.id)}</code></p><p class="mu">Envie este ID ao vendedor se a sua chave for presa a esta instalação.</p></div>
  <div class="cartao"><h3>Ativar chave</h3><form id="lic-f"><textarea id="lic-k" rows="3" placeholder="Cole aqui a chave (começa com CODI-)" style="width:100%"></textarea><div class="linha gap" style="margin-top:8px"><button class="btn">Ativar</button><a class="btn sec" href="${wa}" target="_blank" rel="noopener">Pedir licença no WhatsApp</a></div></form><div id="lic-m" class="msg" aria-live="polite"></div></div>
  <div class="cartao"><h3>Planos</h3><ul>${Object.entries(PLANOS).filter(([k]) => k !== 'dev' && k !== 'teste').map(([, p]) => `<li>${esc(p.nome)} — ${p.dias} dias</li>`).join('')}</ul><p class="mu">Se a licença vencer, seus dados continuam guardados e você pode baixar o backup em "Exportar e conectar".</p></div>`;
  view.querySelector('#lic-f').onsubmit = async (e) => {
    e.preventDefault(); const m = view.querySelector('#lic-m');
    try { const r = await ativarChave(view.querySelector('#lic-k').value); cache = r; toast('Licença ativada.'); m.textContent = r.mensagem; setTimeout(() => location.hash = '#/painel', 600); }
    catch (er) { m.textContent = er.message; m.className = 'msg erro'; }
  };
}
