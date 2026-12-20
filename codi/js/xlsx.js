// Gerador e leitor mínimos de .xlsx (sem bibliotecas): abre no Origami Office, Excel e LibreOffice.
const enc = new TextEncoder(), dec = new TextDecoder();
let TAB; const crc = (b) => { if (!TAB) { TAB = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; TAB[n] = c >>> 0; } } let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const u16 = (n) => [n & 255, (n >> 8) & 255], u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
function zip(arquivos) { // armazenado (sem compressão): simples e aceito por todos os leitores
  const partes = [], central = []; let off = 0;
  for (const [nome, dados] of arquivos) {
    const n = enc.encode(nome), c = crc(dados);
    const loc = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(c), ...u32(dados.length), ...u32(dados.length), ...u16(n.length), 0, 0, ...n]);
    partes.push(loc, dados);
    central.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(c), ...u32(dados.length), ...u32(dados.length), ...u16(n.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off), ...n]));
    off += loc.length + dados.length;
  }
  const cd = central.reduce((s, x) => s + x.length, 0);
  const fim = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(arquivos.length), ...u16(arquivos.length), ...u32(cd), ...u32(off), 0, 0]);
  return new Blob([...partes, ...central, fim], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xe = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const col = (i) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
/** abas: [{nome, linhas:[[...],...]}] ; 1ª linha é cabeçalho (negrito). Números viram números. */
export function gerarXlsx(abas) {
  const arq = [];
  arq.push(['[Content_Types].xml', enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + abas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>')]);
  arq.push(['_rels/.rels', enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')]);
  arq.push(['xl/workbook.xml', enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + abas.map((a, i) => `<sheet name="${xe(a.nome.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>')]);
  arq.push(['xl/_rels/workbook.xml.rels', enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + abas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + `<Relationship Id="rId${abas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`)]);
  arq.push(['xl/styles.xml', enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0E7C86"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>')]);
  abas.forEach((a, i) => {
    const larg = (a.linhas[0] || []).map((_, c) => Math.min(60, Math.max(10, ...a.linhas.slice(0, 200).map((r) => String(r[c] ?? '').length + 2))));
    let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + larg.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols><sheetData>';
    a.linhas.forEach((r, ri) => { x += `<row r="${ri + 1}">` + r.map((v, c) => { const ref = col(c) + (ri + 1), s = ri === 0 ? ' s="1"' : ''; if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${s}><v>${v}</v></c>`; if (v === '' || v == null) return ''; return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`; }).join('') + '</row>'; });
    arq.push([`xl/worksheets/sheet${i + 1}.xml`, enc.encode(x + '</sheetData></worksheet>')]);
  });
  return zip(arq);
}

async function inflar(dados) { const ds = new DecompressionStream('deflate-raw'); const w = ds.writable.getWriter(); w.write(dados); w.close(); return new Uint8Array(await new Response(ds.readable).arrayBuffer()); }
async function lerZip(buf) {
  const b = new Uint8Array(buf), dv = new DataView(b.buffer); const out = {};
  let fim = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
  if (fim < 0) throw new Error('Arquivo .xlsx inválido.');
  let p = dv.getUint32(fim + 16, true); const n = dv.getUint16(fim + 10, true);
  for (let k = 0; k < n; k++) {
    const metodo = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const nome = dec.decode(b.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (!/^xl\/(worksheets\/sheet\d+\.xml|sharedStrings\.xml|workbook\.xml)$/.test(nome)) continue;
    const ln = dv.getUint16(lo + 26, true), le = dv.getUint16(lo + 28, true), ini = lo + 30 + ln + le, cru = b.subarray(ini, ini + csz);
    out[nome] = dec.decode(metodo === 0 ? cru : await inflar(cru));
  }
  return out;
}
const ent = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&');
/** Lê a 1ª aba (ou a pedida) de um .xlsx e devolve matriz de linhas (texto/número). */
export async function lerXlsx(buf, aba = 1) {
  const z = await lerZip(buf);
  const ss = []; if (z['xl/sharedStrings.xml']) for (const m of z['xl/sharedStrings.xml'].matchAll(/<si>([\s\S]*?)<\/si>/g)) ss.push(ent([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')));
  const xml = z[`xl/worksheets/sheet${aba}.xml`]; if (!xml) throw new Error('Aba não encontrada.');
  const linhas = [];
  for (const rm of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const r = [];
    for (const cm of rm[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const at = cm[1], ref = /r="([A-Z]+)\d+"/.exec(at)?.[1] || 'A'; let ci = 0; for (const ch of ref) ci = ci * 26 + ch.charCodeAt(0) - 64; ci--;
      const t = /t="(\w+)"/.exec(at)?.[1], inner = cm[2] || ''; let v = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
      if (t === 's') v = ss[+v]; else if (t === 'inlineStr') v = ent([...inner.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join('')); else if (v != null) v = ent(v);
      r[ci] = v ?? '';
    }
    for (let i = 0; i < r.length; i++) r[i] ??= '';
    linhas.push(r);
  }
  return linhas;
}
