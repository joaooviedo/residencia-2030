import {
  GRANDE_AREAS,
  type GrandeArea,
  type Question,
  type QuestionAttempt,
  type Topic,
} from "@/types/study";

export function toLocalDateKey(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addLocalDays(base: Date, offsetDays: number): Date {
  return new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + offsetDays
  );
}

export function getNeverCorrectQuestionIds(
  questions: Question[],
  attempts: QuestionAttempt[]
): Set<string> {
  const everCorrectIds = new Set<string>();
  for (const attempt of attempts) {
    if (attempt.isCorrect) {
      everCorrectIds.add(attempt.questionId);
    }
  }

  const neverCorrect = new Set<string>();
  for (const q of questions) {
    if (!everCorrectIds.has(q.id)) {
      neverCorrect.add(q.id);
    }
  }
  return neverCorrect;
}

export interface IncidenceRow {
  key: string;
  label: string;
  secondaryLabel?: string;
  count: number;
  percentage: number;
  drillHref: string;
}

export interface BancaGuideData {
  bancas: string[];
  minYear: number;
  maxYear: number;
  totalMatched: number;
  byArea: IncidenceRow[];
  bySpecialty: IncidenceRow[];
  topSubtemas: IncidenceRow[];
}

export function getBancaAndYearBounds(questions: Question[]): {
  bancas: string[];
  minYear: number;
  maxYear: number;
} {
  const bancaSet = new Set<string>();
  let minYear = Number.POSITIVE_INFINITY;
  let maxYear = Number.NEGATIVE_INFINITY;

  for (const q of questions) {
    if (q.banca && q.banca.trim()) {
      bancaSet.add(q.banca.trim());
    }
    if (typeof q.ano === "number" && Number.isFinite(q.ano)) {
      if (q.ano < minYear) minYear = q.ano;
      if (q.ano > maxYear) maxYear = q.ano;
    }
  }

  const fallbackMaxYear = 2026;
  return {
    bancas: Array.from(bancaSet).sort((a, b) => a.localeCompare(b, "pt-BR")),
    minYear: Number.isFinite(minYear) ? minYear : fallbackMaxYear - 5,
    maxYear: Number.isFinite(maxYear) ? maxYear : fallbackMaxYear,
  };
}

