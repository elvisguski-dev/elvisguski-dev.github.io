// Travas do CODI: (1) so roda nos enderecos oficiais; (2) licenca vencida = bloqueio total.
// Atencao: um programa que roda no navegador nunca e 100% a prova de adulteracao; estas travas barram copia casual e uso sem licenca.
import { DOMINIOS_OK, CONTATO_WHATSAPP } from './pubkey.js';

export function dominioOficial(host = location.hostname) {
  if (host === 'localhost' || host === '127.0.0.1' || host === '') return true;
  return DOMINIOS_OK.includes(host);
}
export function telaCopiaNaoAutorizada() {
  const wa = `https://wa.me/${CONTATO_WHATSAPP}?text=${encodeURIComponent('Olá! Quero a versão oficial do CODI.')}`;
  document.body.innerHTML = `<div style="max-width:460px;margin:12vh auto;padding:24px;font-family:system-ui,sans-serif;text-align:center"><h2>Cópia não autorizada</h2><p style="margin:12px 0;color:#555">Este programa só funciona no endereço oficial. Para usar o CODI, fale com o vendedor.</p><a href="${wa}" style="display:inline-block;background:#25d366;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700">Falar no WhatsApp</a></div>`;
}
