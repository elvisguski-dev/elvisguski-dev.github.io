#!/usr/bin/env python3
# Grava variaveis no .env do servidor (com copia de seguranca) e garante SUPERSET_URL na ponte (docker-compose.yml).
# Uso (dentro de /home/ubuntu/servidor-online):  python3 definir-env.py NOME=valor [NOME=valor ...]
# Nao imprime valores. Sem segredos neste arquivo.
import sys, re, shutil, time, os
pares = []
for a in sys.argv[1:]:
    if "=" not in a or not re.fullmatch(r"[A-Z][A-Z0-9_]*", a.split("=", 1)[0]):
        print("ERRO: argumento invalido (use NOME=valor, nome em MAIUSCULAS):", a.split("=")[0]); sys.exit(1)
    pares.append(tuple(a.split("=", 1)))
if not pares: print("ERRO: nada para gravar"); sys.exit(1)
ts = time.strftime("%Y%m%d%H%M%S")
shutil.copy2(".env", ".env.bak-bi-" + ts)
linhas = open(".env", encoding="utf-8").read().split("\n")
feitos = []
for nome, valor in pares:
    novo = nome + "=" + valor
    for i, l in enumerate(linhas):
        if l.startswith(nome + "="):
            linhas[i] = novo; break
    else:
        while linhas and linhas[-1] == "": linhas.pop()
        linhas += [novo, ""]
    feitos.append(nome)
open(".env", "w", encoding="utf-8").write("\n".join(linhas))
os.chmod(".env", 0o600)
print("OK .env atualizado:", ", ".join(feitos), "| copia: .env.bak-bi-" + ts)
c = open("docker-compose.yml", encoding="utf-8").read()
if "SUPERSET_URL:" not in c:
    m = re.search(r"^(\s+)SUPERSET_PUBLICO:.*$", c, re.M)
    if not m: print("AVISO: nao achei SUPERSET_PUBLICO no compose; adicione SUPERSET_URL manualmente"); sys.exit(0)
    shutil.copy2("docker-compose.yml", "docker-compose.yml.bak-bi-" + ts)
    c = c[:m.end()] + "\n" + m.group(1) + "SUPERSET_URL: ${SUPERSET_URL}" + c[m.end():]
    open("docker-compose.yml", "w", encoding="utf-8").write(c)
    print("OK compose: SUPERSET_URL adicionado a ponte | copia: docker-compose.yml.bak-bi-" + ts)
else:
    print("compose ja tem SUPERSET_URL")
