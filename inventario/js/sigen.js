// Conexão opcional com o SIGEN: entra com o seu usuário do SIGEN (digitado aqui, nunca guardado) e envia a contagem como "coleta".
const URL0 = 'https://qevboeesqnsuqvyecdxl.supabase.co';
const ANON0 = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFldmJvZWVzcW5zdXF2eWVjZHhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4MzcyMTcsImV4cCI6MjExMTQxMzIxN30';
let s = null;
export const conectado = () => !!s;
export const sair = () => { s = null; };
async function req(base, anon, caminho, o = {}) {
  const r = await fetch(base.replace(/\/$/, '') + caminho, { method: o.m || 'GET', headers: { apikey: anon, Authorization: 'Bearer ' + (s?.token || anon), 'Content-Type': 'application/json' }, body: o.b ? JSON.stringify(o.b) : undefined });
  const t = await r.text(); let j; try { j = t ? JSON.parse(t) : null; } catch { j = t; }
  if (!r.ok) throw new Error((j && (j.msg || j.message || j.error_description || j.error)) || 'Erro ' + r.status);
  return j;
}
export async function entrar(email, senha, base = URL0, anon = ANON0) {
  const j = await req(base, anon, '/auth/v1/token?grant_type=password', { m: 'POST', b: { email, password: senha } });
  s = { token: j.access_token, uid: j.user.id, base, anon };
  const ms = await req(base, anon, `/rest/v1/membros?select=empresa_id&user_id=eq.${s.uid}&ativo=eq.true`);
  if (!ms.length) throw new Error('Este usuário não pertence a nenhuma empresa no SIGEN.');
  s.emp = ms[0].empresa_id;
  s.deps = await req(base, anon, `/rest/v1/depositos?select=id,nome&empresa_id=eq.${s.emp}&ativo=eq.true&order=nome`);
  return s.deps;
}
export async function enviar({ id, tipo, titulo, resp, dep, itens }) {
  const rpc = (n, b) => req(s.base, s.anon, '/rest/v1/rpc/' + n, { m: 'POST', b });
  await rpc('coleta_criar', { p_emp: s.emp, p_id: id, p_tipo: tipo, p_titulo: titulo, p_resp: resp || null, p_dep: dep || null, p_dest: null, p_emails: null, p_obs: 'Enviado pelo Guski Inventário' });
  for (let i = 0; i < itens.length; i += 500) await rpc('coleta_itens_enviar', { p_coleta: id, p_itens: itens.slice(i, i + 500) });
  return rpc('coleta_finalizar', { p_id: id, p_emails: null });
}
