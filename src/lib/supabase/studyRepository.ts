import type { SupabaseClient } from "@supabase/supabase-js";
import type { Card } from "ts-fsrs";
import { INITIAL_QUESTIONS, SEED_FLASHCARDS_BASE } from "@/data/seed";
import {
  createNewFsrsCard,
  deserializeFsrsCard,
  serializeFsrsCard,
} from "@/lib/fsrs";
import { normalizeQuestionNumber } from "@/lib/questionNumber";
import {
  GRANDE_AREAS,
  type Flashcard,
  type GrandeArea,
  type KnowledgeTag,
  type NewFlashcardInput,
  type NewQuestionInput,
  type Question,
  type QuestionAttempt,
  type QuestionNote,
  type QuestionOptions,
  type Topic,
  type UpdateQuestionInput,
} from "@/types/study";

interface TopicRow {
  id: string;
  grande_area: string;
  especialidade: string;
  nome: string;
}

interface QuestionRow {
  id: string;
  grande_area: string;
  especialidade: string | null;
  topic_id: string | null;
  subtema: string | null;
  banca: string | null;
  ano: number | null;
  numero_questao?: string | null;
  imagens?: unknown;
  enunciado: string;
  alternativas: unknown;
  correta_index: number;
  explicacao: string | null;
  tag: string;
  tags_extras: unknown;
  created_by: string | null;
  created_at: string;
}

interface FlashcardRow {
  id: string;
  grande_area: string;
  frente: string;
  verso: string;
  tag: string;
  source_question_id: string | null;
  created_by: string | null;
  created_at: string;
}

interface FlashcardProgressRow {
  id: string;
  user_id: string;
  flashcard_id: string;
  fsrs_card: unknown;
  due: string;
  updated_at: string | null;
}

interface QuestionAttemptRow {
  id: string;
  user_id: string;
  question_id: string;
  selected_index: number;
  is_correct: boolean;
  created_at: string;
}

interface QuestionNoteRow {
  id: string;
  user_id: string;
  question_id: string;
  content: string;
  updated_at: string;
}

const QUESTION_SELECT_COLUMNS =
  "id, grande_area, especialidade, topic_id, subtema, banca, ano, numero_questao, imagens, enunciado, alternativas, correta_index, explicacao, tag, tags_extras, created_by, created_at";

const QUESTION_SELECT_COLUMNS_NO_IMAGES =
  "id, grande_area, especialidade, topic_id, subtema, banca, ano, numero_questao, enunciado, alternativas, correta_index, explicacao, tag, tags_extras, created_by, created_at";

const QUESTION_SELECT_COLUMNS_LEGACY =
  "id, grande_area, especialidade, topic_id, subtema, banca, ano, enunciado, alternativas, correta_index, explicacao, tag, tags_extras, created_by, created_at";

function isMissingColumnError(
  error: { code?: string; message?: string } | null,
  columnName: string
): boolean {
  if (!error) return false;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes(columnName.toLowerCase()) &&
    (error.code === "42703" ||
      error.code === "PGRST204" ||
      msg.includes("does not exist") ||
      msg.includes("schema cache"))
  );
}

function isMissingTableError(
  error: { code?: string; message?: string } | null,
  tableName: string
): boolean {
  if (!error) return false;
  const msg = (error.message ?? "").toLowerCase();
  return (
    msg.includes(tableName.toLowerCase()) &&
    (error.code === "42P01" ||
      error.code === "PGRST205" ||
      msg.includes("does not exist") ||
      msg.includes("schema cache") ||
      msg.includes("could not find the table"))
  );
}

function normalizeArea(value: string): GrandeArea {
  return (GRANDE_AREAS as readonly string[]).includes(value)
    ? (value as GrandeArea)
    : "Clínica Médica";
}

function normalizeTag(value: string): KnowledgeTag {
  return value === "volatil" ? "volatil" : "perene";
}

function normalizeOptions(raw: unknown): QuestionOptions {
  const list = Array.isArray(raw)
    ? raw.map((item) => String(item))
    : ["", "", "", ""];

  if (list.length >= 5) {
    return [list[0], list[1], list[2], list[3], list[4]];
  }
  return [list[0] ?? "", list[1] ?? "", list[2] ?? "", list[3] ?? ""];
}

function normalizeExtraTags(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned = raw
    .map((item) => String(item).trim())
    .filter((item) => item.length > 0);
  return cleaned.length > 0 ? cleaned : undefined;
}

