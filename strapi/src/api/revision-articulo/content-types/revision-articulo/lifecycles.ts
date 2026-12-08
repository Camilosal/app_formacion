import { extractRelationDocumentId, throwValidation } from '../../../../utils/kh-lifecycles';
import {
  sellarRevision, verificarSelloRevision, revisionAfirmaSellada,
} from '../../../../lib/kh13-digest';

const UID = 'api::revision-articulo.revision-articulo';
const ARTICULO_UID = 'api::articulo-editorial.articulo-editorial';

/**
 * Claves que una revisión inmutable (publicada, o aprobada con digest) sí puede mutar:
 * estado de workflow y metadatos de transición. El contenido (numero, titulo, resumen,
 * cuerpo, fuentes_json, digest, autor, articulo) permanece inmutable; cualquier clave
 * desconocida se rechaza (falla cerrado).
 */
const CLAVES_MUTABLES_EN_INMUTABLE = [
  'es_vigente',
  'estado',
  'lock_version',
  'motivo',
  'aprobador',
  'publicada_at',
];

/** Claves de contenido que alteran el sello si se escriben sobre una fila sellada. */
const CLAVES_DE_CONTENIDO = ['numero', 'titulo', 'resumen', 'cuerpo', 'fuentes_json'];

async function loadCurrent(event: any) {
  if (!event.params?.where) return null;
  return strapi.db.query(UID).findOne({ where: event.params.where, populate: ['articulo'] });
}

function isInmutable(row: any) {
  if (!row) return false;
  const estado = String(row.estado || '').toLowerCase();
  if (estado === 'publicada') return true;
  if (estado === 'aprobada' && String(row.digest || '').trim()) return true;
  return false;
}

/**
 * Resuelve el documentId del artículo desde la relación, desde el campo denormalizado
 * o desde la fila actual, igual que version-recurso. Devuelve null si no se puede determinar.
 */
async function resolveArticuloDocumentId(data: any, current: any): Promise<string | null> {
  const fromRelation = await extractRelationDocumentId(strapi, ARTICULO_UID, data?.articulo);
  if (fromRelation) return fromRelation;
  const fromField = typeof data?.articulo_document_id === 'string' ? data.articulo_document_id.trim() : '';
  if (fromField) return fromField;
  const currentField = typeof current?.articulo_document_id === 'string' ? current.articulo_document_id.trim() : '';
  if (currentField) return currentField;
  const fromCurrentRelation = await extractRelationDocumentId(strapi, ARTICULO_UID, current?.articulo);
  return fromCurrentRelation || null;
}

/**
 * Invariante "única vigente por artículo". Falla cerrado: si el artículo no se puede
 * resolver, no se permite marcar la revisión como vigente.
 */
async function assertUnicaVigente(articuloDocumentId: string | null, currentDocId: string | null) {
  if (!articuloDocumentId) {
    throwValidation('No se puede marcar una revisión como vigente sin artículo asociado.');
  }
  const otras = await strapi.db.query(UID).findMany({
    where: { articulo_document_id: articuloDocumentId, es_vigente: true },
    select: ['id', 'documentId'],
    limit: 2,
  });
  const conflicto = otras.find((row: any) => !currentDocId || row.documentId !== currentDocId);
  if (conflicto) throwValidation('Ya existe una revisión vigente para este artículo.');
}

/**
 * Unicidad (articulo, numero) — spec §2.2. Mismo criterio del precedente `version-recurso`
 * con `semver`: se compara por el documentId resuelto (relación o campo denormalizado), de
 * modo que una creación por relación o por `articulo_document_id` cae en la misma serie.
 * Falla cerrado si el artículo no se puede resolver y se pretende fijar un numero.
 */
