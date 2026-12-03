import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../lib/auth';
import { parseCourseMarkdown } from '../../../../lib/curso-markdown-importer.mjs';
import { strapiCreate, strapiFetch, strapiFetchOne } from '../../../../lib/strapi';

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function leccionSlugExists(slug: string): Promise<boolean> {
  const [pubRes, draftRes] = await Promise.all([
    strapiFetch<Record<string, any>>('lecciones', {
      status: 'published',
      filters: { slug: { $eq: slug } },
      fields: ['documentId'],
      pagination: { pageSize: 1 },
    }),
    strapiFetch<Record<string, any>>('lecciones', {
      status: 'draft',
      filters: { slug: { $eq: slug } },
      fields: ['documentId'],
      pagination: { pageSize: 1 },
    }),
  ]);
  return Boolean(pubRes.data?.[0] || draftRes.data?.[0]);
}

export const POST: APIRoute = async ({ request }) => {
  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  if (!(await validateAdminSession(adminToken))) {
    return jsonRes({ ok: false, error: 'Unauthorized' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return jsonRes({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const programaDocumentId = String(body.programaDocumentId || '').trim();
  const markdown = String(body.markdown || '');
  const dryRun = Boolean(body.dryRun);

  if (!programaDocumentId) {
    return jsonRes({ ok: false, error: 'programaDocumentId es obligatorio.' }, 400);
  }

  try {
    const draftProg = await strapiFetchOne<Record<string, any>>('programas', programaDocumentId, {
      status: 'draft',
    }).catch(() => null);
    const pubProg = draftProg?.data
      ? null
      : await strapiFetchOne<Record<string, any>>('programas', programaDocumentId, { status: 'published' }).catch(() => null);
    const programa = draftProg?.data || pubProg?.data || null;

    if (!programa) {
      return jsonRes({ ok: false, error: 'Programa no encontrado en Strapi.' }, 404);
    }

    const parsed = parseCourseMarkdown(markdown, programa.slug || '');
    if (!parsed.ok) {
      return jsonRes({ ok: false, error: parsed.error }, 400);
    }

    if (dryRun) {
      return jsonRes({
        ok: true,
        dryRun: true,
        stats: parsed.stats,
        modulos: parsed.modulos,
      });
    }

    const existingMods = await strapiFetch<Record<string, any>>('modulos', {
      status: 'draft',
      filters: { programa: { documentId: { $eq: programaDocumentId } } },
      fields: ['documentId', 'orden'],
      sort: ['orden:desc'],
      pagination: { pageSize: 1 },
    });
    let nextModOrden = Number(existingMods.data?.[0]?.orden || 0) + 1;

    let createdModulos = 0;
    let createdLecciones = 0;
    let createdBloques = 0;

    for (const mod of parsed.modulos) {
      const modCreated = await strapiCreate<Record<string, any>>(
        'modulos',
        {
          titulo: mod.titulo,
          descripcion: mod.descripcion,
          orden: nextModOrden,
          programa: programaDocumentId,
        },
        { status: 'published' },
      );
      nextModOrden += 1;
      createdModulos += 1;

      const modDocId = modCreated.data?.documentId;
      if (!modDocId) continue;

      let nextLecOrden = 1;
      for (const lec of mod.lecciones) {
        let slugCandidate = lec.slug;
        if (await leccionSlugExists(slugCandidate)) {
          slugCandidate = `${slugCandidate}-${Date.now().toString().slice(-4)}-${nextLecOrden}`.slice(0, 110);
        }

        await strapiCreate(
          'lecciones',
          {
            titulo: lec.titulo,
            slug: slugCandidate,
            orden: nextLecOrden,
            duracion_minutos: lec.duracion_minutos,
            nivel_acceso: programa.nivel_acceso || 'L2_intro_gratis',
            es_preview_gratis: lec.es_preview_gratis,
            modulo: modDocId,
            bloques: lec.bloques,
          },
          { status: 'published' },
        );
        nextLecOrden += 1;
        createdLecciones += 1;
        createdBloques += lec.bloques.length;
      }
    }

    return jsonRes({
      ok: true,
      dryRun: false,
      createdModulos,
      createdLecciones,
      createdBloques,
    });
  } catch (err: any) {
    return jsonRes({ ok: false, error: err?.message || 'Error importando curso desde Markdown.' }, 500);
  }
};
