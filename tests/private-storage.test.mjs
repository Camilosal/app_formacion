import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  readPrivateFileSafe,
  resolvePrivateFilePath,
  writePrivateEvidenciaFile,
  writePrivateResourceFile,
} from '../src/lib/private-storage.mjs';

test('private-storage escribe, lee con sha256/MIME y bloquea path traversal o symlinks', async () => {
  const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), 'frm-priv-test-'));
  try {
    const resSaved = await writePrivateResourceFile({
      baseDir: tmpBase,
      recursoSlug: 'ep-guia-acabados-barnizado',
      semver: '1.0.0',
      originalName: 'Guia Acabados (V1).pdf',
      buffer: Buffer.from('%PDF-1.4 test payload', 'utf8'),
    });

    assert.match(resSaved.rutaPrivada, /^recursos\/ep-guia-acabados-barnizado\/1\.0\.0\/[a-f0-9-]+-Guia_Acabados_V1_.pdf$/);
    assert.equal(resSaved.mimeType, 'application/pdf');
    assert.equal(resSaved.sha256.length, 64);

    const readOk = await readPrivateFileSafe(tmpBase, resSaved.rutaPrivada);
    assert.equal(readOk.ok, true);
    assert.equal(readOk.status, 200);
    assert.equal(readOk.mimeType, 'application/pdf');
    assert.equal(readOk.buffer.toString('utf8'), '%PDF-1.4 test payload');

    const evSaved = await writePrivateEvidenciaFile({
      baseDir: tmpBase,
      subjectKey: 'sub_abc_123',
      entregaId: 'ent_xyz_456',
      originalName: 'evidencia campo.png',
      buffer: Buffer.from([137, 80, 78, 71]),
    });
    assert.match(evSaved.rutaPrivada, /^evidencias\/sub_abc_123\/ent_xyz_456\/[a-f0-9-]+-evidencia_campo.png$/);
    assert.equal(evSaved.mimeType, 'image/png');

    for (const badPath of ['../etc/passwd', 'recursos/../../secret', '/etc/passwd', 'recursos\\evil.pdf', 'recursos/a\0b.pdf', '']) {
      const resolved = resolvePrivateFilePath(tmpBase, badPath);
      assert.equal(resolved.ok, false, `Debe rechazar ruta: ${badPath}`);
      assert.equal(resolved.status, 403);
      const readBad = await readPrivateFileSafe(tmpBase, badPath);
      assert.equal(readBad.ok, false);
      assert.equal(readBad.status, 403);
    }

    const missing = await readPrivateFileSafe(tmpBase, 'recursos/no-existe/1.0.0/archivo.pdf');
    assert.equal(missing.ok, false);
    assert.equal(missing.status, 404);

    const outsideFile = path.join(os.tmpdir(), `outside-${Date.now()}.txt`);
    await fs.writeFile(outsideFile, 'secreto fuera del directorio', 'utf8');
    const symlinkPath = path.join(tmpBase, 'recursos', 'escape.txt');
    await fs.symlink(outsideFile, symlinkPath);
    const readSymlink = await readPrivateFileSafe(tmpBase, 'recursos/escape.txt');
    assert.equal(readSymlink.ok, false);
    assert.equal(readSymlink.status, 403);
    await fs.rm(outsideFile, { force: true });
  } finally {
    await fs.rm(tmpBase, { recursive: true, force: true });
  }
});
