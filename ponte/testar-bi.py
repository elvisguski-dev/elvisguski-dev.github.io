# Teste do BI: repete o pedido que a ponte faz ao Superset e mostra o motivo se falhar. Nao imprime segredos nem tokens.
import os, json, urllib.request as u, urllib.error as e, http.cookiejar as cj
b = os.environ["SUPERSET_URL"].rstrip("/")
op = u.build_opener(u.HTTPCookieProcessor(cj.CookieJar()))
def go(p, d, h=None):
    h = dict(h or {})
    if "Authorization" in h:
        h["Referer"] = b + "/"
        h["X-CSRFToken"] = json.loads(op.open(u.Request(b + "/api/v1/security/csrf_token/", headers=h), timeout=20).read())["result"]
    r = u.Request(b + p, data=json.dumps(d).encode(), headers=dict({"Content-Type": "application/json"}, **h))
    try:
        x = op.open(r, timeout=20); return x.status, x.read().decode()
    except e.HTTPError as z:
        return z.code, z.read().decode()
st, t = go("/api/v1/security/login", {"username": os.environ["SUPERSET_ADMIN_USER"], "password": os.environ["SUPERSET_ADMIN_PASS"], "provider": "db", "refresh": False})
print("login:", st)
tok = json.loads(t)["access_token"]
ds = [int(x) for x in os.environ["BI_DATASET_IDS"].split(",") if x.strip().isdigit()]
print("dashboard:", os.environ["BI_DASHBOARD_ID"], "| datasets:", ds)
st, t = go("/api/v1/security/guest_token/", {"user": {"username": "sigen-teste", "first_name": "SIGEN", "last_name": ""},
    "resources": [{"type": "dashboard", "id": os.environ["BI_DASHBOARD_ID"]}],
    "rls": [{"dataset": i, "clause": "empresa_id = '00000000-0000-0000-0000-000000000000'"} for i in ds]}, {"Authorization": "Bearer " + tok})
print("guest_token:", st)
print("resposta:", "token recebido (ok)" if st == 200 else t[:400])
