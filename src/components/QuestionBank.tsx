"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  CircleDashed,
  Database,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  SlidersHorizontal,
  Target,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { AreaBadge, TagBadge } from "@/components/Badges";
import { EditQuestionModal } from "@/components/EditQuestionModal";
import { QuestionImageGallery } from "@/components/QuestionImageGallery";
import { QuestionPersonalNote } from "@/components/QuestionPersonalNote";
import { useStudyStore } from "@/context/StudyStoreContext";
import {
  buildQuestionAttemptStatusIndex,
  computeQuestionStatusCounts,
  matchesQuestionSearch,
  matchesQuestionStatus,
  tokenizeSearchQuery,
  type QuestionStatusFilter,
} from "@/lib/questionFilters";
import {
  compareQuestionNumbers,
  formatQuestionNumberLabel,
} from "@/lib/questionNumber";
import {
  GRANDE_AREAS,
  OPTION_LETTERS,
  type Flashcard,
  type GrandeArea,
  type KnowledgeTag,
  type NewFlashcardInput,
  type Question,
  type QuestionNote,
} from "@/types/study";

type AreaFilter = "Todas" | GrandeArea;
type TagFilter = "todas" | KnowledgeTag;

function parseAreaParam(raw: string | null): AreaFilter {
  if (raw && (GRANDE_AREAS as readonly string[]).includes(raw)) {
    return raw as GrandeArea;
  }
  return "Todas";
}

function parseTagParam(raw: string | null): TagFilter {
  if (raw === "perene" || raw === "volatil") return raw;
  return "todas";
}

