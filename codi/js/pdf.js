// Gerador de PDF mínimo, sem bibliotecas e sem internet: texto, tabelas com quebra de linha e de página.
// Fonte Helvetica padrão do PDF (WinAnsi). Serve para o resumo de contagem; não é um editor de PDF.
const W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const BASE = 'ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÑÒÓÔÕÖÙÚÛÜÝàáâãäåçèéêëìíîïñòóôõöùúûüýÿ', LAT = 'AAAAAACEEEEIIIINOOOOOUUUUYaaaaaaceeeeiiiinooooouuuuyy';
const largura = (t, tam, neg) => { let s = 0; for (const c of String(t)) { const k = c.charCodeAt(0); let w = 556; if (k >= 32 && k <= 126) w = W[k - 32]; else { const i = BASE.indexOf(c); if (i >= 0) w = W[LAT.charCodeAt(i) - 32]; } s += w; } return (s / 1000) * tam * (neg ? 1.06 : 1); };
const MAPA = { '–': 0x96, '—': 0x97, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '…': 0x85, '€': 0x80, '·': 0xB7 };
const enc = (t) => { let o = ''; for (const c of String(t ?? '')) { const k = c.charCodeAt(0); let b; if (k < 32) b = 32; else if (k < 127) b = k; else if (MAPA[c]) b = MAPA[c]; else if (k >= 0xA0 && k <= 0xFF) b = k; else b = 63; const ch = String.fromCharCode(b); o += ch === '(' || ch === ')' || ch === '\\' ? '\\' + ch : ch; } return o; };
const num = (n) => (Math.round(n * 100) / 100).toString();

function quebrar(texto, larg, tam, neg) {
  const out = [];
  for (const par of String(texto ?? '').split('\n')) {
    let atual = '';
    for (const pal of par.split(/\s+/).filter(Boolean)) {
      let p = pal;
      while (largura(p, tam, neg) > larg && p.length > 1) { let n = p.length; while (n > 1 && largura(p.slice(0, n), tam, neg) > larg) n--; if (atual) { out.push(atual); atual = ''; } out.push(p.slice(0, n)); p = p.slice(n); }
      const t = atual ? atual + ' ' + p : p;
      if (largura(t, tam, neg) <= larg) atual = t; else { out.push(atual); atual = p; }
    }
    out.push(atual);
  }
  return out.length ? out : [''];
}

