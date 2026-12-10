import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  State,
  type Card,
  type Grade,
  type RecordLogItem,
} from "ts-fsrs";

const scheduler = fsrs(
  generatorParameters({
    enable_fuzz: false,
    enable_short_term: true,
    request_retention: 0.9,
  })
);

export const LEARN_AHEAD_MS = 20 * 60 * 1000; // 20 minutos (padrão estilo Anki)

export interface RatingConfig {
  grade: Grade;
  label: string;
  shortcut: string;
  tone: "again" | "hard" | "good" | "easy";
}

export const FSRS_RATING_CONFIGS: readonly RatingConfig[] = [
  { grade: Rating.Again, label: "Errei", shortcut: "1", tone: "again" },
  { grade: Rating.Hard, label: "Difícil", shortcut: "2", tone: "hard" },
  { grade: Rating.Good, label: "Bom", shortcut: "3", tone: "good" },
  { grade: Rating.Easy, label: "Fácil", shortcut: "4", tone: "easy" },
] as const;

export interface RatingPreview extends RatingConfig {
  intervalLabel: string;
  nextDue: Date;
  nextCard: Card;
}

export function createNewFsrsCard(now: Date = new Date()): Card {
  return createEmptyCard(now);
}

export function formatIntervalPt(now: Date, due: Date): string {
  const diffMs = Math.max(0, due.getTime() - now.getTime());
  const diffMinutes = Math.round(diffMs / 60_000);

  if (diffMinutes < 1) {
    return "< 1 min";
  }
  if (diffMinutes < 60) {
    return `${diffMinutes} min`;
  }

  const diffHours = Math.round(diffMs / 3_600_000);
  if (diffHours < 24) {
    return `${diffHours} h`;
  }

  const diffDays = Math.round(diffMs / 86_400_000);
  if (diffDays === 1) {
    return "1 dia";
  }
  if (diffDays < 30) {
    return `${diffDays} dias`;
  }

  const diffMonths = Math.round((diffDays / 30) * 10) / 10;
  if (diffMonths < 12) {
    const formatted = Number.isInteger(diffMonths)
      ? String(diffMonths)
      : diffMonths.toFixed(1).replace(".", ",");
    return diffMonths === 1 ? "1 mês" : `${formatted} meses`;
  }

  const diffYears = Math.round((diffDays / 365) * 10) / 10;
  const formattedYears = Number.isInteger(diffYears)
    ? String(diffYears)
    : diffYears.toFixed(1).replace(".", ",");
  return diffYears === 1 ? "1 ano" : `${formattedYears} anos`;
}

export function getRatingPreviews(
  card: Card,
  now: Date = new Date()
): RatingPreview[] {
  const scheduling = scheduler.repeat(card, now);

  return FSRS_RATING_CONFIGS.map((config) => {
    const item = scheduling[config.grade];
    return {
      ...config,
      intervalLabel: formatIntervalPt(now, item.card.due),
      nextDue: item.card.due,
      nextCard: item.card,
    };
  });
}

export function applyFsrsReview(
  card: Card,
  grade: Grade,
  now: Date = new Date()
): RecordLogItem {
  return scheduler.next(card, now, grade);
}

export function isCardReadyForSession(
  card: Card,
  now: Date = new Date()
): boolean {
  if (card.state === State.New) {
    return true;
  }
  const threshold = now.getTime() + LEARN_AHEAD_MS;
  return card.due.getTime() <= threshold;
}

export function getFsrsStateLabel(state: State): string {
  switch (state) {
    case State.New:
      return "Novo";
    case State.Learning:
      return "Aprendendo";
    case State.Review:
      return "Revisão";
    case State.Relearning:
      return "Reaprendendo";
    default:
      return "Novo";
  }
}

export function getRatingLabel(grade: Grade): string {
  return (
    FSRS_RATING_CONFIGS.find((item) => item.grade === grade)?.label ?? "Bom"
  );
}

export interface SerializedFsrsCard {
  due: string;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: State;
  last_review?: string;
}

export function serializeFsrsCard(card: Card): SerializedFsrsCard {
  return {
    due:
      card.due instanceof Date
        ? card.due.toISOString()
        : new Date(card.due).toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsed_days,
    scheduled_days: card.scheduled_days,
    learning_steps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    ...(card.last_review
      ? {
          last_review:
            card.last_review instanceof Date
              ? card.last_review.toISOString()
              : new Date(card.last_review).toISOString(),
        }
      : {}),
  };
}

export function deserializeFsrsCard(
  raw: unknown,
  fallbackNow: Date = new Date()
): Card {
  if (!raw || typeof raw !== "object") {
    return createNewFsrsCard(fallbackNow);
  }

  const data = raw as Partial<Record<keyof SerializedFsrsCard, unknown>>;
  const dueDate =
    typeof data.due === "string" || typeof data.due === "number"
      ? new Date(data.due)
      : data.due instanceof Date
        ? data.due
        : fallbackNow;

  const lastReviewDate =
    typeof data.last_review === "string" || typeof data.last_review === "number"
      ? new Date(data.last_review)
      : data.last_review instanceof Date
        ? data.last_review
        : undefined;

  return {
    due: Number.isNaN(dueDate.getTime()) ? fallbackNow : dueDate,
    stability: typeof data.stability === "number" ? data.stability : 0,
    difficulty: typeof data.difficulty === "number" ? data.difficulty : 0,
    elapsed_days: typeof data.elapsed_days === "number" ? data.elapsed_days : 0,
    scheduled_days:
      typeof data.scheduled_days === "number" ? data.scheduled_days : 0,
    learning_steps:
      typeof data.learning_steps === "number" ? data.learning_steps : 0,
    reps: typeof data.reps === "number" ? data.reps : 0,
    lapses: typeof data.lapses === "number" ? data.lapses : 0,
    state:
      typeof data.state === "number" ? (data.state as State) : State.New,
    ...(lastReviewDate && !Number.isNaN(lastReviewDate.getTime())
      ? { last_review: lastReviewDate }
      : {}),
  };
}
