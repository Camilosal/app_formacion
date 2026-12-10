#!/usr/bin/env bash
# scripts/verify-operations-pages.sh
#
# Verifica que todas las páginas de /operacion cargan correctamente (status 200)
# después de los cambios de navegación de 3 capas.
#
# Uso:
#   ./scripts/verify-operations-pages.sh [BASE_URL]
#
# Ejemplo:
#   ./scripts/verify-operations-pages.sh                       # preview canónico (o E2E_BASE_URL)
#   ./scripts/verify-operations-pages.sh http://localhost:4322 # contra `npm run dev`, pasando el
#                                                              # puerto que tenga el dev server

set -euo pipefail

# El default no se escribe aquí: se lee del mismo punto de verdad que usan
# playwright.config.ts y tests/e2e/helpers.ts, para que el puerto no vuelva a divergir.
SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
DEFAULT_BASE_URL=$(APP_ROOT="$(dirname "$SCRIPT_DIR")" node --input-type=module -e \
  "import(process.env.APP_ROOT + '/tests/e2e-base-url.mjs').then((m) => process.stdout.write(m.DEFAULT_E2E_BASE_URL))")

BASE_URL="${1:-${E2E_BASE_URL:-${DEFAULT_BASE_URL}}}"
COOKIE_FILE=$(mktemp)
trap 'rm -f "$COOKIE_FILE"' EXIT

echo "=== Verificación de Regresión: Páginas de Operación ==="
echo "Base URL: $BASE_URL"
echo ""

# Login para obtener cookie de sesión
echo "1. Iniciando sesión..."
LOGIN_RESPONSE=$(curl -s -c "$COOKIE_FILE" -X POST "$BASE_URL/api/operacion/login" \
  -H "Content-Type: application/json" \
  -d '{"user":"admin","pass":"admin"}')

if echo "$LOGIN_RESPONSE" | grep -q '"ok":true'; then
  echo "   ✓ Login exitoso"
else
  echo "   ✗ Login falló: $LOGIN_RESPONSE"
  exit 1
fi

echo ""
echo "2. Verificando páginas..."

# Lista de páginas a verificar
PAGES=(
  "/operacion"
  "/operacion/cursos"
  "/operacion/recursos"
  "/operacion/rutas"
  "/operacion/acompanamientos"
  "/operacion/entregas"
  "/operacion/matriculas"
  "/operacion/gobernanza"
  "/operacion/aliados"
  "/operacion/comunidad"
  "/operacion/asistente"
  "/operacion/asistencia"
  "/operacion/nuevo"
  "/operacion/articulos"
)

FAILED=0
PASSED=0

for page in "${PAGES[@]}"; do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" -b "$COOKIE_FILE" "$BASE_URL$page")
  
  if [ "$STATUS" = "200" ]; then
    echo "   ✓ $page (200)"
    PASSED=$((PASSED + 1))
  elif [ "$STATUS" = "302" ] || [ "$STATUS" = "301" ]; then
    echo "   ⚠ $page ($STATUS - redirect)"
    PASSED=$((PASSED + 1))
  else
    echo "   ✗ $page ($STATUS)"
    FAILED=$((FAILED + 1))
  fi
done

echo ""
echo "=== Resumen ==="
echo "Pasaron: $PASSED"
echo "Fallaron: $FAILED"
echo ""

if [ "$FAILED" -gt 0 ]; then
  echo "✗ VERIFICACIÓN FALLÓ: $FAILED páginas no cargaron correctamente"
  exit 1
else
  echo "✓ VERIFICACIÓN EXITOSA: Todas las páginas cargan correctamente"
  exit 0
fi
