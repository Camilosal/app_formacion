-- Conserva cada práctica original en su lección maestra y retira las fichas duplicadas.
-- Ejecutar con ON_ERROR_STOP tras respaldar la base de Formación.
BEGIN;
CREATE TEMP TABLE consolidation_pairs (legacy_slug text PRIMARY KEY, master_key text UNIQUE NOT NULL) ON COMMIT DROP;
INSERT INTO consolidation_pairs VALUES
('iwg-ruta-manejo-bienestar','RM03.L01'),
('iwg-ruta-nutricion-bodega','RM04.L02'),
('iwg-ruta-sanidad-bioseguridad','RM05.L01'),
('iwg-ruta-produccion-calidad','RM06.L01'),
('iwg-ruta-gestion-economica','RM09.L03'),
('iwg-ruta-comercializacion-red','RM10.L02'),
('iwg-ruta-tecnologia-campo','RM02.L03'),
('iwg-ruta-sostenibilidad-mejora','RM11.L01');

DO $$
DECLARE
  pair record;
  source_block record;
  target_lesson record;
  new_component_id integer;
  attached_count integer;
BEGIN
  IF (SELECT count(*) FROM recursos_conocimiento WHERE slug IN (SELECT legacy_slug FROM consolidation_pairs) AND published_at IS NOT NULL) <> 8 THEN
    RAISE EXCEPTION 'Se requieren exactamente ocho recursos publicados para consolidar';
  END IF;
  IF (SELECT count(*) FROM programas WHERE slug IN (SELECT legacy_slug FROM consolidation_pairs) AND published_at IS NULL) <> 8 THEN
    RAISE EXCEPTION 'Se requieren los ocho borradores para conservar los programas anteriores';
  END IF;
  IF EXISTS (
    SELECT 1 FROM concesiones_acceso_recurso_lnk l JOIN recursos_conocimiento r ON r.id=l.recurso_conocimiento_id
    WHERE r.slug IN (SELECT legacy_slug FROM consolidation_pairs)
  ) OR EXISTS (
    SELECT 1 FROM matriculas_programa_lnk l JOIN programas p ON p.id=l.programa_id
    WHERE p.slug IN (SELECT legacy_slug FROM consolidation_pairs)
  ) OR EXISTS (
    SELECT 1 FROM ediciones_cohortes_programa_lnk l JOIN programas p ON p.id=l.programa_id
    WHERE p.slug IN (SELECT legacy_slug FROM consolidation_pairs)
  ) THEN
    RAISE EXCEPTION 'Hay derechos, matrículas o ediciones asociados a las rutas. Revisar antes de consolidar';
  END IF;

  FOR pair IN SELECT * FROM consolidation_pairs LOOP
    SELECT c.* INTO source_block
    FROM recursos_conocimiento r
    JOIN recursos_conocimiento_programa_aprendizaje_lnk rp ON rp.recurso_conocimiento_id=r.id
    JOIN programas p ON p.id=rp.programa_id
    JOIN modulos_programa_lnk mp ON mp.programa_id=p.id
    JOIN modulos m ON m.id=mp.modulo_id
    JOIN lecciones_modulo_lnk lm ON lm.modulo_id=m.id
    JOIN lecciones le ON le.id=lm.leccion_id
    JOIN lecciones_cmps lc ON lc.entity_id=le.id AND lc.component_type='leccion.campo-10-pasos'
    JOIN components_leccion_campo_10_pasos c ON c.id=lc.cmp_id
    WHERE r.slug=pair.legacy_slug AND r.published_at IS NOT NULL AND p.published_at IS NOT NULL
      AND le.published_at IS NOT NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'Falta práctica original para %', pair.legacy_slug; END IF;

    attached_count := 0;
    FOR target_lesson IN
      SELECT le.id FROM lecciones le
      JOIN lecciones_modulo_lnk lm ON lm.leccion_id=le.id
      JOIN modulos_programa_lnk mp ON mp.modulo_id=lm.modulo_id
      JOIN programas p ON p.id=mp.programa_id
      WHERE le.external_lesson_key=pair.master_key AND p.slug='escuela-operacion-iwagranja'
    LOOP
      attached_count := attached_count + 1;
      IF NOT EXISTS (
        SELECT 1 FROM lecciones_cmps lc
        JOIN components_leccion_campo_10_pasos c ON c.id=lc.cmp_id
        WHERE lc.entity_id=target_lesson.id AND lc.component_type='leccion.campo-10-pasos'
          AND c.lesson_key=source_block.lesson_key
      ) THEN
        INSERT INTO components_leccion_campo_10_pasos (
          lesson_key,purposes_json,species_json,block_1_field_question,block_2_learning_benefit,
          block_3_plain_explanation,block_4_species_stage_example,block_5_checklist_json,
          block_6_practice_task,block_7_practice_module_href,block_8_follow_up_insight_family,
          block_9_network_category,block_10_editorial_meta_json,marca_contexto,error_frecuente_emt,advertencia_seguridad
        ) VALUES (
          source_block.lesson_key,source_block.purposes_json,source_block.species_json,
          source_block.block_1_field_question,source_block.block_2_learning_benefit,
          source_block.block_3_plain_explanation,source_block.block_4_species_stage_example,
          source_block.block_5_checklist_json,source_block.block_6_practice_task,
          source_block.block_7_practice_module_href,source_block.block_8_follow_up_insight_family,
          source_block.block_9_network_category,source_block.block_10_editorial_meta_json,
          source_block.marca_contexto,source_block.error_frecuente_emt,source_block.advertencia_seguridad
        ) RETURNING id INTO new_component_id;
        INSERT INTO lecciones_cmps (entity_id,cmp_id,component_type,field,"order")
        VALUES (target_lesson.id,new_component_id,'leccion.campo-10-pasos','bloques',
          COALESCE((SELECT max("order") FROM lecciones_cmps WHERE entity_id=target_lesson.id AND field='bloques'),0)+1);
      END IF;
    END LOOP;
    IF attached_count = 0 THEN RAISE EXCEPTION 'Falta lección maestra %',pair.master_key; END IF;
  END LOOP;
END $$;

UPDATE ofertas_comerciales SET disponibilidad_comercial='retirada', updated_at=now()
WHERE id IN (
  SELECT ol.oferta_comercial_id FROM ofertas_comerciales_recurso_lnk ol
  JOIN recursos_conocimiento r ON r.id=ol.recurso_conocimiento_id
  WHERE r.slug IN (SELECT legacy_slug FROM consolidation_pairs)
);
UPDATE recursos_conocimiento SET estado_editorial='retirado',estado_produccion='retirado',updated_at=now()
WHERE slug IN (SELECT legacy_slug FROM consolidation_pairs);
DELETE FROM relaciones_recurso WHERE tipo_relacion='part_of'
 AND origen_document_id IN (SELECT document_id FROM recursos_conocimiento WHERE slug IN (SELECT legacy_slug FROM consolidation_pairs))
 AND destino_document_id IN (SELECT document_id FROM recursos_conocimiento WHERE slug='escuela-operacion-iwagranja');
UPDATE recursos_conocimiento SET slug='retirado-'||slug,updated_at=now()
WHERE slug IN (SELECT legacy_slug FROM consolidation_pairs);
-- El borrador de cada programa permanece recuperable con su contenido anterior.
DELETE FROM programas WHERE slug IN (SELECT legacy_slug FROM consolidation_pairs) AND published_at IS NOT NULL;
COMMIT;
