import type { SupabaseClient } from "@supabase/supabase-js";
import type { Card } from "ts-fsrs";
import {
  INITIAL_QUESTIONS,
  SEED_FLASHCARDS_BASE,
} from "@/data/seed";
import {
  createNewFsrsCard,
  deserializeFsrsCard,
  serializeFsrsCard,
} from "@/lib/fsrs";
import {
  GRANDE_AREAS,
  type Flashcard,
  type GrandeArea,
  type KnowledgeTag,
  type NewFlashcardInput,
  type NewQuestionInput,
  type Question,
  type QuestionOptions,
} from "@/types/study";

interface QuestionRow {
  id: string;
  grande_area: string;
  subtema: string | null;
  banca: string | null;
  ano: number | null;
  enunciado: string;
  alternativas: unknown;
  correta_index: number;
  explicacao: string | null;
  tag: string;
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
  return [
    list[0] ?? "",
    list[1] ?? "",
    list[2] ?? "",
    list[3] ?? "",
  ];
}

function mapQuestionRow(row: QuestionRow): Question {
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
    subtema: row.subtema ?? undefined,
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

export interface LoadedStudyData {
  questions: Question[];
  flashcards: Flashcard[];
  answers: Record<string, number>;
}

export async function fetchStudyData(
  supabase: SupabaseClient,
  userId: string
): Promise<LoadedStudyData> {
  const [questionsRes, flashcardsRes, progressRes, attemptsRes] =
    await Promise.all([
      supabase
        .from("questions")
        .select(
          "id, grande_area, subtema, banca, ano, enunciado, alternativas, correta_index, explicacao, tag, created_by, created_at"
        )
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
    ]);

  if (questionsRes.error) {
    throw new Error(`Erro ao carregar questões: ${questionsRes.error.message}`);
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

  const progressMap = new Map<string, FlashcardProgressRow>();
  for (const row of (progressRes.data ?? []) as FlashcardProgressRow[]) {
    progressMap.set(row.flashcard_id, row);
  }

  const latestAnswers: Record<string, number> = {};
  for (const attempt of (attemptsRes.data ?? []) as QuestionAttemptRow[]) {
    // Como a consulta já vem ordenada por created_at desc, o primeiro registro de cada questão é o mais recente
    if (latestAnswers[attempt.question_id] === undefined) {
      latestAnswers[attempt.question_id] = attempt.selected_index;
    }
  }

  const questions = ((questionsRes.data ?? []) as QuestionRow[]).map(
    mapQuestionRow
  );
  const flashcards = ((flashcardsRes.data ?? []) as FlashcardRow[]).map((row) =>
    mapFlashcardRow(row, progressMap.get(row.id))
  );

  return {
    questions,
    flashcards,
    answers: latestAnswers,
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
): Promise<void> {
  const { error } = await supabase.from("question_attempts").insert({
    user_id: params.userId,
    question_id: params.questionId,
    selected_index: params.selectedIndex,
    is_correct: params.isCorrect,
  });

  if (error) {
    throw new Error(`Erro ao salvar tentativa: ${error.message}`);
  }
}

export async function upsertFlashcardProgress(
  supabase: SupabaseClient,
  params: {
    userId: string;
    flashcardId: string;
    fsrsCard: Card;
  }
): Promise<void> {
  const serialized = serializeFsrsCard(params.fsrsCard);

  const { error } = await supabase.from("flashcard_progress").upsert(
    {
      user_id: params.userId,
      flashcard_id: params.flashcardId,
      fsrs_card: serialized,
      due: serialized.due,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,flashcard_id" }
  );

  if (error) {
    throw new Error(`Erro ao salvar revisão FSRS: ${error.message}`);
  }
}

export async function insertQuestion(
  supabase: SupabaseClient,
  userId: string,
  input: NewQuestionInput
): Promise<Question> {
  const { data, error } = await supabase
    .from("questions")
    .insert({
      grande_area: input.area,
      subtema: input.subtema?.trim() || null,
      banca: input.banca?.trim() || null,
      ano: input.ano ?? null,
      enunciado: input.statement.trim(),
      alternativas: input.options.map((opt) => opt.trim()),
      correta_index: input.correctIndex,
      explicacao: input.explanation?.trim() || null,
      tag: input.tag,
      created_by: userId,
    })
    .select(
      "id, grande_area, subtema, banca, ano, enunciado, alternativas, correta_index, explicacao, tag, created_by, created_at"
    )
    .single();

  if (error || !data) {
    throw new Error(
      `Erro ao salvar questão: ${error?.message ?? "resposta vazia"}`
    );
  }

  return mapQuestionRow(data as QuestionRow);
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
  const [{ count: existingQuestions, error: qCountErr }, { count: existingFlashcards, error: fCountErr }] =
    await Promise.all([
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
      subtema: q.subtema ?? null,
      banca: q.banca ?? null,
      ano: q.ano ?? null,
      enunciado: q.statement,
      alternativas: [...q.options],
      correta_index: q.correctIndex,
      explicacao: q.explanation ?? null,
      tag: q.tag,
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
