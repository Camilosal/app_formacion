#!/usr/bin/env python3
"""Compara metadatos instalados con lockfiles; no verifica integridad de contenidos."""
import json
from pathlib import Path

formacion = Path(__file__).resolve().parents[3]
reservas = formacion.parent / 'app_reservas'
failed = False
for name, root in [('Formación Astro', formacion), ('Reservas Astro', reservas), ('Reservas Strapi', reservas / 'strapi')]:
    lock = json.loads((root / 'package-lock.json').read_text())['packages']
    installed = json.loads((root / 'node_modules/.package-lock.json').read_text())['packages']
    extra = set(installed) - set(lock)
    missing = set(lock) - set(installed) - {''}
    missing_required = {key for key in missing if not lock[key].get('optional', False)}
    mismatch = {key for key in set(lock) & set(installed)
                if any(lock[key].get(field) != installed[key].get(field) for field in ('version', 'integrity'))}
    invalid_manifests = 0
    for key, metadata in installed.items():
        manifest = root / key / 'package.json'
        try:
            actual = json.loads(manifest.read_text())
            if metadata.get('version') and metadata['version'] != actual.get('version'):
                invalid_manifests += 1
        except (OSError, ValueError):
            invalid_manifests += 1
    print(f'{name}: instalados={len(installed)}, adicionales_no_lock={len(extra)}, '
          f'faltantes_opcionales={len(missing)-len(missing_required)}, faltantes_obligatorios={len(missing_required)}, '
          f'metadatos_distintos={len(mismatch)}, manifiestos_invalidos={invalid_manifests}')
    failed |= bool(extra or missing_required or mismatch or invalid_manifests)
print('Alcance: comparación de metadatos; no recalcula hashes ni prueba instalación limpia o procedencia de imagen.')
raise SystemExit(1 if failed else 0)
