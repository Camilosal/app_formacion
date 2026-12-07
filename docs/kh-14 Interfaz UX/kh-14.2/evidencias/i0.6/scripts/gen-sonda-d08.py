#!/usr/bin/env python3
"""KH-14.2 I0.6 (P3): genera dos variantes del suite de navegador D-08 sobre un mismo fixture,
con el portapapeles deliberadamente lento (600 ms), para comprobar que el verde de la corrección
puede fallar: la variante `pre` (lectura inmediata, código anterior a 4b84d63) debe ir en rojo y
la variante `post` (espera a condición, código actual) debe ir en verde."""
import re
import subprocess
import sys

WT = '/home/ubuntu/negocio/data/app_formacion/.kh1406-wt'
ACTUAL = open(f'{WT}/tests/e2e-portal-ux-playwright.test.mjs').read()
PREFIX = subprocess.run(['git', '-C', WT, 'show', '4b84d63^:tests/e2e-portal-ux-playwright.test.mjs'],
                        capture_output=True, text=True, check=True).stdout

# 1. Retardo determinista del portapapeles, inyectado antes de la navegación a /p/[slug].
RETRASO = (
    "        // sonda I0.6: `writeText` tarda 600 ms en resolver (el caso que la suite original\n"
    "        // solo observaba a veces bajo la carga de `npm test`).\n"
    "        await page.addInitScript(() => {\n"
    "          const c = navigator.clipboard;\n"
    "          if (!c || !c.writeText) return;\n"
    "          const original = c.writeText.bind(c);\n"
    "          c.writeText = (t) => new Promise((res, rej) => setTimeout(() => original(t).then(res, rej), 600));\n"
    "        });\n"
)
marcador = "        // 3. Visitar /p/[slug] y validar UX completa\n"
assert marcador in ACTUAL, 'no se encontró el ancla de navegación'
con_retardo = ACTUAL.replace(marcador, RETRASO + marcador, 1)

# 2. Bloque post-fix (actual) y su equivalente pre-fix, extraído del commit anterior a la corrección.
DEL = r"await page\.click\('#share-modal \[data-share-copy\]'\);(\n.*?)        await page\.keyboard\.press\('Escape'\);"
m_post = re.search(DEL, con_retardo, re.S)
assert m_post, 'no se encontró el bloque de copia post-fix'
cuerpo_post = m_post.group(1)
m_pre = re.search(DEL, PREFIX, re.S)
assert m_pre, 'no se encontró el bloque de copia pre-fix'
cuerpo_pre = m_pre.group(1)

post = con_retardo
pre = con_retardo.replace(cuerpo_post, cuerpo_pre, 1)
assert pre != post, 'la sustitución pre-fix no cambió nada'

open(f'{WT}/tests/kh1406-d08-post.mjs', 'w').write(post)
open(f'{WT}/tests/kh1406-d08-pre.mjs', 'w').write(pre)
print(f"generados: tests/kh1406-d08-pre.mjs ({len(pre)} B) y tests/kh1406-d08-post.mjs ({len(post)} B)")
print("diferencia de bloques:", 'ok' if cuerpo_pre.strip() not in post else 'sospechosa')
sys.exit(0)
