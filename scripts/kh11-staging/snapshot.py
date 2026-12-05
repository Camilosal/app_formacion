#!/usr/bin/env python3
"""Copia archivos de trabajo de Git a un directorio nuevo sin incluir datos privados."""
import os
from pathlib import Path
import shutil
import subprocess
import sys

source = Path(sys.argv[1]).resolve(strict=True)
target = Path(sys.argv[2]).resolve(strict=True)
if target == source or source in target.parents or not str(target).startswith('/tmp/kh11-staging-'):
    raise SystemExit('Destino de staging inválido')

raw = subprocess.check_output(
    ['git', '-C', str(source), 'ls-files', '-z', '--cached', '--others', '--exclude-standard']
)
excluded_parts = {
    '.git', '.qoder', '.astro', '.vite', 'node_modules', 'dist', 'docs',
    'private-files', 'uploads', 'backups', 'coverage',
}
count = 0
for encoded in raw.split(b'\0'):
    if not encoded:
        continue
    name = os.fsdecode(encoded)
    relative = Path(name)
    if relative.is_absolute() or '..' in relative.parts:
        raise SystemExit('Ruta inesperada en Git')
    if any(part in excluded_parts or part.startswith('.env') for part in relative.parts):
        continue
    if relative.suffix.lower() in {'.log', '.dump', '.sqlite', '.sqlite3'}:
        continue
    if relative.parts[:2] == ('scripts', 'kh11-staging'):
        continue
    original = source / relative
    if original.is_symlink():
        raise SystemExit('El snapshot no admite enlaces simbólicos del checkout')
    if not original.is_file():
        continue  # Un archivo versionado borrado no se copia.
    if source not in original.resolve(strict=True).parents:
        raise SystemExit('El snapshot no copia archivos fuera del checkout')
    destination = target / relative
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(original, destination)
    count += 1
print(f'Snapshot de trabajo: {count} archivos; sin archivos .env, uploads ni datos privados')
