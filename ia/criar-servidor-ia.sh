#!/usr/bin/env bash
# Tenta criar sozinho o servidor da IA (Ampere A1, plano Always Free) na Oracle, repetindo ate haver vaga.
# Rode no "Cloud Shell" da Oracle (icone >_ no topo do console). Nao pede senha nem chave sua; nao grava segredo em lugar nenhum.
# Ajustes opcionais: OCPUS=2 MEM=12 DISCO=60 INTERVALO=180 MAX=480 bash criar-servidor-ia.sh
set -u
NOME="${NOME:-servidor-ia}"; OCPUS="${OCPUS:-2}"; MEM="${MEM:-12}"; DISCO="${DISCO:-60}"; INTERVALO="${INTERVALO:-180}"; MAX="${MAX:-480}"
command -v oci >/dev/null || { echo "ERRO: abra este programa no Cloud Shell da Oracle (icone >_ no topo da tela)."; exit 1; }
# Se o segredo da chave foi colado sem as linhas BEGIN/END, recoloca (a chave em si nao muda).
if [ -n "${OCI_CLI_KEY_CONTENT:-}" ] && ! printf '%s' "$OCI_CLI_KEY_CONTENT" | grep -q 'BEGIN'; then
  OCI_CLI_KEY_CONTENT="-----BEGIN PRIVATE KEY-----
$(printf '%s' "$OCI_CLI_KEY_CONTENT" | tr -d '\r')
-----END PRIVATE KEY-----"; export OCI_CLI_KEY_CONTENT
fi
TEN="${OCI_TENANCY:-$(grep -m1 '^tenancy=' ~/.oci/config 2>/dev/null | cut -d= -f2)}"
[ -n "$TEN" ] || { echo "ERRO: nao achei o identificador da conta (tenancy)."; exit 1; }
diagnostico() {
  K="${OCI_CLI_KEY_CONTENT:-}"
  echo "tamanho do id da conta: ${#TEN}"
  echo "forma da chave: bytes=${#K}"
  echo "  linhas=$(printf '%s\n' "$K" | wc -l)"
  echo "  tem_BEGIN=$(printf '%s' "$K" | grep -c BEGIN) tem_END=$(printf '%s' "$K" | grep -c END) tem_PRIVATE=$(printf '%s' "$K" | grep -c PRIVATE)"
  echo "  com_CR=$(printf '%s' "$K" | tr -cd '\r' | wc -c)"
  oci iam availability-domain list -c "$TEN" 2>&1 | head -c 600
  echo
}
ERR=$(mktemp)
AD=$(oci iam availability-domain list -c "$TEN" --query 'data[0].name' --raw-output 2>"$ERR") || AD=""
SUB=$(oci network subnet list -c "$TEN" --query 'data[?"prohibit-public-ip-on-vnic"==`false`]|[0].id' --raw-output 2>>"$ERR") || SUB=""
IMG=$(oci compute image list -c "$TEN" --operating-system "Canonical Ubuntu" --operating-system-version "22.04" --shape VM.Standard.A1.Flex --sort-by TIMECREATED --sort-order DESC --query 'data[0].id' --raw-output 2>>"$ERR") || IMG=""
for v in AD SUB IMG; do eval "[ -n \"\${$v}\" ] && [ \"\${$v}\" != null ]" || { echo "ERRO: nao consegui descobrir $v. Me mande esta mensagem."; echo "--- motivo (da Oracle) ---"; head -c 700 "$ERR"; echo; echo "--- diagnostico ---"; diagnostico; exit 1; }; done
echo "Dominio: $AD | Maquina: $OCPUS OCPU, $MEM GB, disco $DISCO GB | Nome: $NOME"
mkdir -p ~/.ssh
if [ -n "${SSH_PUBLIC_KEY:-}" ]; then printf '%s\n' "$SSH_PUBLIC_KEY" > ~/.ssh/servidor_ia.pub; CHAVE_SUA=1  # chave publica sua (a privada fica so com voce)
else CHAVE_SUA=0; [ -f ~/.ssh/servidor_ia ] || ssh-keygen -q -t rsa -b 4096 -N "" -f ~/.ssh/servidor_ia -C "$NOME"; fi
[ -s ~/.ssh/servidor_ia.pub ] || { echo "ERRO: nao consegui preparar a chave de acesso."; exit 1; }
for i in $(seq 1 "$MAX"); do
  ja=$(oci compute instance list -c "$TEN" --display-name "$NOME" --query 'data[?"lifecycle-state"!=`TERMINATED`]|length(@)' --raw-output 2>/dev/null || echo 0)
  if [ "${ja:-0}" != "0" ]; then echo "Ja existe um servidor chamado $NOME. Nada a fazer."; exit 0; fi
  out=$(oci compute instance launch --availability-domain "$AD" -c "$TEN" --shape VM.Standard.A1.Flex \
        --shape-config "{\"ocpus\":$OCPUS,\"memoryInGBs\":$MEM}" --image-id "$IMG" --subnet-id "$SUB" --assign-public-ip true \
        --display-name "$NOME" --boot-volume-size-in-gbs "$DISCO" --ssh-authorized-keys-file ~/.ssh/servidor_ia.pub 2>&1); rc=$?
  if [ $rc -eq 0 ]; then
    id=$(printf '%s' "$out" | grep -o 'ocid1\.instance[A-Za-z0-9._-]*' | head -1)
    echo "CRIADO na tentativa $i. Aguardando ligar..."; ip=""
    for k in $(seq 1 30); do sleep 10; ip=$(oci compute instance list-vnics --instance-id "$id" --query 'data[0]."public-ip"' --raw-output 2>/dev/null || true); [ -n "$ip" ] && [ "$ip" != null ] && break; done
    echo "=============================================="; echo "SERVIDOR CRIADO. IP publico: ${ip:-(ainda nao apareceu, veja em Compute > Instances)}"
    [ "$CHAVE_SUA" = 1 ] && echo "Acesso com a SUA chave privada (a que combina com a chave publica cadastrada)." || echo "Chave privada para baixar do Cloud Shell: ~/.ssh/servidor_ia  (menu do Cloud Shell > Download)"; echo "=============================================="; exit 0
  fi
  if printf '%s' "$out" | grep -qiE 'out of (host )?capacity|InternalError|TooManyRequests|LimitExceeded.*capacity|\b500\b|\b429\b'; then
    echo "$(date +%H:%M:%S) tentativa $i: sem vaga ainda. Nova tentativa em ${INTERVALO}s..."; sleep "$INTERVALO"
  else
    echo "ERRO diferente de falta de vaga (parei para nao insistir). Mensagem:"; printf '%s\n' "$out" | head -20; exit 1
  fi
done
echo "Acabaram as $MAX tentativas sem vaga. Rode de novo mais tarde."; exit 2