function normalizeImageUrls(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    const url = String(item ?? "").trim();
    if (url.length > 0 && !seen.has(url)) {
      seen.add(url);
      cleaned.push(url);
    }
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function mapTopicRow(row: TopicRow): Topic {
  return {
    id: row.id,
    area: normalizeArea(row.grande_area),
    specialty: row.especialidade.trim(),
    name: row.nome.trim(),
  };
}

function mapQuestionRow(
  row: QuestionRow,
  topicsById?: Map<string, Topic>
): Question {
  const linkedTopic = row.topic_id ? topicsById?.get(row.topic_id) : undefined;

  return {
    id: row.id,
    area: normalizeArea(row.grande_area),
    tag: normalizeTag(row.tag),
    statement: row.enunciado,
    options: normalizeOptions(row.alternativas),
    correctIndex: row.correta_index,
    explanation: row.explicacao ?? undefined,
    banca: row.banca ?? undefined,
    ano: row.ano ?? undefined,
    questionNumber: normalizeQuestionNumber(row.numero_questao),
    specialty: row.especialidade ?? linkedTopic?.specialty ?? undefined,
    topicId: row.topic_id ?? undefined,
    subtema: row.subtema ?? linkedTopic?.name ?? undefined,
    extraTags: normalizeExtraTags(row.tags_extras),
    imageUrls: normalizeImageUrls(row.imagens),
    createdAt: row.created_at,
  };
}

function mapFlashcardRow(
  row: FlashcardRow,
  progress?: FlashcardProgressRow
): Flashcard {
  const createdDate = new Date(row.created_at);
  const fallbackDate = Number.isNaN(createdDate.getTime())
    ? new Date()
    : createdDate;

  const fsrsCard = progress
    ? deserializeFsrsCard(progress.fsrs_card, fallbackDate)
    : createNewFsrsCard(fallbackDate);

  return {
    id: row.id,
    area: normalizeArea(row.grande_area),
    tag: normalizeTag(row.tag),
    front: row.frente,
    back: row.verso,
    sourceQuestionId: row.source_question_id ?? undefined,
    fsrsCard,
    createdAt: row.created_at,
  };
}

function mapAttemptRow(row: QuestionAttemptRow): QuestionAttempt {
  return {
    id: row.id,
    questionId: row.question_id,
    selectedIndex: row.selected_index,
    isCorrect: row.is_correct,
    createdAt: row.created_at,
  };
}

export interface LoadedStudyData {
  topics: Topic[];
  questions: Question[];
  questionNotes: Record<string, QuestionNote>;
  flashcards: Flashcard[];
  answers: Record<string, number>;
  attempts: QuestionAttempt[];
  flashcardActivityDates: string[];
}

export async function fetchStudyData(
  supabase: SupabaseClient,
  userId: string
): Promise<LoadedStudyData> {
  const [
    topicsRes,
    questionsRes,
    flashcardsRes,
    progressRes,
    attemptsRes,
    notesRes,
  ] = await Promise.all([
      supabase
        .from("topics")
        .select("id, grande_area, especialidade, nome")
        .order("grande_area", { ascending: true })
        .order("especialidade", { ascending: true })
        .order("nome", { ascending: true }),
      supabase
        .from("questions")
        .select(QUESTION_SELECT_COLUMNS)
        .order("created_at", { ascending: false }),
      supabase
        .from("flashcards")
        .select(
          "id, grande_area, frente, verso, tag, source_question_id, created_by, created_at"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("flashcard_progress")
        .select("id, user_id, flashcard_id, fsrs_card, due, updated_at")
        .eq("user_id", userId),
      supabase
        .from("question_attempts")
        .select("id, user_id, question_id, selected_index, is_correct, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("question_notes")
        .select("id, user_id, question_id, content, updated_at")
        .eq("user_id", userId),
    ]);

  let resolvedQuestionsRes: { data: unknown[] | null; error: { code?: string; message: string } | null } =
    questionsRes;

  if (isMissingColumnError(resolvedQuestionsRes.error, "imagens")) {
    resolvedQuestionsRes = await supabase
      .from("questions")
      .select(QUESTION_SELECT_COLUMNS_NO_IMAGES)
      .order("created_at", { ascending: false });
  }

  if (isMissingColumnError(resolvedQuestionsRes.error, "numero_questao")) {
    resolvedQuestionsRes = await supabase
      .from("questions")
      .select(QUESTION_SELECT_COLUMNS_LEGACY)
      .order("created_at", { ascending: false });
  }

  if (topicsRes.error) {
    throw new Error(`Erro ao carregar tópicos: ${topicsRes.error.message}`);
  }
  if (resolvedQuestionsRes.error) {
    throw new Error(
      `Erro ao carregar questões: ${resolvedQuestionsRes.error.message}`
    );
  }
  if (flashcardsRes.error) {
    throw new Error(
      `Erro ao carregar flashcards: ${flashcardsRes.error.message}`
    );
  }
  if (progressRes.error) {
    throw new Error(
      `Erro ao carregar progresso FSRS: ${progressRes.error.message}`
    );
  }
  if (attemptsRes.error) {
    throw new Error(
      `Erro ao carregar respostas: ${attemptsRes.error.message}`
    );
  }
  if (notesRes.error && !isMissingTableError(notesRes.error, "question_notes")) {
    throw new Error(
      `Erro ao carregar anotações pessoais: ${notesRes.error.message}`
    );
  }

  const topics = ((topicsRes.data ?? []) as TopicRow[]).map(mapTopicRow);
  const topicsById = new Map<string, Topic>();
  for (const topic of topics) {
    topicsById.set(topic.id, topic);
  }

  const progressMap = new Map<string, FlashcardProgressRow>();
  const flashcardActivityDates: string[] = [];

  for (const row of (progressRes.data ?? []) as FlashcardProgressRow[]) {
    progressMap.set(row.flashcard_id, row);
    if (row.updated_at) {
      flashcardActivityDates.push(row.updated_at);
    }
    if (
      row.fsrs_card &&
      typeof row.fsrs_card === "object" &&
      "last_review" in row.fsrs_card &&
      typeof (row.fsrs_card as { last_review?: unknown }).last_review ===
        "string"
    ) {
      flashcardActivityDates.push(
        (row.fsrs_card as { last_review: string }).last_review
      );
    }
  }

  const attempts = ((attemptsRes.data ?? []) as QuestionAttemptRow[]).map(
    mapAttemptRow
  );

  const latestAnswers: Record<string, number> = {};
  for (const attempt of attempts) {
    if (latestAnswers[attempt.questionId] === undefined) {
      latestAnswers[attempt.questionId] = attempt.selectedIndex;
    }
  }

  const questions = ((resolvedQuestionsRes.data ?? []) as QuestionRow[]).map(
    (row) => mapQuestionRow(row, topicsById)
  );
  const flashcards = ((flashcardsRes.data ?? []) as FlashcardRow[]).map((row) =>
    mapFlashcardRow(row, progressMap.get(row.id))
  );

  const questionNotes: Record<string, QuestionNote> = {};
  if (!notesRes.error) {
    for (const row of (notesRes.data ?? []) as QuestionNoteRow[]) {
      const trimmed = row.content.trim();
      if (trimmed) {
        questionNotes[row.question_id] = {
          questionId: row.question_id,
          content: trimmed,
          updatedAt: row.updated_at,
        };
      }
    }
  }

  return {
    topics,
    questions,
    questionNotes,
    flashcards,
    answers: latestAnswers,
    attempts,
    flashcardActivityDates,
  };
}

export async function insertQuestionAttempt(
  supabase: SupabaseClient,
  params: {
    userId: string;
    questionId: string;
    selectedIndex: number;
    isCorrect: boolean;
  }
): Promise<QuestionAttempt> {
  const { data, error } = await supabase
    .from("question_attempts")
    .insert({
      user_id: params.userId,
      question_id: params.questionId,
      selected_index: params.selectedIndex,
      is_correct: params.isCorrect,
    })
    .select("id, user_id, question_id, selected_index, is_correct, created_at")
    .single();

  if (error || !data) {
    throw new Error(
      `Erro ao salvar tentativa: ${error?.message ?? "resposta vazia"}`
    );
  }

  return mapAttemptRow(data as QuestionAttemptRow);
}

export async function upsertQuestionNote(
  supabase: SupabaseClient,
  params: {
    userId: string;
    questionId: string;
    content: string;
  }
): Promise<QuestionNote | null> {
  const trimmed = params.content.trim();

  if (!trimmed) {
    const { error } = await supabase
      .from("question_notes")
      .delete()
      .eq("user_id", params.userId)
      .eq("question_id", params.questionId);

    if (error && !isMissingTableError(error, "question_notes")) {
      throw new Error(`Erro ao apagar anotação pessoal: ${error.message}`);
    }
    return null;
  }

  const updatedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from("question_notes")
    .upsert(
      {
        user_id: params.userId,
        question_id: params.questionId,
        content: trimmed,
        updated_at: updatedAt,
      },
      { onConflict: "user_id,question_id" }
    )
    .select("id, user_id, question_id, content, updated_at")
    .single();

  if (isMissingTableError(error, "question_notes")) {
    throw new Error(
      "A tabela public.question_notes ainda não foi criada no Supabase. Execute o SQL de migração de anotações pessoais no SQL Editor."
    );
  }

  if (error || !data) {
    throw new Error(
      `Erro ao salvar anotação pessoal: ${error?.message ?? "resposta vazia"}`
    );
  }

  const row = data as QuestionNoteRow;
  return {
    questionId: row.question_id,
    content: row.content,
    updatedAt: row.updated_at,
  };
}

export async function upsertFlashcardProgress(
  supabase: SupabaseClient,
  params: {
    userId: string;
    flashcardId: string;
    fsrsCard: Card;
  }
): Promise<string> {
  const serialized = serializeFsrsCard(params.fsrsCard);
  const updatedAt = new Date().toISOString();

  const { error } = await supabase.from("flashcard_progress").upsert(
    {
      user_id: params.userId,
      flashcard_id: params.flashcardId,
      fsrs_card: serialized,
      due: serialized.due,
      updated_at: updatedAt,
    },
    { onConflict: "user_id,flashcard_id" }
  );

  if (error) {
    throw new Error(`Erro ao salvar revisão FSRS: ${error.message}`);
  }

  return updatedAt;
}

export async function insertQuestion(
  supabase: SupabaseClient,
  userId: string,
  input: NewQuestionInput
): Promise<Question> {
  const cleanedExtraTags = (input.extraTags ?? [])
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
  const cleanedImageUrls = normalizeImageUrls(input.imageUrls) ?? [];
  const normalizedQuestionNumber = normalizeQuestionNumber(input.questionNumber);

  const basePayload = {
    grande_area: input.area,
    especialidade: input.specialty?.trim() || null,
    topic_id: input.topicId || null,
    subtema: input.subtema?.trim() || null,
    banca: input.banca?.trim() || null,
    ano: input.ano ?? null,
    enunciado: input.statement.trim(),
    alternativas: input.options.map((opt) => opt.trim()),
    correta_index: input.correctIndex,
    explicacao: input.explanation?.trim() || null,
    tag: input.tag,
    tags_extras: cleanedExtraTags.length > 0 ? cleanedExtraTags : [],
    created_by: userId,
  };

  const initialRes = await supabase
    .from("questions")
    .insert({
      ...basePayload,
      numero_questao: normalizedQuestionNumber ?? null,
      imagens: cleanedImageUrls,
    })
    .select(QUESTION_SELECT_COLUMNS)
    .single();

  if (isMissingColumnError(initialRes.error, "imagens")) {
    if (cleanedImageUrls.length > 0) {
      throw new Error(
        "A coluna imagens ainda não foi criada na tabela public.questions no Supabase. Execute o SQL de migração de imagens no Supabase SQL Editor."
      );
    }

    const noImagesRes = await supabase
      .from("questions")
      .insert({
        ...basePayload,
        numero_questao: normalizedQuestionNumber ?? null,
      })
      .select(QUESTION_SELECT_COLUMNS_NO_IMAGES)
      .single();

    if (noImagesRes.error || !noImagesRes.data) {
      throw new Error(
        `Erro ao salvar questão: ${noImagesRes.error?.message ?? "resposta vazia"}`
      );
    }

    return mapQuestionRow(noImagesRes.data as QuestionRow);
  }

  if (isMissingColumnError(initialRes.error, "numero_questao")) {
    if (normalizedQuestionNumber) {
      throw new Error(
        "A coluna numero_questao ainda não foi criada na tabela public.questions no Supabase. Execute: ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS numero_questao text;"
      );
    }

    const legacyRes = await supabase
      .from("questions")
      .insert(basePayload)
      .select(QUESTION_SELECT_COLUMNS_LEGACY)
      .single();

    if (legacyRes.error || !legacyRes.data) {
      throw new Error(
        `Erro ao salvar questão: ${legacyRes.error?.message ?? "resposta vazia"}`
      );
    }

    return mapQuestionRow(legacyRes.data as QuestionRow);
  }

  if (initialRes.error || !initialRes.data) {
    throw new Error(
      `Erro ao salvar questão: ${initialRes.error?.message ?? "resposta vazia"}`
    );
  }

  return mapQuestionRow(initialRes.data as QuestionRow);
}

export async function updateQuestion(
  supabase: SupabaseClient,
  questionId: string,
  input: UpdateQuestionInput,
  topicsById?: Map<string, Topic>
): Promise<Question> {
  const cleanedExtraTags = (input.extraTags ?? [])
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
  const cleanedImageUrls = normalizeImageUrls(input.imageUrls) ?? [];
  const normalizedQuestionNumber = normalizeQuestionNumber(input.questionNumber);

  const basePayload = {
    grande_area: input.area,
    especialidade: input.specialty?.trim() || null,
    topic_id: input.topicId || null,
    subtema: input.subtema?.trim() || null,
    banca: input.banca?.trim() || null,
    ano: input.ano ?? null,
    enunciado: input.statement.trim(),
    alternativas: input.options.map((opt) => opt.trim()),
    correta_index: input.correctIndex,
    explicacao: input.explanation?.trim() || null,
    tag: input.tag,
    tags_extras: cleanedExtraTags.length > 0 ? cleanedExtraTags : [],
  };

  const initialRes = await supabase
    .from("questions")
    .update({
      ...basePayload,
      numero_questao: normalizedQuestionNumber ?? null,
      imagens: cleanedImageUrls,
    })
    .eq("id", questionId)
    .select(QUESTION_SELECT_COLUMNS)
    .maybeSingle();

  if (isMissingColumnError(initialRes.error, "imagens")) {
    if (cleanedImageUrls.length > 0) {
      throw new Error(
        "A coluna imagens ainda não foi criada na tabela public.questions no Supabase. Execute o SQL de migração de imagens no Supabase SQL Editor."
      );
    }

    const noImagesRes = await supabase
      .from("questions")
      .update({
        ...basePayload,
        numero_questao: normalizedQuestionNumber ?? null,
      })
      .eq("id", questionId)
      .select(QUESTION_SELECT_COLUMNS_NO_IMAGES)
      .maybeSingle();

    if (noImagesRes.error) {
      throw new Error(
        `Erro ao atualizar questão: ${noImagesRes.error.message}`
      );
    }
    if (!noImagesRes.data) {
      throw new Error(
        "Não foi possível atualizar a questão. Verifique se existe política de UPDATE para usuários autenticados em public.questions no Supabase."
      );
    }

    return mapQuestionRow(noImagesRes.data as QuestionRow, topicsById);
  }

  if (isMissingColumnError(initialRes.error, "numero_questao")) {
    if (normalizedQuestionNumber) {
      throw new Error(
        "A coluna numero_questao ainda não foi criada na tabela public.questions no Supabase. Execute: ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS numero_questao text;"
      );
    }

    const legacyRes = await supabase
      .from("questions")
      .update(basePayload)
      .eq("id", questionId)
      .select(QUESTION_SELECT_COLUMNS_LEGACY)
      .maybeSingle();

    if (legacyRes.error) {
      throw new Error(`Erro ao atualizar questão: ${legacyRes.error.message}`);
    }
    if (!legacyRes.data) {
      throw new Error(
        "Não foi possível atualizar a questão. Verifique se existe política de UPDATE para usuários autenticados em public.questions no Supabase."
      );
    }

    return mapQuestionRow(legacyRes.data as QuestionRow, topicsById);
  }

  if (initialRes.error) {
    throw new Error(`Erro ao atualizar questão: ${initialRes.error.message}`);
  }
  if (!initialRes.data) {
    throw new Error(
      "Não foi possível atualizar a questão. Verifique se existe política de UPDATE para usuários autenticados em public.questions no Supabase."
    );
  }

  return mapQuestionRow(initialRes.data as QuestionRow, topicsById);
}

export async function deleteQuestion(
  supabase: SupabaseClient,
  questionId: string
): Promise<void> {
  const firstAttempt = await supabase
    .from("questions")
    .delete()
    .eq("id", questionId)
    .select("id");

  if (firstAttempt.error && firstAttempt.error.code === "23503") {
    // Fallback if foreign keys do not use ON DELETE SET NULL / CASCADE
    await supabase
      .from("flashcards")
      .update({ source_question_id: null })
      .eq("source_question_id", questionId);
    await supabase
      .from("question_attempts")
      .delete()
      .eq("question_id", questionId);

    const retryAttempt = await supabase
      .from("questions")
      .delete()
      .eq("id", questionId)
      .select("id");

    if (retryAttempt.error) {
      throw new Error(`Erro ao excluir questão: ${retryAttempt.error.message}`);
    }
    if (!retryAttempt.data || retryAttempt.data.length === 0) {
      throw new Error(
        "Não foi possível excluir a questão. Verifique se existe política de DELETE para usuários autenticados em public.questions no Supabase."
      );
    }
    return;
  }

  if (firstAttempt.error) {
    throw new Error(`Erro ao excluir questão: ${firstAttempt.error.message}`);
  }

  if (!firstAttempt.data || firstAttempt.data.length === 0) {
    throw new Error(
      "Não foi possível excluir a questão. Verifique se existe política de DELETE para usuários autenticados em public.questions no Supabase."
    );
  }
}

export async function insertFlashcard(
  supabase: SupabaseClient,
  userId: string,
  input: NewFlashcardInput
): Promise<Flashcard> {
  const { data, error } = await supabase
    .from("flashcards")
    .insert({
      grande_area: input.area,
      frente: input.front.trim(),
      verso: input.back.trim(),
      tag: input.tag,
      source_question_id: input.sourceQuestionId || null,
      created_by: userId,
    })
    .select(
      "id, grande_area, frente, verso, tag, source_question_id, created_by, created_at"
    )
    .single();

  if (error || !data) {
    throw new Error(
      `Erro ao salvar flashcard: ${error?.message ?? "resposta vazia"}`
    );
  }

  return mapFlashcardRow(data as FlashcardRow);
}

export async function seedInitialStudyData(
  supabase: SupabaseClient,
  userId: string
): Promise<{ insertedQuestions: number; insertedFlashcards: number }> {
  const [
    { count: existingQuestions, error: qCountErr },
    { count: existingFlashcards, error: fCountErr },
  ] = await Promise.all([
    supabase.from("questions").select("id", { count: "exact", head: true }),
    supabase.from("flashcards").select("id", { count: "exact", head: true }),
  ]);

  if (qCountErr) {
    throw new Error(`Erro ao verificar questões: ${qCountErr.message}`);
  }
  if (fCountErr) {
    throw new Error(`Erro ao verificar flashcards: ${fCountErr.message}`);
  }

  const seedIdToDbId = new Map<string, string>();
  let insertedQuestions = 0;
  let insertedFlashcards = 0;

  if ((existingQuestions ?? 0) === 0) {
    const questionRowsToInsert = INITIAL_QUESTIONS.map((q) => ({
      grande_area: q.area,
      especialidade: q.specialty ?? null,
      topic_id: q.topicId ?? null,
      subtema: q.subtema ?? null,
      banca: q.banca ?? null,
      ano: q.ano ?? null,
      enunciado: q.statement,
      alternativas: [...q.options],
      correta_index: q.correctIndex,
      explicacao: q.explanation ?? null,
      tag: q.tag,
      tags_extras: q.extraTags ?? [],
      created_by: userId,
    }));

    const { data: insertedQ, error: insertQErr } = await supabase
      .from("questions")
      .insert(questionRowsToInsert)
      .select("id");

    if (insertQErr) {
      throw new Error(`Erro ao popular questões: ${insertQErr.message}`);
    }

    const returnedRows = (insertedQ ?? []) as { id: string }[];
    INITIAL_QUESTIONS.forEach((seedQ, index) => {
      const dbRow = returnedRows[index];
      if (dbRow?.id) {
        seedIdToDbId.set(seedQ.id, dbRow.id);
      }
    });
    insertedQuestions = returnedRows.length;
  }

  if ((existingFlashcards ?? 0) === 0) {
    const flashcardRowsToInsert = SEED_FLASHCARDS_BASE.map((fc) => ({
      grande_area: fc.area,
      frente: fc.front,
      verso: fc.back,
      tag: fc.tag,
      source_question_id: fc.sourceQuestionId
        ? (seedIdToDbId.get(fc.sourceQuestionId) ?? null)
        : null,
      created_by: userId,
    }));

    const { data: insertedF, error: insertFErr } = await supabase
      .from("flashcards")
      .insert(flashcardRowsToInsert)
      .select("id");

    if (insertFErr) {
      throw new Error(`Erro ao popular flashcards: ${insertFErr.message}`);
    }

    insertedFlashcards = (insertedF ?? []).length;
  }

  return { insertedQuestions, insertedFlashcards };
}
