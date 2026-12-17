-- Garante políticas RLS de UPDATE e DELETE para usuários autenticados em public.questions
-- (execute no SQL Editor do Supabase caso ainda não existam políticas de edição/exclusão)

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'questions'
      AND cmd = 'UPDATE'
  ) THEN
    CREATE POLICY "Authenticated users can update questions"
      ON public.questions
      FOR UPDATE
      TO authenticated
      USING (true)
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'questions'
      AND cmd = 'DELETE'
  ) THEN
    CREATE POLICY "Authenticated users can delete questions"
      ON public.questions
      FOR DELETE
      TO authenticated
      USING (true);
  END IF;
END $$;