async function assertNumeroUnico(articuloDocumentId: string | null, numero: unknown, currentDocId: string | null) {
  const n = Number(numero);
  if (!Number.isInteger(n)) return; // el schema exige el entero; aquí solo se protege la serie
  if (!articuloDocumentId) {
    throwValidation('No se puede fijar el numero de una revisión sin artículo asociado (unique (articulo, numero)).');
  }
  const repetidas = await strapi.db.query(UID).findMany({
    where: { articulo_document_id: articuloDocumentId, numero: n },
    select: ['id', 'documentId'],
    limit: 2,
  });
  if (repetidas.some((row: any) => !currentDocId || row.documentId !== currentDocId)) {
    throwValidation(`Ya existe la revisión ${n} para el artículo ${articuloDocumentId} (unique (articulo, numero)).`);
  }
}

export default {
  async beforeCreate(event: any) {
    const data = event.params?.data || {};
    if (!String(data.autor || '').trim()) throwValidation('revision-articulo requiere autor.');
    const articuloDocumentId = await resolveArticuloDocumentId(data, null);
    if (articuloDocumentId && !data.articulo_document_id) data.articulo_document_id = articuloDocumentId;
    // única vigente por artículo
    if (Boolean(data.es_vigente)) await assertUnicaVigente(articuloDocumentId, null);
    // Unique por (articulo, numero) — spec §2.2: el numero es secuencial por artículo.
    await assertNumeroUnico(articuloDocumentId, data.numero, null);
  },
  async beforeUpdate(event: any) {
    const data = event.params?.data || {};
    const current = await loadCurrent(event);
    // Inmutabilidad estricta: no se editan publicadas ni aprobadas con digest.
    if (isInmutable(current)) {
      const mut = Object.keys(data).some((k) => !CLAVES_MUTABLES_EN_INMUTABLE.includes(k));
      if (mut) throwValidation('Las revisiones publicadas/aprobadas con digest son inmutables.');
    }
    // VE-03 (Task 3 §2): si la fila está sellada y se escriben claves de contenido,
    // recalcular el sello y verificar que coincide. El CMS manda sobre el sello también
    // por el panel de administración y por strapi.db.query() (los lifecycles corren en
    // la capa de base de datos).
    if (current && revisionAfirmaSellada(current)) {
      const escribeContenido = Object.keys(data).some((k) => CLAVES_DE_CONTENIDO.includes(k));
      if (escribeContenido) {
        const filaCombinada = { ...current, ...data };
        const claveArticulo = current.articulo?.clave || current.articulo?.attributes?.clave || null;
        try {
          const esperado = sellarRevision(filaCombinada, claveArticulo);
          const almacenado = String(current.digest || '').trim();
          if (esperado !== almacenado) {
            const veredicto = verificarSelloRevision(current, claveArticulo);
            throwValidation(
              `El sello de la revisión no verifica tras escribir contenido (code: ${veredicto.code}). `
              + 'Revise la integridad de la fila antes de modificar contenido.',
            );
          }
        } catch (err: any) {
          if (err?.message?.includes('El sello de la revisión no verifica')) throw err;
          throwValidation(`No se pudo recalcular el sello de la revisión: ${err?.message || 'error'}`);
        }
      }
    }
    const articuloDocumentId = await resolveArticuloDocumentId(data, current);
    const esVigente = data.es_vigente !== undefined ? Boolean(data.es_vigente) : Boolean(current?.es_vigente);
    // única vigente por artículo
    if (esVigente) await assertUnicaVigente(articuloDocumentId, current?.documentId || null);
    // Backfill del campo denormalizado solo en filas mutables (las inmutables no se tocan).
    if (!isInmutable(current) && articuloDocumentId && !data.articulo_document_id) {
      data.articulo_document_id = articuloDocumentId;
    }
  },
  /**
   * Spec §2.2: el lifecycle rechaza también el `delete` de revisiones publicadas
   * (o aprobadas con digest). Corregir = crear la revisión siguiente, nunca borrar historia.
   */
  async beforeDelete(event: any) {
    const current = await loadCurrent(event);
    if (isInmutable(current)) {
      throwValidation(
        'No se puede eliminar una revisión publicada (o aprobada con digest): es inmutable. Cree una revisión nueva con el numero siguiente.',
      );
    }
  },
};
