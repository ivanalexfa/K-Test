#!/usr/bin/env bash
# run_all.sh <proyecto>: lay -> check_items -> check_proceso -> check_fb -> build_pdf -> build_md, y resumen. Corre los seis aunque haya fallas.
[ -d "$1" ] || { echo "uso: run_all.sh <carpeta-del-proyecto>"; exit 2; }
T="$(cd "$(dirname "$0")" && pwd)"; P="$1"; shift
export PYTHONUTF8=1
if [ -n "${PYTHON:-}" ]; then PY="$PYTHON"
elif python3 -c 'import sys' >/dev/null 2>&1; then PY=python3
else PY=python; fi
declare -A R; LOG=$(mktemp)
for s in lay check_items check_proceso check_fb build_pdf build_md; do
  echo "=== $s"; "$PY" "$T/$s.py" "$P" $([ "$s" = check_fb ] && echo "$@") 2>&1 | tee -a "$LOG"; R[$s]=${PIPESTATUS[0]}
done
echo; echo "================ RESUMEN ($P) ================"
for s in lay check_items check_proceso check_fb build_pdf build_md; do printf '%-12s %s\n' "$s" "$([ "${R[$s]}" = 0 ] && echo OK || echo "FALLÓ (código ${R[$s]})")"; done
grep -E '^FALLAS|^[0-9]+ páginas|^md:|^claves' "$LOG"
rm -f "$LOG"
for s in lay check_items check_proceso check_fb build_pdf build_md; do [ "${R[$s]}" = 0 ] || exit 1; done
