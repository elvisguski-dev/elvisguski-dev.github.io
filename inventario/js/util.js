// Utilidades gerais do Guski Inventário (sem dependências).
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const num = (s) => { const n = Number(String(s ?? '').replace(/\./g, (m, i, t) => (/,/.test(t) ? '' : m)).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
export const fmtN = (n) => (Number.isFinite(n) ? n.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) : '–');
export const dia = (t) => new Date(t).toLocaleDateString('pt-BR');
export const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const dataHora = (t) => `${dia(t)} ${hora(t)}`;
export const isoDia = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const ehMac = (s) => /^([0-9a-f]{2}[:\-.]?){5}[0-9a-f]{2}$/i.test(String(s).trim()) && String(s).replace(/[^0-9a-f]/gi, '').length === 12;
export const normMac = (s) => String(s).replace(/[^0-9a-f]/gi, '').toUpperCase().replace(/(.{2})(?=.)/g, '$1:');
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

let ctx;
export function beep(ok = true) {
  try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(), g = ctx.createGain(); o.connect(g); g.connect(ctx.destination); o.frequency.value = ok ? 880 : 220; g.gain.value = 0.06; o.start(); o.stop(ctx.currentTime + (ok ? 0.08 : 0.28)); } catch { /* sem som */ }
  try { navigator.vibrate?.(ok ? 25 : [60, 40, 60]); } catch { /* sem vibração */ }
}
export function toast(t, tipo = 'ok') {
  const box = $('#toasts') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'toasts' }));
  const d = document.createElement('div'); d.className = 'toast ' + tipo; d.textContent = t; box.appendChild(d); setTimeout(() => d.remove(), tipo === 'erro' ? 6000 : 3200);
}
export function baixar(nome, conteudo, tipo = 'application/octet-stream') {
  const b = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: nome }); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export const csvTexto = (linhas, cols) => '\ufeff' + [cols.map((c) => c[1]).join(';'), ...linhas.map((o) => cols.map((c) => { const v = String(o[c[0]] ?? ''); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'))].join('\r\n') + '\r\n';
export const debounce = (f, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
