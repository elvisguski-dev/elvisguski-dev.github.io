// Licenciamento offline do CODI (mesmo formato de chave dos outros programas, assinada com Ed25519).
import { verificar } from './ed25519.js';
import { PUBLIC_KEY_HEX } from './pubkey.js';

export const PREFIXO = 'CODI';
export const APP = 'codi';
export const TESTE_DIAS = 30;      // teste gratis automatico no primeiro uso
export const CARENCIA_DIAS = 3;    // tolerancia depois de vencer
export const AVISO_DIAS = 7;       // avisa a renovacao 7 dias antes
export const PLANOS = {
  teste:      { nome: 'Teste (7 dias)', dias: 7 },
  mensal:     { nome: 'Mensal', dias: 30 },
  trimestral: { nome: 'Trimestral', dias: 90 },
  anual:      { nome: 'Anual', dias: 365 },
  dev:        { nome: 'Desenvolvedor (sem limite)', dias: 36500 },
};

const b32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function unb32(s) {
  let bits = 0, val = 0; const out = [];
  for (const ch of s) {
    const i = b32.indexOf(ch); if (i < 0) throw new Error('char');
    val = (val << 5) | i; bits += 5;
    if (bits >= 8) { bits -= 8; out.push((val >> bits) & 255); }
  }
  return new Uint8Array(out);
}
const hexToBytes = (h) => Uint8Array.from(h.match(/../g) || [], (x) => parseInt(x, 16));
const normMaq = (s) => String(s || '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
const dataISO = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const diffDias = (a, b) => Math.round((a - b) / 86400000);
export class LicencaErro extends Error {}

/** Confere assinatura, programa e (se a chave for presa) o ID da instalacao. */
export async function validarChave(chave, { pk = PUBLIC_KEY_HEX, maquina = '' } = {}) {
  if (!pk) throw new LicencaErro('Este programa ainda não tem a chave pública do vendedor configurada.');
  const s = String(chave || '').replace(/[\s-]/g, '').toUpperCase();
  if (!s.startsWith(PREFIXO)) throw new LicencaErro('Chave inválida: ela deve começar com ' + PREFIXO + '-');
  let dados, sig;
  try {
    const blob = unb32(s.slice(PREFIXO.length));
    const n = (blob[0] << 8) | blob[1];
    dados = blob.subarray(2, 2 + n); sig = blob.subarray(2 + n);
    if (dados.length !== n || sig.length !== 64) throw new Error('len');
  } catch { throw new LicencaErro('Chave inválida: texto incompleto ou com caracteres trocados. Copie a chave inteira.'); }
  if (!(await verificar(sig, dados, hexToBytes(pk)))) throw new LicencaErro('Chave inválida: assinatura não confere.');
  let c;
  try { c = JSON.parse(new TextDecoder().decode(dados)); } catch { throw new LicencaErro('Chave inválida: conteúdo ilegível.'); }
  if (c.a !== APP) throw new LicencaErro('Esta chave é de outro programa. Use a chave do CODI.');
  if (!PLANOS[c.p] || !c.i || !c.f) throw new LicencaErro('Chave inválida: conteúdo ilegível.');
  if (c.m && c.m !== normMaq(maquina)) throw new LicencaErro('Esta chave foi emitida para outra instalação. Envie o ID desta instalação ao vendedor.');
  return { cliente: c.c, plano: c.p, inicio: parseISO(c.i), fim: parseISO(c.f), id: c.n || '', maquina: c.m || '' };
}

/**
 * Estado atual. estados: teste | ativa | carencia | expirada | relogio | semchave
 * infos = chaves ja validadas. 'bloqueado' = modo somente consulta.
 */
export function calcularStatus({ infos = [], inicioTeste = null, ultimoUso = null, hoje = new Date(), pkConfigurada = !!PUBLIC_KEY_HEX } = {}) {
  hoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const base = { estado: '', bloqueado: false, mensagem: '', dias: 0, plano: '', plano_nome: '', cliente: '', fim: '', aviso: false, pkConfigurada };
  if (ultimoUso && diffDias(ultimoUso, hoje) > 1) {
    return { ...base, estado: 'relogio', bloqueado: true, mensagem: 'A data do aparelho está atrasada. Acerte o relógio para continuar.' };
  }
  const ativas = infos.filter((i) => i.inicio <= hoje && hoje <= i.fim);
  if (ativas.length) {
    const atual = ativas.reduce((a, b) => (b.fim > a.fim ? b : a));
    let fim = atual.fim; // chaves seguidas se encadeiam
    for (let mudou = true; mudou;) { mudou = false; for (const i of infos) if (i.fim > fim && i.inicio <= new Date(fim.getTime() + 86400000)) { fim = i.fim; mudou = true; } }
    const dias = diffDias(fim, hoje);
    const nome = PLANOS[atual.plano]?.nome || atual.plano;
    return { ...base, estado: 'ativa', cliente: atual.cliente, plano: atual.plano, plano_nome: nome, fim: dataISO(fim), dias,
      aviso: dias <= AVISO_DIAS, mensagem: `Licença ${nome} ativa até ${fim.toLocaleDateString('pt-BR')}.` };
  }
  const passadas = infos.filter((i) => i.fim < hoje);
  if (passadas.length) {
    const ult = passadas.reduce((a, b) => (b.fim > a.fim ? b : a));
    const dias = diffDias(ult.fim, hoje); const nome = PLANOS[ult.plano]?.nome || ult.plano;
    const b = { ...base, cliente: ult.cliente, plano: ult.plano, plano_nome: nome, fim: dataISO(ult.fim), dias };
    if (-dias <= CARENCIA_DIAS) return { ...b, estado: 'carencia', aviso: true, mensagem: `Licença vencida em ${ult.fim.toLocaleDateString('pt-BR')}. Renove em até ${CARENCIA_DIAS + dias} dia(s) para não bloquear.` };
    return { ...b, estado: 'expirada', bloqueado: true, mensagem: 'Licença vencida. O programa está bloqueado. Seus dados continuam guardados: renove para voltar a usar (ou baixe um backup abaixo).' };
  }
  const ini = inicioTeste ? new Date(inicioTeste.getFullYear(), inicioTeste.getMonth(), inicioTeste.getDate()) : hoje;
  const restam = TESTE_DIAS - diffDias(hoje, ini);
  const fimT = new Date(ini.getTime() + TESTE_DIAS * 86400000);
  if (restam > 0) return { ...base, estado: 'teste', dias: restam, fim: dataISO(fimT), aviso: restam <= 3, plano_nome: 'Teste grátis', mensagem: `Teste grátis: ${restam} dia(s) restante(s).` };
  return { ...base, estado: 'expirada', bloqueado: true, mensagem: 'O teste grátis acabou. O programa está bloqueado. Seus dados continuam guardados: ative uma licença para voltar a usar (ou baixe um backup abaixo).' };
}

export const dataISOFn = dataISO;
