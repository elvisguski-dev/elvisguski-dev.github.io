// Banco local (IndexedDB): tudo fica no aparelho, funciona sem internet.
const NOME = 'guski-inventario', VERSAO = 1;
const LOJAS = { inventarios: 'id', leituras: 'id', catalogo: 'codigo', locais: 'id', config: 'k' };
let _db = null; const memoria = {}; let usaMemoria = false;
function abrir() {
  if (_db) return Promise.resolve(_db);
  return new Promise((ok, falha) => {
    if (!('indexedDB' in globalThis)) { usaMemoria = true; return ok(null); }
    const r = indexedDB.open(NOME, VERSAO);
    r.onupgradeneeded = () => { const d = r.result; for (const [n, k] of Object.entries(LOJAS)) { const s = d.createObjectStore(n, { keyPath: k }); if (n === 'leituras') { s.createIndex('inv', 'inv'); } } };
    r.onsuccess = () => { _db = r.result; ok(_db); };
    r.onerror = () => { usaMemoria = true; ok(null); };
  });
}
const mem = (l) => (memoria[l] ||= new Map());
const req = (r) => new Promise((ok, falha) => { r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
export async function todos(loja) { const d = await abrir(); if (!d) return [...mem(loja).values()]; return req(d.transaction(loja).objectStore(loja).getAll()); }
export async function obter(loja, k) { const d = await abrir(); if (!d) return mem(loja).get(k); return req(d.transaction(loja).objectStore(loja).get(k)); }
export async function gravar(loja, o) { const d = await abrir(); if (!d) { mem(loja).set(o[LOJAS[loja]], o); return o; } await req(d.transaction(loja, 'readwrite').objectStore(loja).put(o)); return o; }
export async function gravarLote(loja, l) { const d = await abrir(); if (!d) { l.forEach((o) => mem(loja).set(o[LOJAS[loja]], o)); return; } await new Promise((ok, falha) => { const t = d.transaction(loja, 'readwrite'); const s = t.objectStore(loja); l.forEach((o) => s.put(o)); t.oncomplete = ok; t.onerror = () => falha(t.error); }); }
export async function apagar(loja, k) { const d = await abrir(); if (!d) { mem(loja).delete(k); return; } await req(d.transaction(loja, 'readwrite').objectStore(loja).delete(k)); }
export async function leiturasDe(inv) { const d = await abrir(); if (!d) return [...mem('leituras').values()].filter((x) => x.inv === inv); return req(d.transaction('leituras').objectStore('leituras').index('inv').getAll(inv)); }
export async function apagarLeiturasDe(inv) { for (const l of await leiturasDe(inv)) await apagar('leituras', l.id); }
export async function limparTudo() { for (const l of Object.keys(LOJAS)) for (const o of await todos(l)) await apagar(l, o[LOJAS[l]]); }
export async function cfg(k, v) { if (v === undefined) return (await obter('config', k))?.v; await gravar('config', { k, v }); return v; }
