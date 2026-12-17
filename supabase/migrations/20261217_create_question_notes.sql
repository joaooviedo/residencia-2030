-- Tabela de anotações pessoais por questão (privadas por usuário via RLS)
CREATE TABLE IF NOT EXISTS public.question_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  content text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT question_notes_user_question_unique UNIQUE (user_id, question_id)
);

COMMENT ON TABLE public.question_notes IS
  'Anotações pessoais (motivo do erro, pérolas clínicas) salvas por usuário e questão.';

ALTER TABLE public.question_notes ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'question_notes'
      AND policyname = 'Users can read own question notes'
  ) THEN
    CREATE POLICY "Users can read own question notes"
      ON public.question_notes
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'question_notes'
      AND policyname = 'Users can insert own question notes'
  ) THEN
    CREATE POLICY "Users can insert own question notes"
      ON public.question_notes
      FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'question_notes'
      AND policyname = 'Users can update own question notes'
  ) THEN
    CREATE POLICY "Users can update own question notes"
      ON public.question_notes
      FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'question_notes'
      AND policyname = 'Users can delete own question notes'
  ) THEN
    CREATE POLICY "Users can delete own question notes"
      ON public.question_notes
      FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;
