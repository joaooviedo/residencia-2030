-- 1. Adiciona coluna de URLs de imagens em public.questions
ALTER TABLE public.questions
ADD COLUMN IF NOT EXISTS imagens text[] NOT NULL DEFAULT '{}'::text[];

COMMENT ON COLUMN public.questions.imagens IS
  'Lista ordenada de URLs públicas das imagens anexadas à questão (Supabase Storage).';

-- 2. Cria bucket público no Supabase Storage (aproveita CDN / cached egress)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'question-images',
  'question-images',
  true,
  5242880,
  ARRAY['image/webp', 'image/jpeg', 'image/png', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Políticas RLS em storage.objects para o bucket question-images
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public read question images'
  ) THEN
    CREATE POLICY "Public read question images"
      ON storage.objects
      FOR SELECT
      USING (bucket_id = 'question-images');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Authenticated users can upload question images'
  ) THEN
    CREATE POLICY "Authenticated users can upload question images"
      ON storage.objects
      FOR INSERT
      TO authenticated
      WITH CHECK (bucket_id = 'question-images');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Authenticated users can update question images'
  ) THEN
    CREATE POLICY "Authenticated users can update question images"
      ON storage.objects
      FOR UPDATE
      TO authenticated
      USING (bucket_id = 'question-images')
      WITH CHECK (bucket_id = 'question-images');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Authenticated users can delete question images'
  ) THEN
    CREATE POLICY "Authenticated users can delete question images"
      ON storage.objects
      FOR DELETE
      TO authenticated
      USING (bucket_id = 'question-images');
  END IF;
END $$;
