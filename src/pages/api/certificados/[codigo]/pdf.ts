import type { APIRoute } from 'astro';
import { buildCertificatePdfBytes } from '../../../../lib/certificados-core.mjs';
import { strapiFetch } from '../../../../lib/strapi';

export const GET: APIRoute = async ({ params }) => {
  const codigo = (params.codigo || '').trim().toUpperCase();
  if (!codigo) {
    return new Response('Código requerido', { status: 400 });
  }

  try {
    const res = await strapiFetch<Record<string, any>>('certificados', {
      filters: { codigo_verificacion: { $eq: codigo } },
      pagination: { pageSize: 1 },
    });
    const cert = res.data[0];
    if (!cert) {
      return new Response('Certificado no encontrado', { status: 404 });
    }
    if (cert.revocado_at) {
      return new Response('Este certificado fue revocado', { status: 410 });
    }

    const appUrl = (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');
    const pdfBytes = await buildCertificatePdfBytes({
      codigo: cert.codigo_verificacion,
      nombreTitular: cert.nombre_titular_snapshot,
      tituloPrograma: cert.titulo_programa_snapshot,
      marcaNombre: cert.marca_snapshot,
      horasCertificadas: cert.horas_certificadas,
      horasDigitalesMinutos: cert.horas_digitales_minutos ?? cert.desglose_horas_json?.digitalMinutes ?? null,
      horasPracticaMinutos: cert.horas_practica_minutos ?? cert.desglose_horas_json?.practiceMinutes ?? null,
      competenciasValidadas: cert.competencias_validadas_json ?? null,
      nivelRubrica: cert.nivel_rubrica_alcanzado ?? null,
      emitidoAt: cert.emitido_at,
      verifyUrl: `${appUrl}/verificar/${cert.codigo_verificacion}`,
    });

    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${cert.codigo_verificacion}.pdf"`,
        'Cache-Control': 'private, max-age=60',
      },
    });
  } catch (err: any) {
    return new Response(err?.message || 'Error generando PDF', { status: 500 });
  }
};
