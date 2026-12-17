import { formatQuestionNumberLabel } from "@/lib/questionNumber";
import type { Question, QuestionAttempt, Topic } from "@/types/study";

export type QuestionStatusFilter =
  | "all"
  | "unanswered"
  | "last_wrong"
  | "never_correct"
  | "correct";

export interface QuestionAttemptStatusIndex {
  latestAttemptByQuestionId: Map<string, QuestionAttempt>;
  everCorrectQuestionIds: Set<string>;
}

/**
 * Normalizes text for accent-insensitive, case-insensitive Portuguese search
 * (e.g. "Síndrome Nefrótica" -> "sindrome nefrotica").
 */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function tokenizeSearchQuery(query: string): string[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return [];
  return normalized.split(/\s+/).filter(Boolean);
}

export function matchesQuestionSearch(
  question: Question,
  tokens: string[],
  linkedTopic?: Topic,
  personalNote?: string
): boolean {
  if (tokens.length === 0) return true;

  const numberTokens = question.questionNumber
    ? `${question.questionNumber} ${formatQuestionNumberLabel(question.questionNumber)} q${question.questionNumber}`
    : "";

  const haystack = normalizeSearchText(
    [
      question.statement,
      question.options.join(" "),
      question.explanation ?? "",
      question.area,
      question.banca ?? "",
      question.ano ? String(question.ano) : "",
      numberTokens,
      question.specialty ?? "",
      linkedTopic?.specialty ?? "",
      question.subtema ?? "",
      linkedTopic?.name ?? "",
      question.extraTags?.join(" ") ?? "",
      question.tag,
      personalNote ?? "",
    ].join(" ")
  );

  return tokens.every((token) => haystack.includes(token));
}

export function buildQuestionAttemptStatusIndex(
  attempts: QuestionAttempt[]
): QuestionAttemptStatusIndex {
  const latestAttemptByQuestionId = new Map<string, QuestionAttempt>();
  const everCorrectQuestionIds = new Set<string>();

  for (const attempt of attempts) {
    if (attempt.isCorrect) {
      everCorrectQuestionIds.add(attempt.questionId);
    }

    const existing = latestAttemptByQuestionId.get(attempt.questionId);
    if (!existing) {
      latestAttemptByQuestionId.set(attempt.questionId, attempt);
    } else if (
      new Date(attempt.createdAt).getTime() >
      new Date(existing.createdAt).getTime()
    ) {
      latestAttemptByQuestionId.set(attempt.questionId, attempt);
    }
  }

  return {
    latestAttemptByQuestionId,
    everCorrectQuestionIds,
  };
}

export function matchesQuestionStatus(
  questionId: string,
  status: QuestionStatusFilter,
  index: QuestionAttemptStatusIndex
): boolean {
  if (status === "all") return true;

  const latest = index.latestAttemptByQuestionId.get(questionId);

  switch (status) {
    case "unanswered":
      return !latest;
    case "last_wrong":
      return Boolean(latest && !latest.isCorrect);
    case "never_correct":
      return !index.everCorrectQuestionIds.has(questionId);
    case "correct":
      return Boolean(latest && latest.isCorrect);
    default:
      return true;
  }
}

export function computeQuestionStatusCounts(
  questions: Question[],
  index: QuestionAttemptStatusIndex
): Record<QuestionStatusFilter, number> {
  const counts: Record<QuestionStatusFilter, number> = {
    all: questions.length,
    unanswered: 0,
    last_wrong: 0,
    never_correct: 0,
    correct: 0,
  };

  for (const q of questions) {
    const latest = index.latestAttemptByQuestionId.get(q.id);
    if (!latest) {
      counts.unanswered += 1;
    } else if (latest.isCorrect) {
      counts.correct += 1;
    } else {
      counts.last_wrong += 1;
    }

    if (!index.everCorrectQuestionIds.has(q.id)) {
      counts.never_correct += 1;
    }
  }

  return counts;
}