function parseLimitParam(raw: string | null): number | null {
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parseYearParam(raw: string | null): number | null {
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1990 && parsed <= 2035
    ? parsed
    : null;
}

function parseStatusParam(
  statusRaw: string | null,
  modeRaw: string | null
): QuestionStatusFilter {
  if (
    statusRaw === "unanswered" ||
    statusRaw === "last_wrong" ||
    statusRaw === "never_correct" ||
    statusRaw === "correct"
  ) {
    return statusRaw;
  }
  if (modeRaw === "never_correct") return "never_correct";
  return "all";
}

export function QuestionBank() {
  const searchParams = useSearchParams();
  const paramsKey = searchParams.toString();

  // Remount inner state cleanly whenever URL query params change (e.g. clicking a drill link from /estatisticas)
  return <QuestionBankContent key={paramsKey} />;
}

function QuestionBankContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const {
    topics,
    questions,
    questionNotes,
    flashcards,
    answers,
    attempts,
    isLoading,
    isSeeding,
    error,
    refreshData,
    seedSampleData,
    answerQuestion,
    resetQuestionAnswer,
    updateQuestion,
    deleteQuestion,
    saveQuestionNote,
    addFlashcard,
  } = useStudyStore();

  const initialArea = parseAreaParam(searchParams.get("area"));
  const initialBanca = searchParams.get("banca")?.trim() || "Todas";
  const initialYear = parseYearParam(searchParams.get("ano"));
  const initialSpecialty =
    searchParams.get("especialidade")?.trim() || "Todas";
  const initialTopicId = searchParams.get("topicId")?.trim() || "";
  const initialTopicIds = (searchParams.get("topicIds") ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  const initialSubtemaParam = searchParams.get("subtema")?.trim() || "";
  const initialTag = parseTagParam(searchParams.get("tag"));
  const initialStatus = parseStatusParam(
    searchParams.get("status"),
    searchParams.get("mode")
  );
  const initialQuery = searchParams.get("q")?.trim() || "";
  const initialLimit = parseLimitParam(searchParams.get("limit"));

  const [searchQuery, setSearchQuery] = useState<string>(initialQuery);
  const [selectedArea, setSelectedArea] = useState<AreaFilter>(initialArea);
  const [selectedBanca, setSelectedBanca] = useState<string>(initialBanca);
  const [selectedYear, setSelectedYear] = useState<number | null>(initialYear);
  const [selectedSpecialty, setSelectedSpecialty] =
    useState<string>(initialSpecialty);
  const [selectedTopicId, setSelectedTopicId] =
    useState<string>(initialTopicId);
  const [multiTopicIds, setMultiTopicIds] =
    useState<string[]>(initialTopicIds);
  const [subtemaFilter, setSubtemaFilter] =
    useState<string>(initialSubtemaParam);
  const [selectedTag, setSelectedTag] = useState<TagFilter>(initialTag);
  const [selectedStatus, setSelectedStatus] =
    useState<QuestionStatusFilter>(initialStatus);
  const [limit, setLimit] = useState<number | null>(initialLimit);

  const hasInitialAdvancedParams =
    initialBanca !== "Todas" ||
    initialYear !== null ||
    initialSpecialty !== "Todas" ||
    Boolean(initialTopicId) ||
    initialTopicIds.length > 0 ||
    Boolean(initialSubtemaParam) ||
    initialTag !== "todas";

  const [showFilters, setShowFilters] = useState<boolean>(
    hasInitialAdvancedParams
  );

  // Track IDs answered *during* this visit so answering a question in "never_correct" mode doesn't make it vanish immediately before the user reads the feedback!
  const [answeredInViewIds, setAnsweredInViewIds] = useState<Set<string>>(
    () => new Set()
  );
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(
    null
  );

  const editingQuestion = useMemo(
    () =>
      editingQuestionId
        ? (questions.find((q) => q.id === editingQuestionId) ?? null)
        : null,
    [editingQuestionId, questions]
  );

  const linkedFlashcardsCountByQuestionId = useMemo(() => {
    const map = new Map<string, number>();
    for (const fc of flashcards) {
      if (fc.sourceQuestionId) {
        map.set(
          fc.sourceQuestionId,
          (map.get(fc.sourceQuestionId) ?? 0) + 1
        );
      }
    }
    return map;
  }, [flashcards]);

  const topicsById = useMemo(
    () => new Map(topics.map((topic) => [topic.id, topic])),
    [topics]
  );

  const attemptStatusIndex = useMemo(
    () => buildQuestionAttemptStatusIndex(attempts),
    [attempts]
  );

  const searchTokens = useMemo(
    () => tokenizeSearchQuery(searchQuery),
    [searchQuery]
  );

  const availableBancas = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      if (q.banca?.trim()) set.add(q.banca.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [questions]);

  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const q of questions) {
      if (typeof q.ano === "number" && Number.isFinite(q.ano)) {
        set.add(q.ano);
      }
    }
    if (selectedYear !== null) {
      set.add(selectedYear);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [questions, selectedYear]);

  const availableSpecialties = useMemo(() => {
    const set = new Set<string>();
    for (const t of topics) {
      if (selectedArea === "Todas" || t.area === selectedArea) {
        if (t.specialty) set.add(t.specialty);
      }
    }
    for (const q of questions) {
      if (selectedArea === "Todas" || q.area === selectedArea) {
        if (q.specialty?.trim()) set.add(q.specialty.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [topics, questions, selectedArea]);

  const availableTopics = useMemo(() => {
    return topics.filter((topic) => {
      if (selectedArea !== "Todas" && topic.area !== selectedArea) return false;
      if (
        selectedSpecialty !== "Todas" &&
        topic.specialty !== selectedSpecialty
      ) {
        return false;
      }
      return true;
    });
  }, [topics, selectedArea, selectedSpecialty]);

  const areaCounts = useMemo(() => {
    const counts: Record<AreaFilter, number> = {
      Todas: questions.length,
      "Clínica Médica": 0,
      Cirurgia: 0,
      GO: 0,
      Pediatria: 0,
      Preventiva: 0,
    };
    for (const q of questions) {
      counts[q.area] += 1;
    }
    return counts;
  }, [questions]);

  const baseFilteredQuestions = useMemo(() => {
    const multiTopicSet =
      multiTopicIds.length > 0 ? new Set(multiTopicIds) : null;

    return questions.filter((q) => {
      if (selectedArea !== "Todas" && q.area !== selectedArea) return false;

      if (selectedBanca !== "Todas") {
        if ((q.banca?.trim() ?? "") !== selectedBanca) return false;
      }

      if (selectedYear !== null) {
        if (q.ano !== selectedYear) return false;
      }

      const linkedTopic = q.topicId ? topicsById.get(q.topicId) : undefined;

      if (selectedSpecialty !== "Todas") {
        const qSpec =
          q.specialty?.trim() || linkedTopic?.specialty || "";
        if (qSpec !== selectedSpecialty) return false;
      }

      if (selectedTopicId) {
        if (q.topicId !== selectedTopicId) return false;
      } else if (multiTopicSet) {
        if (!q.topicId || !multiTopicSet.has(q.topicId)) return false;
      }

      if (subtemaFilter) {
        const qSubtema = linkedTopic?.name || q.subtema?.trim() || "";
        if (qSubtema.toLowerCase() !== subtemaFilter.toLowerCase()) {
          return false;
        }
      }

      if (selectedTag !== "todas" && q.tag !== selectedTag) return false;

      if (searchTokens.length > 0) {
        if (
          !matchesQuestionSearch(
            q,
            searchTokens,
            linkedTopic,
            questionNotes[q.id]?.content
          )
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    questions,
    questionNotes,
    selectedArea,
    selectedBanca,
    selectedYear,
    selectedSpecialty,
    selectedTopicId,
    multiTopicIds,
    subtemaFilter,
    selectedTag,
    searchTokens,
    topicsById,
  ]);

  const statusCounts = useMemo(
    () => computeQuestionStatusCounts(baseFilteredQuestions, attemptStatusIndex),
    [baseFilteredQuestions, attemptStatusIndex]
  );

  const matchingQuestions = useMemo(() => {
    const filtered =
      selectedStatus === "all"
        ? baseFilteredQuestions
        : baseFilteredQuestions.filter((q) => {
            if (
              (selectedStatus === "unanswered" ||
                selectedStatus === "last_wrong" ||
                selectedStatus === "never_correct") &&
              answeredInViewIds.has(q.id)
            ) {
              return true;
            }
            return matchesQuestionStatus(
              q.id,
              selectedStatus,
              attemptStatusIndex
            );
          });

    // When viewing a specific exam/banca, preserve the original exam order (ano DESC, Q01 -> Q100)
    if (selectedBanca !== "Todas") {
      return [...filtered].sort((a, b) => {
        const yearDiff = (b.ano ?? -1) - (a.ano ?? -1);
        if (yearDiff !== 0) return yearDiff;
        const numDiff = compareQuestionNumbers(
          a.questionNumber,
          b.questionNumber
        );
        if (numDiff !== 0) return numDiff;
        return b.createdAt.localeCompare(a.createdAt);
      });
    }

    return filtered;
  }, [
    baseFilteredQuestions,
    selectedStatus,
    answeredInViewIds,
    attemptStatusIndex,
    selectedBanca,
  ]);

  const displayedQuestions = useMemo(() => {
    if (limit !== null) {
      return matchingQuestions.slice(0, limit);
    }
    return matchingQuestions;
  }, [matchingQuestions, limit]);

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0;
    if (selectedBanca !== "Todas") count += 1;
    if (selectedYear !== null) count += 1;
    if (selectedSpecialty !== "Todas") count += 1;
    if (selectedTopicId || multiTopicIds.length > 0 || subtemaFilter) count += 1;
    if (selectedTag !== "todas") count += 1;
    return count;
  }, [
    selectedBanca,
    selectedYear,
    selectedSpecialty,
    selectedTopicId,
    multiTopicIds.length,
    subtemaFilter,
    selectedTag,
  ]);

  const hasAnyFilterOrDrill =
    searchTokens.length > 0 ||
    selectedArea !== "Todas" ||
    activeAdvancedFilterCount > 0 ||
    selectedStatus !== "all" ||
    limit !== null;

  const isDirectedDrill =
    limit !== null || multiTopicIds.length > 0 || Boolean(initialSubtemaParam);

  const sessionStats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const q of displayedQuestions) {
      if (answers[q.id] !== undefined) {
        answered += 1;
        if (answers[q.id] === q.correctIndex) {
          correct += 1;
        }
      }
    }
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;
    return { answered, correct, accuracy };
  }, [displayedQuestions, answers]);

  const handleSelectOption = (questionId: string, optionIdx: number) => {
    setAnsweredInViewIds((prev) => {
      if (prev.has(questionId)) return prev;
      const next = new Set(prev);
      next.add(questionId);
      return next;
    });
    answerQuestion(questionId, optionIdx);
  };

  const handleClearAllFilters = () => {
    setSearchQuery("");
    setSelectedArea("Todas");
    setSelectedBanca("Todas");
    setSelectedYear(null);
    setSelectedSpecialty("Todas");
    setSelectedTopicId("");
    setMultiTopicIds([]);
    setSubtemaFilter("");
    setSelectedTag("todas");
    setSelectedStatus("all");
    setLimit(null);
    setAnsweredInViewIds(new Set());
    if (searchParams.toString().length > 0) {
      router.replace("/questoes");
    }
  };

  const multiTopicNames = useMemo(
    () =>
      multiTopicIds
        .map((id) => topicsById.get(id)?.name)
        .filter((name): name is string => Boolean(name)),
    [multiTopicIds, topicsById]
  );

  return (
    <section className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
            Banco de Questões
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Busque por palavra-chave ou combine filtros de status, banca, ano e
            subtema com feedback imediato.
          </p>
        </div>

        {/* Score indicator for current slice */}
        <div className="flex items-center gap-2 self-start rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-2xs sm:self-auto">
          <span>
            Respondidas:{" "}
            <strong className="font-mono text-slate-900">
              {sessionStats.answered}/{displayedQuestions.length}
            </strong>
          </span>
          {sessionStats.answered > 0 && (
            <>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-teal-700">
                Acertos:{" "}
                <strong className="font-mono">{sessionStats.accuracy}%</strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Sync Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </span>
          <button
            type="button"
            onClick={() => void refreshData()}
            className="cursor-pointer rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-800 hover:bg-rose-50"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Directed Drill Banner (when opened via /estatisticas URL params) */}
      {isDirectedDrill && (
        <div className="animate-fade-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/75 px-4 py-3 text-sm text-teal-950">
          <div className="flex items-start gap-2.5">
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <div>
              <p className="font-semibold">
                Treino direcionado ativo
                {limit !== null && (
                  <span className="ml-1.5 font-mono text-xs font-medium text-teal-800">
                    (até {limit} questões)
                  </span>
                )}
              </p>
              {multiTopicNames.length > 0 && (
                <p className="mt-0.5 text-xs text-teal-800">
                  Temas focados: {multiTopicNames.join(" · ")}
                </p>
              )}
              {subtemaFilter && (
                <p className="mt-0.5 text-xs text-teal-800">
                  Subtema: {subtemaFilter}
                </p>
              )}
            </div>
          </div>

          <button
            id="btn-clear-drill"
            type="button"
            onClick={handleClearAllFilters}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100/60"
          >
            <X className="h-3.5 w-3.5" />
            <span>Ver todas</span>
          </button>
        </div>
      )}

      {/* Grande Área Filter Bar */}
      <div
        role="tablist"
        aria-label="Filtrar questões por Grande Área"
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {(["Todas", ...GRANDE_AREAS] as AreaFilter[]).map((area) => {
          const active = selectedArea === area;
          return (
            <button
              key={area}
              id={`filter-area-${area.toLowerCase().replace(/\s+/g, "-")}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSelectedArea(area);
                setSelectedSpecialty("Todas");
                setSelectedTopicId("");
                setMultiTopicIds([]);
                setSubtemaFilter("");
              }}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-all ${
                active
                  ? "border-teal-700 bg-teal-700 text-white shadow-xs"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <span>{area}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none ${
                  active
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {areaCounts[area]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search Bar + Advanced Filters Toggle */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            id="input-question-search"
            type="text"
            inputMode="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar palavra-chave, tema, banca ou nº (ex.: síndrome nefrótica, ECG, Q14)..."
            aria-label="Buscar questões por palavra-chave"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-9 pl-10 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Limpar busca"
              className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          id="btn-toggle-advanced-filters"
          type="button"
          aria-expanded={showFilters}
          onClick={() => setShowFilters((prev) => !prev)}
          className={`inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-all ${
            showFilters || activeAdvancedFilterCount > 0
              ? "border-slate-300 bg-slate-100 text-slate-900"
              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Filtros</span>
          {activeAdvancedFilterCount > 0 && (
            <span className="rounded-full bg-teal-700 px-1.5 py-0.5 font-mono text-[10px] leading-none text-white">
              {activeAdvancedFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Status Filter Pills + Clear All */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Filtrar questões por status"
          className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {(
            [
              {
                key: "all",
                label: "Todas",
                activeClass:
                  "border-slate-800 bg-slate-800 text-white shadow-2xs",
                badgeActiveClass: "bg-white/20 text-white",
                icon: null,
              },
              {
                key: "unanswered",
                label: "Não feitas",
                activeClass:
                  "border-sky-600 bg-sky-50 text-sky-900 shadow-2xs",
                badgeActiveClass: "bg-sky-700 text-white",
                icon: CircleDashed,
              },
              {
                key: "last_wrong",
                label: "Erradas na última",
                activeClass:
                  "border-rose-600 bg-rose-50 text-rose-900 shadow-2xs",
                badgeActiveClass: "bg-rose-600 text-white",
                icon: XCircle,
              },
              {
                key: "never_correct",
                label: "Nunca acertadas",
                activeClass:
                  "border-teal-600 bg-teal-50 text-teal-900 shadow-2xs",
                badgeActiveClass: "bg-teal-700 text-white",
                icon: Target,
              },
              {
                key: "correct",
                label: "Acertadas",
                activeClass:
                  "border-emerald-600 bg-emerald-50 text-emerald-900 shadow-2xs",
                badgeActiveClass: "bg-emerald-700 text-white",
                icon: CheckCircle2,
              },
            ] as const
          ).map((item) => {
            const active = selectedStatus === item.key;
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                id={`filter-status-${item.key}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedStatus(item.key);
                  setAnsweredInViewIds(new Set());
                }}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? item.activeClass
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5" />}
                <span>{item.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none ${
                    active
                      ? item.badgeActiveClass
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {statusCounts[item.key]}
                </span>
              </button>
            );
          })}
        </div>

        {hasAnyFilterOrDrill && (
          <button
            id="btn-reset-all-filters"
            type="button"
            onClick={handleClearAllFilters}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
          >
            <X className="h-3.5 w-3.5" />
            <span>Limpar filtros</span>
          </button>
        )}
      </div>

      {/* Collapsible Advanced Filters Panel */}
      {showFilters && (
        <div className="animate-fade-in grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:grid-cols-2 lg:grid-cols-5">
          {/* Banca */}
          <div>
            <label
              htmlFor="filter-banca"
              className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
            >
              Banca
            </label>
            <select
              id="filter-banca"
              value={selectedBanca}
              onChange={(e) => setSelectedBanca(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="Todas">Todas as bancas</option>
              {availableBancas.map((banca) => (
                <option key={banca} value={banca}>
                  {banca}
                </option>
              ))}
            </select>
          </div>

          {/* Ano */}
          <div>
            <label
              htmlFor="filter-year"
              className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
            >
              Ano
            </label>
            <select
              id="filter-year"
              value={selectedYear !== null ? String(selectedYear) : ""}
              onChange={(e) =>
                setSelectedYear(
                  e.target.value ? Number.parseInt(e.target.value, 10) : null
                )
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="">Todos os anos</option>
              {availableYears.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          {/* Especialidade */}
          <div>
            <label
              htmlFor="filter-specialty"
              className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
            >
              Especialidade
            </label>
            <select
              id="filter-specialty"
              value={selectedSpecialty}
              onChange={(e) => {
                setSelectedSpecialty(e.target.value);
                setSelectedTopicId("");
                setMultiTopicIds([]);
                setSubtemaFilter("");
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="Todas">Todas as especialidades</option>
              {availableSpecialties.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>

          {/* Subtema (topic_id) */}
          <div>
            <label
              htmlFor="filter-topic"
              className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
            >
              Subtema
            </label>
            <select
              id="filter-topic"
              value={selectedTopicId}
              onChange={(e) => {
                setSelectedTopicId(e.target.value);
                setMultiTopicIds([]);
                setSubtemaFilter("");
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="">
                {multiTopicIds.length > 0
                  ? `${multiTopicIds.length} temas do treino`
                  : "Todos os subtemas"}
              </option>
              {availableTopics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {selectedSpecialty !== "Todas"
                    ? topic.name
                    : `${topic.specialty} · ${topic.name}`}
                </option>
              ))}
            </select>
          </div>

          {/* Tag (#perene / #volatil) */}
          <div>
            <label
              htmlFor="filter-tag"
              className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
            >
              Estabilidade
            </label>
            <select
              id="filter-tag"
              value={selectedTag}
              onChange={(e) => setSelectedTag(e.target.value as TagFilter)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
            >
              <option value="todas">Todas as tags</option>
              <option value="perene">#perene · Conceito base</option>
              <option value="volatil">#volatil · Diretriz</option>
            </select>
          </div>
        </div>
      )}

      {/* Questions List */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white p-12 text-center shadow-2xs">
          <Loader2 className="h-6 w-6 animate-spin text-teal-700" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Carregando questões do Supabase...
          </p>
        </div>
      ) : displayedQuestions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-base font-medium text-slate-800">
            {questions.length === 0
              ? "O banco de questões ainda está vazio"
              : "Nenhuma questão encontrada para esses filtros"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {questions.length === 0
              ? "Cadastre sua primeira questão ou popule o banco com os 10 exemplos iniciais (questões e flashcards)."
              : "Tente ajustar o termo de busca, trocar o filtro de status ou remover algum filtro."}
          </p>
          <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            {questions.length === 0 ? (
              <button
                id="btn-seed-questions"
                type="button"
                disabled={isSeeding}
                onClick={() => void seedSampleData()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-medium text-teal-800 transition-colors hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {isSeeding ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Populando exemplos...</span>
                  </>
                ) : (
                  <>
                    <Database className="h-4 w-4" />
                    <span>Popular com 10 exemplos iniciais</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
              >
                <X className="h-4 w-4" />
                <span>Limpar filtros</span>
              </button>
            )}
            <Link
              href="/cadastro"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Nova questão</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedQuestions.map((question, index) => (
            <QuestionCard
              key={question.id}
              question={question}
              displayNumber={index + 1}
              savedNote={questionNotes[question.id]}
              linkedFlashcardsCount={
                linkedFlashcardsCountByQuestionId.get(question.id) ?? 0
              }
              selectedOption={answers[question.id]}
              onSelectOption={(optIndex) =>
                handleSelectOption(question.id, optIndex)
              }
              onReset={() => resetQuestionAnswer(question.id)}
              onEdit={() => setEditingQuestionId(question.id)}
              onDelete={() => deleteQuestion(question.id)}
              onSaveNote={saveQuestionNote}
              onCreateFlashcard={addFlashcard}
            />
          ))}
        </div>
      )}

      {editingQuestion && (
        <EditQuestionModal
          key={editingQuestion.id}
          question={editingQuestion}
          topics={topics}
          onClose={() => setEditingQuestionId(null)}
          onSave={updateQuestion}
        />
      )}
    </section>
  );
}

function QuestionCard({
  question,
  displayNumber,
  savedNote,
  linkedFlashcardsCount,
  selectedOption,
  onSelectOption,
  onReset,
  onEdit,
  onDelete,
  onSaveNote,
  onCreateFlashcard,
}: {
  question: Question;
  displayNumber: number;
  savedNote?: QuestionNote;
  linkedFlashcardsCount: number;
  selectedOption: number | undefined;
  onSelectOption: (index: number) => void;
  onReset: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onSaveNote: (
    questionId: string,
    content: string
  ) => Promise<QuestionNote | null>;
  onCreateFlashcard: (input: NewFlashcardInput) => Promise<Flashcard>;
}) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [eliminatedIndices, setEliminatedIndices] = useState<Set<number>>(
    () => new Set()
  );

  const isAnswered = selectedOption !== undefined;
  const isCorrect = isAnswered && selectedOption === question.correctIndex;

  const toggleEliminated = (idx: number) => {
    if (isAnswered) return;
    setEliminatedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const handleResetClick = () => {
    setEliminatedIndices(new Set());
    onReset();
  };

  const handleConfirmDelete = async () => {
    setDeleteError(null);
    setIsDeleting(true);
    try {
      await onDelete();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Não foi possível excluir a questão."
      );
      setIsDeleting(false);
    }
  };

  const metaParts = [
    question.banca,
    question.ano ? String(question.ano) : undefined,
    question.specialty,
    question.subtema && question.subtema !== question.specialty
      ? question.subtema
      : undefined,
  ].filter(Boolean);

  return (
    <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition-shadow hover:shadow-xs sm:p-6">
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {question.questionNumber ? (
            <span
              title={`Questão ${question.questionNumber} na prova de origem`}
              className="rounded-md border border-teal-200/80 bg-teal-50/70 px-1.5 py-0.5 font-mono text-xs font-semibold text-teal-800"
            >
              {formatQuestionNumberLabel(question.questionNumber)}
            </span>
          ) : (
            <span
              title="Numeração sequencial da lista"
              className="font-mono text-xs font-medium text-slate-400"
            >
              #{String(displayNumber).padStart(2, "0")}
            </span>
          )}
          <AreaBadge area={question.area} />
          {metaParts.length > 0 && (
            <span className="text-xs font-medium text-slate-500">
              {metaParts.join(" · ")}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {question.extraTags?.map((extra) => (
            <span
              key={extra}
              className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600"
            >
              #{extra}
            </span>
          ))}
          <TagBadge tag={question.tag} />
          <div className="ml-0.5 flex items-center gap-0.5 border-l border-slate-200/80 pl-1.5">
            <button
              id={`btn-edit-question-${question.id}`}
              type="button"
              onClick={onEdit}
              title="Editar questão"
              aria-label="Editar questão"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-teal-50 hover:text-teal-700"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              id={`btn-delete-question-${question.id}`}
              type="button"
              onClick={() => {
                setDeleteError(null);
                setIsConfirmingDelete((prev) => !prev);
              }}
              title="Excluir questão"
              aria-label="Excluir questão"
              aria-expanded={isConfirmingDelete}
              className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors ${
                isConfirmingDelete
                  ? "bg-rose-50 text-rose-600"
                  : "text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Delete Confirmation */}
      {isConfirmingDelete && (
        <div className="animate-fade-in mt-3.5 flex flex-col gap-2.5 rounded-xl border border-rose-200 bg-rose-50/85 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-rose-950">
            <p className="font-semibold">
              Excluir esta questão permanentemente?
            </p>
            <p className="mt-0.5 text-rose-800">
              Essa ação remove a questão do banco compartilhado
              {linkedFlashcardsCount > 0
                ? ` (${linkedFlashcardsCount} ${linkedFlashcardsCount === 1 ? "flashcard vinculado será mantido" : "flashcards vinculados serão mantidos"} sem vínculo).`
                : "."}
            </p>
            {deleteError && (
              <p role="alert" className="mt-1.5 font-medium text-rose-700">
                {deleteError}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => {
                setIsConfirmingDelete(false);
                setDeleteError(null);
              }}
              className="cursor-pointer rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Excluindo...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Confirmar exclusão</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Statement */}
      <p className="mt-4 text-[15px] leading-relaxed text-slate-800 sm:text-base">
        {question.statement}
      </p>

      {/* Question Images (ECG, RX, TC, gráficos etc.) */}
      {question.imageUrls && question.imageUrls.length > 0 && (
        <QuestionImageGallery
          imageUrls={question.imageUrls}
          altPrefix={
            question.questionNumber
              ? `Imagem da ${formatQuestionNumberLabel(question.questionNumber)}`
              : `Imagem da questão #${String(displayNumber).padStart(2, "0")}`
          }
        />
      )}

      {/* Options */}
      <div className="mt-5 space-y-2.5">
        {question.options.map((optionText, idx) => {
          const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
          const isThisCorrect = idx === question.correctIndex;
          const isThisSelected = selectedOption === idx;
          const isEliminated = eliminatedIndices.has(idx);

          let containerStyle =
            "border-slate-200 bg-white text-slate-700 hover:border-teal-400/80 hover:bg-teal-50/35";
          let letterStyle =
            "border-slate-300 bg-slate-50 text-slate-600 group-hover:border-teal-500 group-hover:text-teal-800";

          if (isAnswered) {
            if (isThisCorrect) {
              containerStyle =
                "border-emerald-300 bg-emerald-50/80 text-emerald-950";
              letterStyle = "border-emerald-500 bg-emerald-600 text-white";
            } else if (isThisSelected) {
              containerStyle = "border-rose-300 bg-rose-50/85 text-rose-950";
              letterStyle = "border-rose-500 bg-rose-600 text-white";
            } else {
              containerStyle =
                "border-slate-200/70 bg-slate-50/50 text-slate-500 opacity-75";
              letterStyle = "border-slate-200 bg-white text-slate-400";
            }
          } else if (isEliminated) {
            containerStyle =
              "border-slate-200/80 bg-slate-50/75 text-slate-400 hover:border-slate-300 hover:bg-slate-100/70";
            letterStyle =
              "border-slate-200 bg-white text-slate-400 line-through";
          }

          const showStrikeText =
            isEliminated && (!isAnswered || (!isThisCorrect && !isThisSelected));

          return (
            <div
              key={`${question.id}-opt-${idx}`}
              onContextMenu={(event) => {
                if (!isAnswered) {
                  event.preventDefault();
                  toggleEliminated(idx);
                }
              }}
              className="group/opt flex items-stretch gap-1.5"
            >
              <button
                id={`question-${question.id}-opt-${letter.toLowerCase()}`}
                type="button"
                disabled={isAnswered}
                onClick={() => onSelectOption(idx)}
                className={`group flex min-h-[50px] flex-1 items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition-all sm:px-4 ${
                  isAnswered ? "cursor-default" : "cursor-pointer"
                } ${containerStyle}`}
              >
                <span
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold transition-colors ${letterStyle}`}
                >
                  {letter}
                </span>
                <span
                  className={`flex-1 leading-relaxed ${
                    showStrikeText
                      ? "line-through decoration-slate-400/85"
                      : ""
                  }`}
                >
                  {optionText}
                </span>
                {isAnswered && isThisCorrect && (
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                    aria-label="Alternativa correta"
                  />
                )}
                {isAnswered && isThisSelected && !isThisCorrect && (
                  <XCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
                    aria-label="Alternativa incorreta"
                  />
                )}
              </button>

              {!isAnswered && (
                <button
                  id={`question-${question.id}-strike-${letter.toLowerCase()}`}
                  type="button"
                  onClick={() => toggleEliminated(idx)}
                  aria-pressed={isEliminated}
                  aria-label={
                    isEliminated
                      ? `Restaurar alternativa ${letter}`
                      : `Riscar alternativa ${letter}`
                  }
                  title={
                    isEliminated
                      ? "Restaurar alternativa (ou clique com o botão direito)"
                      : "Riscar alternativa descartada (ou clique com o botão direito)"
                  }
                  className={`flex w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-all ${
                    isEliminated
                      ? "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100/80"
                      : "border-slate-200/80 bg-white text-slate-400 hover:border-amber-300 hover:bg-amber-50/70 hover:text-amber-700 sm:opacity-65 sm:group-hover/opt:opacity-100"
                  }`}
                >
                  <Scissors className="h-4 w-4" />
                </button>
              )}
            </div>
          );
        })}

        {!isAnswered && eliminatedIndices.size > 0 && (
          <div className="flex justify-end pt-0.5">
            <button
              type="button"
              onClick={() => setEliminatedIndices(new Set())}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-slate-400 transition-colors hover:text-slate-700"
            >
              <RotateCcw className="h-3 w-3" />
              <span>
                Limpar{" "}
                {eliminatedIndices.size === 1
                  ? "1 risco"
                  : `${eliminatedIndices.size} riscos`}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Immediate Feedback Panel */}
      {isAnswered && (
        <div
          className={`animate-fade-in mt-5 rounded-xl border p-4 ${
            isCorrect
              ? "border-emerald-200 bg-emerald-50/60"
              : "border-rose-200 bg-rose-50/50"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isCorrect ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              ) : (
                <XCircle className="h-4 w-4 text-rose-700" />
              )}
              <span
                className={`text-sm font-semibold ${
                  isCorrect ? "text-emerald-900" : "text-rose-900"
                }`}
              >
                {isCorrect
                  ? `Resposta correta! Alternativa ${OPTION_LETTERS[question.correctIndex]}.`
                  : `Não foi dessa vez — gabarito: alternativa ${OPTION_LETTERS[question.correctIndex]}.`}
              </span>
            </div>

            <button
              type="button"
              onClick={handleResetClick}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Refazer</span>
            </button>
          </div>

          {question.explanation && (
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
              {question.explanation}
            </p>
          )}
        </div>
      )}

      {/* Discreet Personal Note + Turn into Flashcard */}
      <QuestionPersonalNote
        question={question}
        savedNote={savedNote}
        onSaveNote={onSaveNote}
        onCreateFlashcard={onCreateFlashcard}
      />
    </article>
  );
}
