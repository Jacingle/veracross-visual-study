CREATE TABLE public.school_photos (
  person_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('square','full')),
  data text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (person_id, kind)
);
GRANT ALL ON public.school_photos TO service_role;
ALTER TABLE public.school_photos ENABLE ROW LEVEL SECURITY;

INSERT INTO public.school_photos (person_id, kind, data)
SELECT k, 'square', v #>> '{}' FROM public.school_records, jsonb_each(coalesce(payload->'photos','{}'::jsonb)) e(k,v)
WHERE id = 'school' AND jsonb_typeof(v) = 'string' AND v #>> '{}' <> ''
ON CONFLICT DO NOTHING;
INSERT INTO public.school_photos (person_id, kind, data)
SELECT k, 'full', v #>> '{}' FROM public.school_records, jsonb_each(coalesce(payload->'fullPhotos','{}'::jsonb)) e(k,v)
WHERE id = 'school' AND jsonb_typeof(v) = 'string' AND v #>> '{}' <> ''
ON CONFLICT DO NOTHING;
UPDATE public.school_records SET payload = payload - 'photos' - 'fullPhotos', revision = revision + 1 WHERE id = 'school';