export function computeBancaGuide(
  questions: Question[],
  topics: Topic[],
  filters: {
    banca: string;
    yearFrom: number;
    yearTo: number;
  }
): BancaGuideData {
  const bounds = getBancaAndYearBounds(questions);
  const topicsById = new Map(topics.map((t) => [t.id, t]));

  const filtered = questions.filter((q) => {
    if (filters.banca !== "Todas") {
      if ((q.banca?.trim() ?? "") !== filters.banca) return false;
    }
    if (typeof q.ano === "number") {
      if (q.ano < filters.yearFrom || q.ano > filters.yearTo) return false;
    }
    return true;
  });

  const totalMatched = filtered.length;

  const buildDrillHref = (extra: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    if (filters.banca !== "Todas") {
      params.set("banca", filters.banca);
    }
    for (const [k, v] of Object.entries(extra)) {
      if (v) params.set(k, v);
    }
    const qs = params.toString();
    return qs ? `/questoes?${qs}` : "/questoes";
  };

  // 1. Grande Área
  const areaCounts = new Map<GrandeArea, number>();
  for (const area of GRANDE_AREAS) {
    areaCounts.set(area, 0);
  }
  for (const q of filtered) {
    areaCounts.set(q.area, (areaCounts.get(q.area) ?? 0) + 1);
  }

  const byArea: IncidenceRow[] = Array.from(areaCounts.entries())
    .map(([area, count]) => ({
      key: area,
      label: area,
      count,
      percentage: totalMatched > 0 ? Math.round((count / totalMatched) * 100) : 0,
      drillHref: buildDrillHref({ area }),
    }))
    .sort((a, b) => b.count - a.count);

  // 2. Especialidade
  const specialtyMap = new Map<
    string,
    { label: string; area: GrandeArea; count: number }
  >();
  for (const q of filtered) {
    const linked = q.topicId ? topicsById.get(q.topicId) : undefined;
    const specialty = q.specialty?.trim() || linked?.specialty;
    if (!specialty) continue;
    const existing = specialtyMap.get(specialty);
    if (existing) {
      existing.count += 1;
    } else {
      specialtyMap.set(specialty, { label: specialty, area: q.area, count: 1 });
    }
  }

  const bySpecialty: IncidenceRow[] = Array.from(specialtyMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((entry) => ({
      key: entry.label,
      label: entry.label,
      secondaryLabel: entry.area,
      count: entry.count,
      percentage:
        totalMatched > 0 ? Math.round((entry.count / totalMatched) * 100) : 0,
      drillHref: buildDrillHref({
        area: entry.area,
        especialidade: entry.label,
      }),
    }));

  // 3. Top Subtemas
  const subtemaMap = new Map<
    string,
    {
      key: string;
      label: string;
      secondaryLabel: string;
      count: number;
      topicId?: string;
      subtemaName?: string;
      area: GrandeArea;
    }
  >();

  for (const q of filtered) {
    const linked = q.topicId ? topicsById.get(q.topicId) : undefined;
    const name = linked?.name || q.subtema?.trim();
    if (!name) continue;
    const key = linked ? `topic:${linked.id}` : `name:${q.area}:${name}`;
    const secondary = linked?.specialty || q.specialty || q.area;
    const existing = subtemaMap.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      subtemaMap.set(key, {
        key,
        label: name,
        secondaryLabel: secondary,
        count: 1,
        topicId: linked?.id,
        subtemaName: linked ? undefined : name,
        area: q.area,
      });
    }
  }

  const topSubtemas: IncidenceRow[] = Array.from(subtemaMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
    .map((entry) => ({
      key: entry.key,
      label: entry.label,
      secondaryLabel: entry.secondaryLabel,
      count: entry.count,
      percentage:
        totalMatched > 0 ? Math.round((entry.count / totalMatched) * 100) : 0,
      drillHref: entry.topicId
        ? buildDrillHref({ topicId: entry.topicId })
        : buildDrillHref({ area: entry.area, subtema: entry.subtemaName }),
    }));

  return {
    bancas: bounds.bancas,
    minYear: bounds.minYear,
    maxYear: bounds.maxYear,
    totalMatched,
    byArea,
    bySpecialty,
    topSubtemas,
  };
}

export interface WeekDayStatus {
  dateKey: string;
  label: string;
  dayNumber: number;
  isActive: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface StreakSummary {
  currentStreak: number;
  studiedToday: boolean;
  activeDaysThisWeek: number;
  weekDays: WeekDayStatus[];
}

const WEEKDAY_LABELS_MON_FIRST = [
  "Seg",
  "Ter",
  "Qua",
  "Qui",
  "Sex",
  "Sáb",
  "Dom",
] as const;

export function computeStreakAndWeek(
  attempts: QuestionAttempt[],
  flashcardActivityDates: string[],
  now: Date
): StreakSummary {
  const activeDates = new Set<string>();

  for (const attempt of attempts) {
    const key = toLocalDateKey(attempt.createdAt);
    if (key) activeDates.add(key);
  }
  for (const ts of flashcardActivityDates) {
    const key = toLocalDateKey(ts);
    if (key) activeDates.add(key);
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = toLocalDateKey(today);
  const studiedToday = activeDates.has(todayKey);

  // Streak: if studied today, count backwards from today; otherwise check yesterday so an active streak isn't zeroed before today's session.
  let currentStreak = 0;
  const startOffset = studiedToday ? 0 : -1;
  for (let i = startOffset; i > -366; i -= 1) {
    const key = toLocalDateKey(addLocalDays(today, i));
    if (activeDates.has(key)) {
      currentStreak += 1;
    } else {
      break;
    }
  }

  // Monday-to-Sunday strip for the current week
  const jsDay = today.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const offsetToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = addLocalDays(today, offsetToMonday);

  const weekDays: WeekDayStatus[] = WEEKDAY_LABELS_MON_FIRST.map(
    (label, index) => {
      const dayDate = addLocalDays(monday, index);
      const dateKey = toLocalDateKey(dayDate);
      return {
        dateKey,
        label,
        dayNumber: dayDate.getDate(),
        isActive: activeDates.has(dateKey),
        isToday: dateKey === todayKey,
        isFuture: dayDate.getTime() > today.getTime(),
      };
    }
  );

  const activeDaysThisWeek = weekDays.filter((d) => d.isActive).length;

  return {
    currentStreak,
    studiedToday,
    activeDaysThisWeek,
    weekDays,
  };
}

export interface PerformanceSummary {
  totalAttempts: number;
  correctAttempts: number;
  wrongAttempts: number;
  accuracyPercent: number;
  uniqueQuestionsAnswered: number;
}

export function computePerformanceSummary(
  attempts: QuestionAttempt[]
): PerformanceSummary {
  const uniqueIds = new Set<string>();
  let correctAttempts = 0;

  for (const attempt of attempts) {
    uniqueIds.add(attempt.questionId);
    if (attempt.isCorrect) {
      correctAttempts += 1;
    }
  }

  const totalAttempts = attempts.length;
  const wrongAttempts = totalAttempts - correctAttempts;
  const accuracyPercent =
    totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;

  return {
    totalAttempts,
    correctAttempts,
    wrongAttempts,
    accuracyPercent,
    uniqueQuestionsAnswered: uniqueIds.size,
  };
}

export interface DailyChartPoint {
  dateKey: string;
  weekdayLabel: string;
  shortDate: string;
  total: number;
  correct: number;
  wrong: number;
  isToday: boolean;
}

const JS_WEEKDAY_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;

export function computeLast7DaysChart(
  attempts: QuestionAttempt[],
  now: Date
): DailyChartPoint[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const countsByDay = new Map<string, { total: number; correct: number }>();

  for (const attempt of attempts) {
    const key = toLocalDateKey(attempt.createdAt);
    if (!key) continue;
    const bucket = countsByDay.get(key) ?? { total: 0, correct: 0 };
    bucket.total += 1;
    if (attempt.isCorrect) bucket.correct += 1;
    countsByDay.set(key, bucket);
  }

  const points: DailyChartPoint[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dayDate = addLocalDays(today, offset);
    const dateKey = toLocalDateKey(dayDate);
    const bucket = countsByDay.get(dateKey) ?? { total: 0, correct: 0 };
    const dd = String(dayDate.getDate()).padStart(2, "0");
    const mm = String(dayDate.getMonth() + 1).padStart(2, "0");

    points.push({
      dateKey,
      weekdayLabel: JS_WEEKDAY_SHORT[dayDate.getDay()],
      shortDate: `${dd}/${mm}`,
      total: bucket.total,
      correct: bucket.correct,
      wrong: bucket.total - bucket.correct,
      isToday: offset === 0,
    });
  }

  return points;
}

export interface WeakSubtemaEntry {
  key: string;
  label: string;
  area: GrandeArea;
  specialty?: string;
  topicId?: string;
  attempts: number;
  correct: number;
  accuracyPercent: number;
  drillHref: string;
}

export interface SuggestedReviewConfig {
  mode: "normal" | "express";
  limit: number;
  selectedTopicLabels: string[];
  availableCount: number;
  href: string;
}

export interface SmartReviewInsights {
  neverCorrectCount: number;
  weakestSubtemas: WeakSubtemaEntry[];
  normalPlan: SuggestedReviewConfig;
  expressPlan: SuggestedReviewConfig;
}

export function computeSmartReviewInsights(
  questions: Question[],
  topics: Topic[],
  attempts: QuestionAttempt[]
): SmartReviewInsights {
  const topicsById = new Map(topics.map((t) => [t.id, t]));
  const questionsById = new Map(questions.map((q) => [q.id, q]));
  const neverCorrectIds = getNeverCorrectQuestionIds(questions, attempts);

  // Aggregate accuracy per subtema/topic from attempts
  const perfByGroup = new Map<
    string,
    {
      key: string;
      label: string;
      area: GrandeArea;
      specialty?: string;
      topicId?: string;
      attempts: number;
      correct: number;
    }
  >();

  for (const attempt of attempts) {
    const q = questionsById.get(attempt.questionId);
    if (!q) continue;
    const linked = q.topicId ? topicsById.get(q.topicId) : undefined;
    const label = linked?.name || q.subtema?.trim() || q.specialty?.trim() || q.area;
    const key = linked ? `topic:${linked.id}` : `name:${q.area}:${label}`;
    const existing = perfByGroup.get(key) ?? {
      key,
      label,
      area: q.area,
      specialty: linked?.specialty || q.specialty,
      topicId: linked?.id,
      attempts: 0,
      correct: 0,
    };
    existing.attempts += 1;
    if (attempt.isCorrect) existing.correct += 1;
    perfByGroup.set(key, existing);
  }

  const weakestSubtemas: WeakSubtemaEntry[] = Array.from(perfByGroup.values())
    .map((item) => {
      const accuracyPercent = Math.round((item.correct / item.attempts) * 100);
      const params = new URLSearchParams();
      if (item.topicId) {
        params.set("topicId", item.topicId);
      } else {
        params.set("area", item.area);
        if (item.label !== item.area) {
          params.set("subtema", item.label);
        }
      }
      return {
        ...item,
        accuracyPercent,
        drillHref: `/questoes?${params.toString()}`,
      };
    })
    .sort((a, b) => {
      if (a.accuracyPercent !== b.accuracyPercent) {
        return a.accuracyPercent - b.accuracyPercent;
      }
      return b.attempts - a.attempts;
    })
    .slice(0, 5);

  // Priority topics for Suggested Review (up to 3 topics with topicId that still have questions)
  const priorityTopicEntries: { id: string; name: string }[] = [];
  const seenTopicIds = new Set<string>();

  for (const weak of weakestSubtemas) {
    if (weak.topicId && !seenTopicIds.has(weak.topicId)) {
      seenTopicIds.add(weak.topicId);
      priorityTopicEntries.push({ id: weak.topicId, name: weak.label });
    }
    if (priorityTopicEntries.length >= 3) break;
  }

  // If fewer than 3 weak topics with topicId, top up with topics that have never-correct questions
  if (priorityTopicEntries.length < 3) {
    const countByTopicId = new Map<string, number>();
    for (const q of questions) {
      if (!q.topicId || seenTopicIds.has(q.topicId)) continue;
      if (!neverCorrectIds.has(q.id)) continue;
      countByTopicId.set(q.topicId, (countByTopicId.get(q.topicId) ?? 0) + 1);
    }

    const sortedUnseen = Array.from(countByTopicId.entries()).sort(
      (a, b) => b[1] - a[1]
    );
    for (const [topicId] of sortedUnseen) {
      const topic = topicsById.get(topicId);
      if (!topic) continue;
      seenTopicIds.add(topicId);
      priorityTopicEntries.push({ id: topic.id, name: topic.name });
      if (priorityTopicEntries.length >= 3) break;
    }
  }

  const buildPlan = (
    mode: "normal" | "express",
    limit: number
  ): SuggestedReviewConfig => {
    const topicSlice =
      mode === "normal"
        ? priorityTopicEntries.slice(0, 3)
        : priorityTopicEntries.slice(0, 2);

    const params = new URLSearchParams();
    params.set("mode", "never_correct");
    params.set("limit", String(limit));

    let matchedQuestions = questions.filter((q) => neverCorrectIds.has(q.id));

    if (topicSlice.length > 0) {
      const topicIdSet = new Set(topicSlice.map((t) => t.id));
      const topicMatched = matchedQuestions.filter(
        (q) => q.topicId && topicIdSet.has(q.topicId)
      );
      if (topicMatched.length > 0) {
        params.set("topicIds", topicSlice.map((t) => t.id).join(","));
        matchedQuestions = topicMatched;
      }
    }

    return {
      mode,
      limit,
      selectedTopicLabels: topicSlice.map((t) => t.name),
      availableCount: Math.min(limit, matchedQuestions.length),
      href: `/questoes?${params.toString()}`,
    };
  };

  return {
    neverCorrectCount: neverCorrectIds.size,
    weakestSubtemas,
    normalPlan: buildPlan("normal", 15),
    expressPlan: buildPlan("express", 5),
  };
}

export interface HeatmapTile {
  key: string;
  label: string;
  answered: number;
  correct: number;
  total: number;
  accuracyPercent: number | null;
  href: string;
}

export interface HeatmapData {
  pastExams: HeatmapTile[];
  byArea: HeatmapTile[];
  bySpecialty: HeatmapTile[];
}

export function computeHeatmapData(
  questions: Question[],
  topics: Topic[],
  attempts: QuestionAttempt[]
): HeatmapData {
  const topicsById = new Map(topics.map((topic) => [topic.id, topic]));

  // Latest attempt per unique questionId
  const latestAttemptByQuestion = new Map<string, QuestionAttempt>();
  for (const attempt of attempts) {
    const existing = latestAttemptByQuestion.get(attempt.questionId);
    if (
      !existing ||
      new Date(attempt.createdAt).getTime() >
        new Date(existing.createdAt).getTime()
    ) {
      latestAttemptByQuestion.set(attempt.questionId, attempt);
    }
  }

  const buildTile = (
    key: string,
    label: string,
    groupQuestions: Question[],
    href: string
  ): HeatmapTile => {
    let answered = 0;
    let correct = 0;

    for (const q of groupQuestions) {
      const latest = latestAttemptByQuestion.get(q.id);
      if (latest) {
        answered += 1;
        if (latest.isCorrect) {
          correct += 1;
        }
      }
    }

    return {
      key,
      label,
      answered,
      correct,
      total: groupQuestions.length,
      accuracyPercent:
        answered > 0 ? Math.round((correct / answered) * 100) : null,
      href,
    };
  };

  // Row 1: Past Exams (questions with both banca and ano), newest year first
  const examGroups = new Map<
    string,
    { banca: string; ano: number; items: Question[] }
  >();
  for (const q of questions) {
    const banca = q.banca?.trim();
    if (!banca || typeof q.ano !== "number" || !Number.isFinite(q.ano)) {
      continue;
    }
    const key = `${banca}::${q.ano}`;
    const existing = examGroups.get(key);
    if (existing) {
      existing.items.push(q);
    } else {
      examGroups.set(key, { banca, ano: q.ano, items: [q] });
    }
  }

  const pastExams: HeatmapTile[] = Array.from(examGroups.entries())
    .sort(([, a], [, b]) => {
      if (b.ano !== a.ano) return b.ano - a.ano;
      return a.banca.localeCompare(b.banca, "pt-BR");
    })
    .map(([key, group]) => {
      const params = new URLSearchParams({
        banca: group.banca,
        ano: String(group.ano),
      });
      return buildTile(
        key,
        `${group.banca} ${group.ano}`,
        group.items,
        `/questoes?${params.toString()}`
      );
    });

  // Row 2: The 5 Grandes Áreas
  const byArea: HeatmapTile[] = GRANDE_AREAS.map((area) => {
    const groupQuestions = questions.filter((q) => q.area === area);
    const params = new URLSearchParams({ area });
    return buildTile(
      `area:${area}`,
      area,
      groupQuestions,
      `/questoes?${params.toString()}`
    );
  });

  // Row 3: By Specialty (from both questions and topics)
  const specialtyGroups = new Map<string, Question[]>();

  for (const topic of topics) {
    const spec = topic.specialty.trim();
    if (spec && !specialtyGroups.has(spec)) {
      specialtyGroups.set(spec, []);
    }
  }

  for (const q of questions) {
    const linked = q.topicId ? topicsById.get(q.topicId) : undefined;
    const spec = q.specialty?.trim() || linked?.specialty?.trim();
    if (!spec) continue;
    const list = specialtyGroups.get(spec);
    if (list) {
      list.push(q);
    } else {
      specialtyGroups.set(spec, [q]);
    }
  }

  const bySpecialty: HeatmapTile[] = Array.from(specialtyGroups.entries())
    .sort(([nameA, itemsA], [nameB, itemsB]) => {
      if (itemsB.length !== itemsA.length) return itemsB.length - itemsA.length;
      return nameA.localeCompare(nameB, "pt-BR");
    })
    .map(([specialty, groupQuestions]) => {
      const params = new URLSearchParams({ especialidade: specialty });
      return buildTile(
        `spec:${specialty}`,
        specialty,
        groupQuestions,
        `/questoes?${params.toString()}`
      );
    });

  return {
    pastExams,
    byArea,
    bySpecialty,
  };
}

