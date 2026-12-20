// Gráficos em SVG puro (leves, sem bibliotecas) com as cores do tema.
import { esc, fmtN } from './util.js';
export function barras(dados, { altura = 190, cor = 'var(--c1)' } = {}) { // [{r, v}]
  if (!dados.length) return '<p class="mu">Sem dados ainda.</p>';
  const w = 560, p = 26, max = Math.max(1, ...dados.map((d) => d.v)), bw = (w - p * 2) / dados.length;
  return `<svg viewBox="0 0 ${w} ${altura}" class="graf" role="img">${dados.map((d, i) => { const h = Math.round((altura - 48) * d.v / max), x = p + i * bw + bw * 0.18; return `<g><rect x="${x}" y="${altura - 26 - h}" width="${bw * 0.64}" height="${h}" rx="5" fill="${cor}"><title>${esc(d.r)}: ${fmtN(d.v)}</title></rect><text x="${x + bw * 0.32}" y="${altura - 9}" text-anchor="middle" class="gt">${esc(String(d.r).slice(0, 9))}</text>${d.v ? `<text x="${x + bw * 0.32}" y="${altura - 30 - h}" text-anchor="middle" class="gv">${fmtN(d.v)}</text>` : ''}</g>`; }).join('')}</svg>`;
}
export function rosca(fatias, { tam = 170, centro = '' } = {}) { // [{r, v, c}]
  const tot = fatias.reduce((s, f) => s + f.v, 0), R = 62, C = 2 * Math.PI * R; let ac = 0;
  if (!tot) return '<p class="mu">Sem dados ainda.</p>';
  const arcos = fatias.filter((f) => f.v > 0).map((f) => { const l = C * f.v / tot, a = `<circle cx="85" cy="85" r="${R}" fill="none" stroke="${f.c}" stroke-width="22" stroke-dasharray="${l} ${C - l}" stroke-dashoffset="${-ac}" transform="rotate(-90 85 85)"><title>${esc(f.r)}: ${fmtN(f.v)}</title></circle>`; ac += l; return a; }).join('');
  return `<div class="rosca"><svg viewBox="0 0 170 170" width="${tam}" height="${tam}" role="img"><circle cx="85" cy="85" r="${R}" fill="none" stroke="var(--linha)" stroke-width="22"/>${arcos}<text x="85" y="82" text-anchor="middle" class="gc">${esc(centro)}</text><text x="85" y="102" text-anchor="middle" class="gt">total</text></svg><ul class="leg">${fatias.map((f) => `<li><i style="background:${f.c}"></i>${esc(f.r)} <b>${fmtN(f.v)}</b></li>`).join('')}</ul></div>`;
}
export function linha(pontos, { altura = 150 } = {}) { // [{r, v}]
  if (pontos.length < 2) return '<p class="mu">Sem dados ainda.</p>';
  const w = 560, p = 22, max = Math.max(1, ...pontos.map((d) => d.v)), x = (i) => p + (w - 2 * p) * i / (pontos.length - 1), y = (v) => altura - 24 - (altura - 44) * v / max;
  const d = pontos.map((q, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q.v).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${altura}" class="graf" role="img"><path d="${d} L${x(pontos.length - 1)} ${altura - 24} L${x(0)} ${altura - 24} Z" fill="var(--c1)" opacity=".13"/><path d="${d}" fill="none" stroke="var(--c1)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${pontos.map((q, i) => `<circle cx="${x(i)}" cy="${y(q.v)}" r="3.5" fill="var(--c1)"><title>${esc(q.r)}: ${fmtN(q.v)}</title></circle>`).join('')}${pontos.map((q, i) => (i % Math.ceil(pontos.length / 7) === 0 ? `<text x="${x(i)}" y="${altura - 6}" text-anchor="middle" class="gt">${esc(q.r)}</text>` : '')).join('')}</svg>`;
}
export const progresso = (pct, cor = 'var(--c1)') => `<div class="prog"><i style="width:${Math.max(0, Math.min(100, pct))}%;background:${cor}"></i></div>`;
