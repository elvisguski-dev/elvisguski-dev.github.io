#!/usr/bin/env python3
# Remendo do BI da ponte (SIGEN): o login passa a ser conferido perguntando ao proprio Supabase.
# Sem segredos. Faz copia de seguranca antes de mexer. Uso: python3 remendo-bi.py /caminho/ponte.py
import sys, shutil, time
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
if "def jwt_supabase(" in s:
    print("JA APLICADO (nada alterado)"); sys.exit(0)
velho = 'd = jwt_hs256(jwt, cfg("SUPABASE_JWT_SECRET"))'
if s.count(velho) != 1 or s.count("def bi_token(corpo):") != 1:
    print("ERRO: trecho esperado nao encontrado; NADA foi alterado"); sys.exit(1)
nova = '''def jwt_supabase(token):
    """Confere o login perguntando ao proprio Supabase."""
    import re as _re, json as _json, urllib.request as _ur
    if not _re.fullmatch(r"[A-Za-z0-9_\\-]+\\.[A-Za-z0-9_\\-]+\\.[A-Za-z0-9_\\-]+", token or ""):
        raise ValueError("Sessão inválida. Entre de novo no SIGEN.")
    req = _ur.Request(cfg("SUPABASE_URL").rstrip("/") + "/auth/v1/user", headers={"Authorization": "Bearer " + token, "apikey": cfg("SUPABASE_ANON_KEY")})
    try:
        with _ur.urlopen(req, timeout=15) as r:
            u = _json.loads(r.read())
    except Exception:
        raise ValueError("Sessão inválida. Entre de novo no SIGEN.")
    if not isinstance(u, dict) or not u.get("id"):
        raise ValueError("Sessão inválida. Entre de novo no SIGEN.")
    return {"sub": u["id"]}


'''
bk = p + ".bak-bi-" + time.strftime("%Y%m%d%H%M%S")
shutil.copy2(p, bk)
s = s.replace("def bi_token(corpo):", nova + "def bi_token(corpo):", 1).replace(velho, "d = jwt_supabase(jwt)", 1)
compile(s, p, "exec")
open(p, "w", encoding="utf-8").write(s)
print("OK. Copia de seguranca:", bk)
