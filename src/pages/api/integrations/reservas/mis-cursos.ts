import type { APIRoute } from 'astro';
import { verifyCanonicalRequest } from '../../../../lib/hmac.mjs';
import { strapiFetch } from '../../../../lib/strapi';
import { resolveProgramaCategoria, resolveProgramaCover } from '../../../../lib/tema-marca';
import { NOMBRE_PRODUCTO } from '../../../../lib/marca-producto.mjs';

export const GET: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  const url = new URL(request.url);
  const pathAndQuery = `${url.pathname}${url.search}`;
  const secret = (process.env.FORMACION_RESERVAS_HMAC_SECRET || '').trim();

  const authCheck = verifyCanonicalRequest({
    secret,
    timestampHeader: request.headers.get('x-formacion-timestamp') || request.headers.get('x-timestamp'),
    signatureHeader: request.headers.get('x-formacion-signature') || request.headers.get('x-signature'),
    method: request.method,
    pathAndQuery,
    rawBody: '',
  });

  if (!authCheck.ok) {
    return json({ ok: false, error: authCheck.reason || 'unauthorized' }, 401);
  }

  const email = (url.searchParams.get('email') || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, error: 'email inválido' }, 400);
  }

  try {
    const [estRes, progRes] = await Promise.all([
      strapiFetch<Record<string, any>>('estudiantes', {
        filters: { email: { $eqi: email } },
        pagination: { pageSize: 1 },
      }),
      strapiFetch<Record<string, any>>('programas', {
        status: 'published',
        populate: ['marca', 'portada'],
        sort: ['titulo:asc'],
        pagination: { pageSize: 12 },
      }),
    ]);

    const estudiante = estRes.data?.[0] || null;
    let matriculasRaw: any[] = [];

    if (estudiante?.documentId) {
      const mRes = await strapiFetch<Record<string, any>>('matriculas', {
        filters: { estudiante: { documentId: { $eq: estudiante.documentId } } },
        populate: {
          programa: {
            populate: {
              marca: true,
              portada: true,
              modulos: {
                sort: ['orden:asc'],
                populate: {
                  lecciones: { sort: ['orden:asc'], fields: ['slug', 'titulo', 'orden'] },
                },
              },
            },
          },
          edicion: true,
          certificado: true,
        },
        sort: ['createdAt:desc'],
        pagination: { pageSize: 50 },
      });
      matriculasRaw = mRes.data || [];
    }

    const matriculas = matriculasRaw
      .filter((m) => m?.programa?.slug)
      .map((m) => {
        const prog = m.programa;
        const cat = resolveProgramaCategoria(prog);
        const firstLesson =
          prog.modulos?.flatMap((mod: any) => mod.lecciones || [])?.[0] || null;

        return {
          matriculaCodigo: m.codigo,
          estado: m.estado || 'activa',
          origenActivacion: m.origen_activacion || null,
          progresoPct: Number(m.progreso_pct ?? 0),
          qrToken: m.qr_token || null,
          asistenciaConfirmadaAt: m.asistencia_confirmada_at || null,
          programa: {
            slug: prog.slug,
            titulo: prog.titulo,
            subtitulo: prog.subtitulo || null,
            modalidad: prog.modalidad,
            nivel: prog.nivel || 'todos',
            horasCertificadas: prog.horas_certificadas ?? null,
            certificable: Boolean(prog.certificable),
            marcaNombre: prog.marca?.nombre || NOMBRE_PRODUCTO,
            portadaUrl: resolveProgramaCover(prog),
            categoria: {
              slug: cat.slug,
              nombre: cat.nombre,
              nombreCorto: cat.nombreCorto,
              icono: cat.icono,
            },
            firstLessonSlug: firstLesson?.slug || null,
            firstLessonTitulo: firstLesson?.titulo || null,
          },
          edicion: m.edicion
            ? {
                codigo: m.edicion.codigo,
                titulo: m.edicion.titulo || null,
                horarioTexto: m.edicion.horario_texto || null,
                ubicacion: m.edicion.ubicacion_o_url || null,
              }
            : null,
          certificado: m.certificado
            ? {
                codigoVerificacion: m.certificado.codigo_verificacion,
                emitidoAt: m.certificado.emitido_at || null,
              }
            : null,
        };
      });

    const recomendados = (progRes.data || []).slice(0, 12).map((p: any) => {
      const cat = resolveProgramaCategoria(p);
      return {
        slug: p.slug,
        titulo: p.titulo,
        descripcionCorta: p.descripcion_corta || null,
        modalidad: p.modalidad,
        requierePago: Boolean(p.requiere_pago),
        precioCop: p.precio_cop ?? null,
        marcaNombre: p.marca?.nombre || NOMBRE_PRODUCTO,
        portadaUrl: resolveProgramaCover(p),
        categoria: {
          slug: cat.slug,
          nombre: cat.nombre,
          nombreCorto: cat.nombreCorto,
          icono: cat.icono,
        },
      };
    });

    return json({ ok: true, matriculas, recomendados });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando cursos' }, 500);
  }
};
