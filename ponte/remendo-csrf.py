#!/usr/bin/env python3
# Remendo 2 da ponte do BI: o pedido da permissao do painel (guest_token) passa a enviar o token CSRF e o cookie que o Superset exige.
# Sem segredos. Copia de seguranca antes. Uso: python3 remendo-csrf.py /caminho/ponte.py
import sys, re, shutil, time
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
if "def http_json_csrf(" in s:
    print("JA APLICADO (nada alterado)"); sys.exit(0)
pad = re.compile(r'http_json\(\s*"POST",\s*cfg\("SUPERSET_URL",\s*"http://superset:8088"\)\s*\+\s*"/api/v1/security/guest_token/"')
if len(pad.findall(s)) != 1 or s.count("def bi_token(") != 1:
    print("ERRO: trecho esperado nao encontrado; NADA foi alterado"); sys.exit(1)
nova = '''def http_json_csrf(metodo, url, corpo, cab):
    """Como http_json, mas busca antes o token CSRF (e o cookie de sessao) que o Superset exige em POST."""
    import json as _j, urllib.request as _ur, urllib.error as _ue, http.cookiejar as _cj
    base = url.split("/api/")[0]
    op = _ur.build_opener(_ur.HTTPCookieProcessor(_cj.CookieJar()))
    h = dict(cab or {}); h["Referer"] = base + "/"
    try:
        with op.open(_ur.Request(base + "/api/v1/security/csrf_token/", headers=h), timeout=20) as r:
            h["X-CSRFToken"] = _j.loads(r.read())["result"]
        h["Content-Type"] = "application/json"
        rq = _ur.Request(url, data=_j.dumps(corpo).encode("utf-8"), headers=h, method=metodo)
        with op.open(rq, timeout=20) as r:
            return r.status, _j.loads(r.read() or b"{}")
    except _ue.HTTPError as e:
        try: return e.code, _j.loads(e.read())
        except Exception: return e.code, {}
    except Exception as e:
        return 0, {"erro": str(e)[:120]}


'''
bk = p + ".bak-csrf-" + time.strftime("%Y%m%d%H%M%S")
shutil.copy2(p, bk)
s = pad.sub(lambda m: m.group(0).replace("http_json(", "http_json_csrf(", 1), s, count=1)
s = s.replace("def bi_token(", nova + "def bi_token(", 1)
compile(s, p, "exec")
open(p, "w", encoding="utf-8").write(s)
print("OK. Copia de seguranca:", bk)
