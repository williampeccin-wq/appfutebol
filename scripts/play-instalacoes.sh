#!/usr/bin/env bash
# Instalações do Convocados no Google Play, lidas do relatório diário que o Play
# grava no Cloud Storage. Passo a passo da configuração: docs/monitor-play-instalacoes.md
#
# Uso: scripts/play-instalacoes.sh [dias]    (padrão: 7)
#
# Lê dois arquivos fora do repositório:
#   ~/.config/convocados/play-relatorios.json   chave da conta de serviço
#   ~/.config/convocados/play-bucket            uma linha: gs://pubsite_prod_rev_...
#
# Usa um CLOUDSDK_CONFIG próprio, então não mexe no login do seu gcloud.
set -euo pipefail

DIAS="${1:-7}"
CONF="$HOME/.config/convocados"
CHAVE="$CONF/play-relatorios.json"
BUCKET_ARQ="$CONF/play-bucket"
PACOTES=(br.app.convocados.android)   # o publicado no Play (o br.app.convocados não tem ficha)

[[ -f "$CHAVE" ]] || { echo "ERRO: falta a chave em $CHAVE (ver docs/monitor-play-instalacoes.md)"; exit 2; }
[[ -f "$BUCKET_ARQ" ]] || { echo "ERRO: falta o endereço do bucket em $BUCKET_ARQ"; exit 2; }
BUCKET="$(tr -d '[:space:]' < "$BUCKET_ARQ")"
BUCKET="${BUCKET%/}"

export CLOUDSDK_CONFIG="$CONF/gcloud"
mkdir -p "$CLOUDSDK_CONFIG"
gcloud auth activate-service-account --key-file="$CHAVE" --quiet >/dev/null 2>&1 \
  || { echo "ERRO: a chave da conta de serviço foi recusada"; exit 3; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

MES_ATUAL="$(date +%Y%m)"
MES_ANTERIOR="$(date -v-1m +%Y%m 2>/dev/null || date -d '1 month ago' +%Y%m)"

ACHOU=0
for pkg in "${PACOTES[@]}"; do
  for mes in "$MES_ANTERIOR" "$MES_ATUAL"; do
    src="$BUCKET/stats/installs/installs_${pkg}_${mes}_overview.csv"
    if gcloud storage cp "$src" "$TMP/${pkg}_${mes}.csv" --quiet >/dev/null 2>"$TMP/err"; then
      ACHOU=1
    elif grep -q '403' "$TMP/err"; then
      # sem storage.objects.list o Google responde 403 também para arquivo que não existe
      [[ "$mes" == "$MES_ANTERIOR" ]] && continue
      echo "SEM ACESSO ao relatório do Play ainda (403). Se o convite no Play Console tem menos de 48h, é propagação; depois disso, confira a permissão de relatórios em massa."; exit 5
    elif ! grep -qiE 'not found|No URLs matched|404' "$TMP/err"; then
      echo "ERRO ao ler $src:"; sed 's/^/  /' "$TMP/err" | head -5; exit 4
    fi
  done
done

[[ "$ACHOU" == 1 ]] || { echo "Nenhum relatório de instalações no bucket ainda (o Play pode levar até 48h depois do convite)."; exit 0; }

python3 -I - "$TMP" "$DIAS" <<'PY'
import csv, glob, io, os, sys
pasta, dias = sys.argv[1], int(sys.argv[2])
linhas = {}
for arq in sorted(glob.glob(os.path.join(pasta, "*.csv"))):
    bruto = open(arq, "rb").read()
    for enc in ("utf-16", "utf-8-sig"):
        try:
            texto = bruto.decode(enc); break
        except UnicodeDecodeError:
            continue
    for r in csv.DictReader(io.StringIO(texto)):
        pkg = r.get("Package Name") or os.path.basename(arq).rsplit("_", 1)[0]
        linhas.setdefault(pkg, {})[r.get("Date")] = r

def n(r, *nomes):
    for k in nomes:
        v = r.get(k)
        if v not in (None, ""):
            try: return int(float(v))
            except ValueError: pass
    return 0

for pkg, por_dia in sorted(linhas.items()):
    datas = sorted(d for d in por_dia if d)[-dias:]
    if not datas: continue
    print(f"{pkg}")
    print("  data        instalou  desinstalou  ativos")
    soma_i = soma_d = 0
    for d in datas:
        r = por_dia[d]
        i = n(r, "Daily User Installs", "Daily Device Installs", "Install events")
        u = n(r, "Daily User Uninstalls", "Daily Device Uninstalls", "Uninstall events")
        a = n(r, "Active Device Installs")
        soma_i += i; soma_d += u
        print(f"  {d}  {i:8d}  {u:11d}  {a:6d}")
    ult = por_dia[datas[-1]]
    # "Total User Installs" vem sempre 0 (o Google parou de preencher); o que vale é "ativos"
    print(f"  soma {len(datas)}d: +{soma_i} / -{soma_d} · aparelhos ativos no último dia: {n(ult, 'Active Device Installs')} · último dia no relatório: {datas[-1]}")
PY
