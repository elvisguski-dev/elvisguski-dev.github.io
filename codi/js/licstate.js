import * as db from './db.js';
import { validarChave, calcularStatus, LicencaErro } from './license.js';
import { PUBLIC_KEY_HEX } from './pubkey.js';
const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

function idInstalacao() {
  let id = null; try { id = localStorage.getItem('codi_id'); } catch {}
  return id;
}
export async function garantirId() {
  let id = (await db.cfg('instalacaoId')) || idInstalacao();
  if (!id) { const b = crypto.getRandomValues(new Uint8Array(6)); id = [...b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase(); id = `${id.slice(0, 4)}-${id.slice(4, 8)}-${id.slice(8)}`; }
  await db.cfg('instalacaoId', id); try { localStorage.setItem('codi_id', id); } catch {}
  return id;
}
const parse = (s) => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

/** Le o banco e devolve o estado da licenca. Tambem registra inicio do teste e ultimo uso. */
export async function carregarLicenca(agora = new Date()) {
  const id = await garantirId();
  // inicio do teste guardado em 3 lugares (banco, localStorage, cookie); vale o MAIS ANTIGO, entao apagar so um deles nao reinicia o teste
  const ck = (document.cookie.match(/(?:^|; )codi_ini=([\d-]+)/) || [])[1];
  let ls = null; try { ls = localStorage.getItem('codi_ini'); } catch {}
  const cand = [await db.cfg('inicioTeste'), ls, ck].filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x || '')).sort();
  const ini = cand[0] || hojeISO();
  await db.cfg('inicioTeste', ini); try { localStorage.setItem('codi_ini', ini); } catch {}
  document.cookie = `codi_ini=${ini}; max-age=63072000; path=/; SameSite=Strict; Secure`;
  const chaves = (await db.cfg('chaves')) || [];
  const infos = [];
  for (const c of chaves) { try { infos.push(await validarChave(c, { maquina: id })); } catch { /* chave estragada: ignora */ } }
  let ultimo = await db.cfg('ultimoUso'); try { ultimo = ultimo || localStorage.getItem('codi_uso'); } catch {}
  const st = calcularStatus({ infos, inicioTeste: parse(ini), ultimoUso: parse(ultimo), hoje: agora });
  if (st.estado !== 'relogio') { const h = hojeISO(); if (!ultimo || h > ultimo) { await db.cfg('ultimoUso', h); try { localStorage.setItem('codi_uso', h); } catch {} } }
  return { ...st, id, chaves: chaves.length };
}
export async function ativarChave(texto) {
  const id = await garantirId();
  const info = await validarChave(texto, { maquina: id });
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  if (info.fim < hoje) throw new LicencaErro('Esta chave já venceu em ' + info.fim.toLocaleDateString('pt-BR') + '.');
  const chaves = (await db.cfg('chaves')) || [];
  const norm = texto.replace(/\s/g, '').toUpperCase();
  if (!chaves.includes(norm)) chaves.push(norm);
  await db.cfg('chaves', chaves);
  return carregarLicenca();
}
export { PUBLIC_KEY_HEX };
