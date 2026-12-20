import { esc, $ } from './util.js';
export function modal(titulo, corpo, botoes = []) {
  fechar();
  const d = document.createElement('div'); d.className = 'modal'; d.id = 'modal';
  d.innerHTML = `<div class="caixa" role="dialog" aria-modal="true"><header><h3>${esc(titulo)}</h3><button class="x" data-x aria-label="Fechar">×</button></header><div class="corpo">${corpo}</div><footer>${botoes.map((b, i) => `<button class="btn ${b.s ? 'sec' : ''} ${b.p ? 'perigo' : ''}" data-i="${i}">${esc(b.t)}</button>`).join('')}</footer></div>`;
  document.body.appendChild(d);
  d.addEventListener('click', async (e) => { if (e.target === d || e.target.dataset.x !== undefined) return fechar(); const i = e.target.dataset.i; if (i !== undefined) { const r = await botoes[+i].f?.(d); if (r !== false) fechar(); } });
  const p = d.querySelector('input,select,textarea'); p?.focus();
  return d;
}
export const fechar = () => $('#modal')?.remove();
export const confirmar = (t, msg, ok = 'Confirmar', perigo = false) => new Promise((res) => modal(t, `<p>${esc(msg)}</p>`, [{ t: 'Cancelar', s: 1, f: () => res(false) }, { t: ok, p: perigo, f: () => res(true) }]));
export const campo = (rot, nome, v = '', tipo = 'text', extra = '') => `<label class="f"><span>${esc(rot)}</span><input name="${nome}" type="${tipo}" value="${esc(v)}" ${extra}></label>`;
export const dados = (el) => Object.fromEntries(new FormData(el.querySelector('form') || el));
