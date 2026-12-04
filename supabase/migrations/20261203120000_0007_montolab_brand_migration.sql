-- ==============================================================================
-- Migration 0007: Idempotent Montolab Brand & Asset Normalization
-- ==============================================================================
-- IMPORTANT — BACKUP BEFORE APPLYING IN PRODUCTION:
--   1. Supabase Dashboard -> Database -> Backups -> Create on-demand backup, OR
--   2. CLI:
--      pg_dump "$DIRECT_URL" \
--        --format=custom \
--        --file="montolab-pre-0007-backup-$(date +%Y%m%d-%H%M%S).dump"
--
-- Guarantees:
--   * Strictly idempotent (safe to re-run multiple times with zero side effects).
--   * JSONB-aware recursive traversal — never casts whole JSONB blobs to raw text.
--   * NEVER touches `users` password hashes, recovery tokens, audit log signatures,
--     primary/foreign IDs, route slugs, or external URLs.
--   * Replaces legacy brand strings with "Montolab" across content & settings payloads
--     (`kv_configs` covering `site_settings`, `brand_assets`, `theme_config`,
--     `navigation`, `footer`, `seo`, plus `pages`, `services`, `case_studies`,
--     `blog_posts`, `faqs`, `testimonials`, `team_members`) and removes unverified
--     stock team rows if any were previously seeded.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.montolab_migrate_brand_jsonb(
  val JSONB,
  key_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_type TEXT;
  v_str  TEXT;
  v_out  JSONB;
  rec    RECORD;
  elem   JSONB;
BEGIN
  IF val IS NULL THEN
    RETURN NULL;
  END IF;

  v_type := jsonb_typeof(val);

  IF v_type = 'object' THEN
    v_out := '{}'::jsonb;
    FOR rec IN SELECT key, value FROM jsonb_each(val) LOOP
      v_out := v_out || jsonb_build_object(
        rec.key,
        public.montolab_migrate_brand_jsonb(rec.value, rec.key)
      );
    END LOOP;
    RETURN v_out;

  ELSIF v_type = 'array' THEN
    v_out := '[]'::jsonb;
    FOR elem IN SELECT value FROM jsonb_array_elements(val) LOOP
      v_out := v_out || jsonb_build_array(
        public.montolab_migrate_brand_jsonb(elem, key_name)
      );
    END LOOP;
    RETURN v_out;

  ELSIF v_type = 'string' THEN
    v_str := val #>> '{}';

    -- Remap legacy preset & navbar layout identifiers safely
    IF key_name IN ('activePresetId', 'sourcePresetId') THEN
      IF v_str = 'soale-inspired-premium-agency' THEN
        RETURN to_jsonb('montolab-editorial-premium'::text);
      ELSIF v_str LIKE 'omniflow-%' THEN
        RETURN to_jsonb(('montolab-' || substring(v_str FROM 10))::text);
      ELSIF v_str LIKE 'soale-%' THEN
        RETURN to_jsonb(('montolab-' || substring(v_str FROM 7))::text);
      END IF;
      RETURN val;
    END IF;

    IF key_name = 'headerLayout' AND v_str = 'neuros_centered' THEN
      RETURN to_jsonb('centered_pill'::text);
    END IF;

    -- Remap removed template/stock image asset paths to original Montolab artwork
    IF v_str = '/images/neuros-crimson-ribbon.jpg' THEN
      RETURN to_jsonb('/images/mt-ribbon-flow.jpg'::text);
    ELSIF v_str = '/images/neuros-neural-core.jpg' THEN
      RETURN to_jsonb('/images/mt-systems-core.jpg'::text);
    ELSIF v_str IN ('/images/neuros-feature-tubes.jpg', '/images/omniflow-automation-abstract.jpg') THEN
      RETURN to_jsonb('/images/mt-workflow-tubes.jpg'::text);
    ELSIF v_str = '/images/neuros-bento-architect.jpg' THEN
      RETURN to_jsonb('/images/mt-architect-grid.jpg'::text);
    END IF;

    -- Never mutate IDs, slugs, hashes, secrets, tokens, emails, or URLs
    IF key_name IS NOT NULL AND (
      key_name = 'id'
      OR key_name = 'slug'
      OR key_name LIKE '%Id'
      OR key_name LIKE '%_id'
      OR key_name LIKE '%Hash%'
      OR key_name LIKE '%hash%'
      OR key_name LIKE '%Token%'
      OR key_name LIKE '%token%'
      OR key_name LIKE '%Secret%'
      OR key_name LIKE '%secret%'
      OR key_name LIKE '%Password%'
      OR key_name LIKE '%password%'
      OR key_name LIKE '%Url'
      OR key_name LIKE '%url'
      OR key_name = 'href'
      OR key_name = 'canonicalUrl'
    ) THEN
      RETURN val;
    END IF;

    IF v_str ~* '^(https?://|mailto:|tel:|/[a-z0-9_./-]+$)' THEN
      RETURN val;
    END IF;

    -- Replace legacy brand names in editorial text & labels
    v_str := regexp_replace(v_str, '\mOmniFlow\s+AI\M', 'Montolab', 'gi');
    v_str := regexp_replace(v_str, '\mOmniFlow\M', 'Montolab', 'gi');

    RETURN to_jsonb(v_str);
  END IF;

  RETURN val;
END;
$$;

-- 1. Settings, Brand Assets, Theme Config, Navigation, Footer & SEO (`kv_configs`)
UPDATE public.kv_configs
SET
  payload = public.montolab_migrate_brand_jsonb(payload),
  updated_at = NOW()
WHERE key IN (
  'site_settings',
  'brand_assets',
  'theme_config',
  'navigation',
  'footer',
  'seo',
  'seo_settings'
)
AND payload IS DISTINCT FROM public.montolab_migrate_brand_jsonb(payload);

-- 2. Pages (`pages`)
UPDATE public.pages
SET
  title = regexp_replace(regexp_replace(title, '\mOmniFlow\s+AI\M', 'Montolab', 'gi'), '\mOmniFlow\M', 'Montolab', 'gi'),
  payload = public.montolab_migrate_brand_jsonb(payload),
  updated_at = NOW()
WHERE payload IS DISTINCT FROM public.montolab_migrate_brand_jsonb(payload)
   OR title ~* '\mOmniFlow\M';

-- 3. Services (`services`)
UPDATE public.services
SET
  title = regexp_replace(regexp_replace(title, '\mOmniFlow\s+AI\M', 'Montolab', 'gi'), '\mOmniFlow\M', 'Montolab', 'gi'),
  payload = public.montolab_migrate_brand_jsonb(payload),
  updated_at = NOW()
WHERE payload IS DISTINCT FROM public.montolab_migrate_brand_jsonb(payload)
   OR title ~* '\mOmniFlow\M';

-- 4. Case Studies (`case_studies`)
UPDATE public.case_studies
SET
  title = regexp_replace(regexp_replace(title, '\mOmniFlow\s+AI\M', 'Montolab', 'gi'), '\mOmniFlow\M', 'Montolab', 'gi'),
  payload = public.montolab_migrate_brand_jsonb(payload),
  updated_at = NOW()
WHERE payload IS DISTINCT FROM public.montolab_migrate_brand_jsonb(payload)
   OR title ~* '\mOmniFlow\M';

-- 5. Blog Posts (`blog_posts`)
UPDATE public.blog_posts
SET
  title = regexp_replace(regexp_replace(title, '\mOmniFlow\s+AI\M', 'Montolab', 'gi'), '\mOmniFlow\M', 'Montolab', 'gi'),
  payload = public.montolab_migrate_brand_jsonb(payload),
  updated_at = NOW()
WHERE payload IS DISTINCT FROM public.montolab_migrate_brand_jsonb(payload)
   OR title ~* '\mOmniFlow\M';

-- 6. FAQs (`faqs`)
UPDATE public.faqs
SET
  question = regexp_replace(regexp_replace(question, '\mOmniFlow\s+AI\M', 'Montolab', 'gi'), '\mOmniFlow\M', 'Montolab', 'gi'),
  answer   = regexp_replace(regexp_replace(answer,   '\mOmniFlow\s+AI\M', 'Montolab', 'gi'), '\mOmniFlow\M', 'Montolab', 'gi')
WHERE question ~* '\mOmniFlow\M'
   OR answer   ~* '\mOmniFlow\M';

-- 7. Testimonials (`testimonials`)
UPDATE public.testimonials
SET payload = public.montolab_migrate_brand_jsonb(payload)
WHERE payload IS DISTINCT FROM public.montolab_migrate_brand_jsonb(payload);

-- 8. Team Members (`team_members`): normalize founder copy and unpublish any legacy stock placeholders
UPDATE public.team_members
SET payload = public.montolab_migrate_brand_jsonb(payload)
WHERE payload IS DISTINCT FROM public.montolab_migrate_brand_jsonb(payload);

DELETE FROM public.team_members
WHERE COALESCE(payload ->> 'avatarUrl', '') LIKE '/images/neuros-team-%';

INSERT INTO public.schema_migrations (version, description)
VALUES (
  '0007_montolab_brand_migration',
  'Idempotent JSONB-aware Montolab brand and asset normalization'
)
ON CONFLICT (version) DO NOTHING;