export class Pdf {
  constructor({ rodape = '', titulo = 'Documento' } = {}) { this.rodape = rodape; this.titulo = titulo; this.ML = 40; this.MT = 46; this.MB = 52; this.PW = 595; this.PH = 842; this.paginas = []; this.nova(); }
  nova() { this.cont = []; this.paginas.push(this.cont); this.y = this.PH - this.MT; }
  garantir(h) { if (this.y - h < this.MB) { this.nova(); return true; } return false; }
  get util() { return this.PW - 2 * this.ML; }
  texto(x, y, t, { tam = 10, neg = false, cor = [0.1, 0.1, 0.1] } = {}) { this.cont.push(`BT /${neg ? 'F2' : 'F1'} ${tam} Tf ${cor.map(num).join(' ')} rg ${num(x)} ${num(y)} Td (${enc(t)}) Tj ET`); }
  linha(x1, y1, x2, y2, cor = [0.6, 0.6, 0.6], esp = 0.6) { this.cont.push(`${cor.map(num).join(' ')} RG ${esp} w ${num(x1)} ${num(y1)} m ${num(x2)} ${num(y2)} l S`); }
  caixa(x, y, w, h, cor) { this.cont.push(`${cor.map(num).join(' ')} rg ${num(x)} ${num(y)} ${num(w)} ${num(h)} re f`); }
  titulo1(t, sub) { this.texto(this.ML, this.y - 18, t, { tam: 18, neg: true, cor: [0.04, 0.3, 0.38] }); this.y -= 26; if (sub) { this.texto(this.ML, this.y - 10, sub, { tam: 10, cor: [0.4, 0.4, 0.4] }); this.y -= 16; } this.linha(this.ML, this.y - 2, this.PW - this.ML, this.y - 2, [0.04, 0.3, 0.38], 1.2); this.y -= 14; }
  secao(t) { this.garantir(40); this.y -= 8; this.texto(this.ML, this.y - 11, t, { tam: 12, neg: true, cor: [0.04, 0.3, 0.38] }); this.y -= 20; }
  par(t, { tam = 10, cor } = {}) { for (const l of quebrar(t, this.util, tam)) { this.garantir(tam + 4); this.texto(this.ML, this.y - tam, l, { tam, cor }); this.y -= tam + 4; } }
  pares(lista) { // "Rótulo: valor" em duas colunas
    const col = this.util / 2; for (let i = 0; i < lista.length; i += 2) {
      const linhas = lista.slice(i, i + 2).map(([k, v]) => quebrar(String(v ?? '-') || '-', col - 70, 9.5)); const n = Math.max(...linhas.map((l) => l.length)); this.garantir(n * 12 + 4);
      lista.slice(i, i + 2).forEach(([k], j) => { const x = this.ML + j * col; this.texto(x, this.y - 10, k + ':', { tam: 9.5, neg: true, cor: [0.3, 0.3, 0.3] }); linhas[j].forEach((l, m) => this.texto(x + 70, this.y - 10 - m * 12, l, { tam: 9.5 })); });
      this.y -= n * 12 + 4;
    }
    this.y -= 4;
  }
  cartoes(lista) { // números em destaque lado a lado
    const n = lista.length, gap = 8, w = (this.util - gap * (n - 1)) / n; this.garantir(48);
    lista.forEach(([v, r, cor], i) => { const x = this.ML + i * (w + gap); this.caixa(x, this.y - 42, w, 42, [0.94, 0.96, 0.97]); this.texto(x + 8, this.y - 22, String(v), { tam: 16, neg: true, cor: cor || [0.1, 0.1, 0.1] }); this.texto(x + 8, this.y - 35, r, { tam: 8, cor: [0.4, 0.4, 0.4] }); });
    this.y -= 52;
  }
  tabela(cols, linhas, { tam = 8.5 } = {}) { // cols: [{t, p (peso), d ('d' = direita), cor(valor)=>[r,g,b]}]
    const soma = cols.reduce((s, c) => s + c.p, 0), ws = cols.map((c) => (c.p / soma) * this.util), pad = 4;
    const cab = () => { this.garantir(24); this.caixa(this.ML, this.y - 16, this.util, 16, [0.04, 0.3, 0.38]); let x = this.ML; cols.forEach((c, i) => { const t = quebrar(c.t, ws[i] - pad * 2, tam, true)[0]; this.texto(c.d ? x + ws[i] - pad - largura(t, tam, true) : x + pad, this.y - 11.5, t, { tam, neg: true, cor: [1, 1, 1] }); x += ws[i]; }); this.y -= 16; };
    cab();
    linhas.forEach((ln, r) => {
      const cel = ln.map((v, i) => quebrar(v, ws[i] - pad * 2, tam)); const n = Math.max(...cel.map((c) => c.length)), h = n * (tam + 2.5) + 5;
      if (this.garantir(h + 2)) cab();
      if (r % 2) this.caixa(this.ML, this.y - h, this.util, h, [0.965, 0.975, 0.98]);
      let x = this.ML; cel.forEach((c, i) => { const cor = cols[i].cor ? cols[i].cor(ln[i]) : undefined; c.forEach((t, k) => this.texto(cols[i].d ? x + ws[i] - pad - largura(t, tam) : x + pad, this.y - 3 - tam - k * (tam + 2.5) + 1, t, { tam, cor })); x += ws[i]; });
      this.linha(this.ML, this.y - h, this.PW - this.ML, this.y - h, [0.85, 0.85, 0.85], 0.4); this.y -= h;
    });
    this.y -= 8;
  }
  assinaturas(nomes) { this.garantir(70); this.y -= 40; const n = nomes.length, gap = 24, w = (this.util - gap * (n - 1)) / n; nomes.forEach((t, i) => { const x = this.ML + i * (w + gap); this.linha(x, this.y, x + w, this.y, [0.2, 0.2, 0.2], 0.8); this.texto(x, this.y - 11, t, { tam: 9, cor: [0.3, 0.3, 0.3] }); }); this.y -= 24; }
  bytes() {
    const n = this.paginas.length, objs = []; // 1 catálogo, 2 páginas, 3 F1, 4 F2, depois (conteúdo, página) por página, por último o título
    const add = (s) => { objs.push(s); return objs.length; };
    add('<< /Type /Catalog /Pages 2 0 R >>'); add(''); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const ids = [];
    this.paginas.forEach((c, i) => {
      const rod = `BT /F1 8 Tf 0.5 0.5 0.5 rg ${this.ML} 28 Td (${enc(this.rodape)}) Tj ET BT /F1 8 Tf 0.5 0.5 0.5 rg ${num(this.PW - this.ML - largura(`Página ${i + 1} de ${n}`, 8))} 28 Td (${enc(`Página ${i + 1} de ${n}`)}) Tj ET 0.8 0.8 0.8 RG 0.5 w ${this.ML} 40 m ${this.PW - this.ML} 40 l S`;
      const fluxo = c.join('\n') + '\n' + rod; const cid = add(`<< /Length ${fluxo.length} >>\nstream\n${fluxo}\nendstream`);
      ids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.PW} ${this.PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`));
    });
    objs[1] = `<< /Type /Pages /Kids [${ids.map((i) => i + ' 0 R').join(' ')}] /Count ${n} >>`;
    const info = add(`<< /Title (${enc(this.titulo)}) /Producer (CODI) >>`);
    let out = '%PDF-1.4\n%âãÏÓ\n'; const off = [];
    objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xr = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xr}\n%%EOF`;
    const u = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) u[i] = out.charCodeAt(i) & 255; return u;
  }
  blob() { return new Blob([this.bytes()], { type: 'application/pdf' }); }
}
