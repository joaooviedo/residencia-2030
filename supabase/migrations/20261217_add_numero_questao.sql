-- Adiciona o número original da questão na prova de origem (opcional)
ALTER TABLE public.questions
ADD COLUMN IF NOT EXISTS numero_questao text;

COMMENT ON COLUMN public.questions.numero_questao IS
  'Número original da questão na prova de origem (ex.: 1, 14, 42). Opcional.';
