"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  Keyboard,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import type { Grade } from "ts-fsrs";
import { AreaBadge, TagBadge } from "@/components/Badges";
import { useStudyStore } from "@/context/StudyStoreContext";
import {
  getFsrsStateLabel,
  getRatingPreviews,
  isCardReadyForSession,
  type RatingPreview,
} from "@/lib/fsrs";
import { formatQuestionNumberLabel } from "@/lib/questionNumber";
import {
  GRANDE_AREAS,
  KNOWLEDGE_TAG_META,
  type GrandeArea,
} from "@/types/study";

type AreaFilter = "Todas" | GrandeArea;

const RATING_BUTTON_STYLES: Record<
  RatingPreview["tone"],
  { wrapper: string; interval: string }
> = {
  again: {
    wrapper:
      "border-rose-200 bg-rose-50/70 text-rose-900 hover:border-rose-300 hover:bg-rose-100/80 active:scale-[0.99]",
    interval: "text-rose-700",
  },
  hard: {
    wrapper:
      "border-amber-200 bg-amber-50/75 text-amber-950 hover:border-amber-300 hover:bg-amber-100/80 active:scale-[0.99]",
    interval: "text-amber-800",
  },
  good: {
    wrapper:
      "border-teal-200 bg-teal-50/80 text-teal-950 hover:border-teal-300 hover:bg-teal-100/80 active:scale-[0.99]",
    interval: "text-teal-700",
  },
  easy: {
    wrapper:
      "border-sky-200 bg-sky-50/75 text-sky-950 hover:border-sky-300 hover:bg-sky-100/80 active:scale-[0.99]",
    interval: "text-sky-700",
  },
};

export function FlashcardReview() {
  const {
    flashcards,
    questions,
    isLoading,
    isSeeding,
    error,
    referenceNow,
    sessionReviewsCount,
    lastReview,
    syncClock,
    refreshData,
    seedSampleData,
    reviewFlashcard,
  } = useStudyStore();

  const [selectedArea, setSelectedArea] = useState<AreaFilter>("Todas");
  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);

  const dueCountsByArea = useMemo(() => {
    const counts: Record<AreaFilter, number> = {
      Todas: 0,
      "Clínica Médica": 0,
      Cirurgia: 0,
      GO: 0,
      Pediatria: 0,
      Preventiva: 0,
    };

    for (const card of flashcards) {
      if (isCardReadyForSession(card.fsrsCard, referenceNow)) {
        counts.Todas += 1;
        counts[card.area] += 1;
      }
    }
    return counts;
  }, [flashcards, referenceNow]);

  const queue = useMemo(() => {
    return flashcards
      .filter((card) => {
        const matchesArea =
          selectedArea === "Todas" || card.area === selectedArea;
        return matchesArea && isCardReadyForSession(card.fsrsCard, referenceNow);
      })
      .sort(
        (a, b) => a.fsrsCard.due.getTime() - b.fsrsCard.due.getTime()
      );
  }, [flashcards, selectedArea, referenceNow]);

  const currentCard = queue[0] ?? null;
  const isRevealed = currentCard !== null && revealedCardId === currentCard.id;

  const sourceQuestion = useMemo(() => {
    if (!currentCard?.sourceQuestionId) return null;
    return (
      questions.find((q) => q.id === currentCard.sourceQuestionId) ?? null
    );
  }, [currentCard, questions]);

  const ratingPreviews = useMemo(() => {
    if (!currentCard) return [];
    return getRatingPreviews(currentCard.fsrsCard, referenceNow);
  }, [currentCard, referenceNow]);

  const handleReveal = useCallback(() => {
    if (!currentCard) return;
    syncClock();
    setRevealedCardId(currentCard.id);
  }, [currentCard, syncClock]);

  const handleRate = useCallback(
    (grade: Grade) => {
      if (!currentCard) return;
      reviewFlashcard(currentCard.id, grade);
      setRevealedCardId(null);
    },
    [currentCard, reviewFlashcard]
  );

  // Keyboard shortcuts (Space/Enter to reveal or rate Good, 1-4 / Numpad 1-4 to grade)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (!currentCard) return;

      if (event.code === "Space" || event.key === "Enter") {
        if (
          target &&
          target.tagName === "BUTTON" &&
          target.id !== "btn-show-answer"
        ) {
          return;
        }
        event.preventDefault();
        if (!isRevealed) {
          handleReveal();
        } else {
          // Fluxo clássico do Anki: Espaço/Enter no verso avalia como "Bom" (tecla 3)
          const goodPreview = ratingPreviews.find((p) => p.shortcut === "3");
          if (goodPreview) {
            handleRate(goodPreview.grade);
          }
        }
        return;
      }

      if (isRevealed) {
        const codeToShortcut: Record<string, string> = {
          Digit1: "1",
          Digit2: "2",
          Digit3: "3",
          Digit4: "4",
          Numpad1: "1",
          Numpad2: "2",
          Numpad3: "3",
          Numpad4: "4",
        };
        const shortcut = codeToShortcut[event.code] ?? event.key;
        const matched = ratingPreviews.find((p) => p.shortcut === shortcut);
        if (matched) {
          event.preventDefault();
          handleRate(matched.grade);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentCard, isRevealed, ratingPreviews, handleReveal, handleRate]);

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
            Revisão de Flashcards
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Repetição espaçada com algoritmo{" "}
            <span className="font-mono text-xs text-slate-700">ts-fsrs</span>{" "}
            (estilo Anki).
          </p>
        </div>

        <div className="flex items-center gap-3 self-start rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-2xs sm:self-auto">
          <span>
            Na fila:{" "}
            <strong className="font-mono text-teal-700">{queue.length}</strong>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span>
            Revisados hoje:{" "}
            <strong className="font-mono text-slate-900">
              {sessionReviewsCount}
            </strong>
          </span>
        </div>
      </div>

      {/* Area filter strip */}
      <div
        role="tablist"
        aria-label="Filtrar flashcards por Grande Área"
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {(["Todas", ...GRANDE_AREAS] as AreaFilter[]).map((area) => {
          const active = selectedArea === area;
          return (
            <button
              key={area}
              id={`fc-filter-${area.toLowerCase().replace(/\s+/g, "-")}`}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSelectedArea(area);
                setRevealedCardId(null);
              }}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all ${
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
                {dueCountsByArea[area]}
              </span>
            </button>
          );
        })}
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

      {/* Main Review Stage */}
      <div className="mx-auto max-w-2xl space-y-4">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white px-6 py-14 text-center shadow-2xs">
            <Loader2 className="h-6 w-6 animate-spin text-teal-700" />
            <p className="mt-3 text-sm font-medium text-slate-600">
              Carregando fila de flashcards...
            </p>
          </div>
        ) : currentCard ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            {/* Card top metadata bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <AreaBadge area={currentCard.area} size="md" />
                <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  {getFsrsStateLabel(currentCard.fsrsCard.state)}
                </span>
                {sourceQuestion && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                    <Link2 className="h-3 w-3 text-slate-400" />
                    <span>
                      {[
                        [sourceQuestion.banca, sourceQuestion.ano]
                          .filter(Boolean)
                          .join(" "),
                        sourceQuestion.questionNumber
                          ? formatQuestionNumberLabel(
                              sourceQuestion.questionNumber
                            )
                          : undefined,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Questão vinculada"}
                    </span>
                  </span>
                )}
              </div>

              <TagBadge tag={currentCard.tag} showHint size="md" />
            </div>

            {/* Card Body: Front */}
            <div className="px-5 py-7 sm:px-8 sm:py-9">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  Frente
                </span>
                <span className="text-xs text-slate-400 sm:hidden">
                  {KNOWLEDGE_TAG_META[currentCard.tag].shortDescription}
                </span>
              </div>

              <p className="text-lg leading-relaxed font-medium text-slate-900 sm:text-xl">
                {currentCard.front}
              </p>

              {/* Reveal button OR Back answer */}
              {!isRevealed ? (
                <div className="mt-8 pt-2">
                  <button
                    id="btn-show-answer"
                    type="button"
                    onClick={handleReveal}
                    className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-teal-700 px-5 py-3.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-teal-800 active:scale-[0.99]"
                  >
                    <Eye className="h-4 w-4" />
                    <span>Mostrar resposta</span>
                    <kbd className="hidden rounded bg-white/15 px-1.5 py-0.5 font-mono text-[11px] font-normal text-teal-50 sm:inline-block">
                      Espaço
                    </kbd>
                  </button>
                </div>
              ) : (
                <div className="animate-fade-in mt-7 border-t border-slate-200/80 pt-6">
                  <span className="font-mono text-[11px] font-semibold tracking-wider text-teal-700 uppercase">
                    Verso · Resposta
                  </span>

                  <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-slate-700 sm:text-base">
                    {currentCard.back}
                  </p>

                  {currentCard.tag === "volatil" && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                      <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>
                        Cartão marcado como{" "}
                        <strong className="font-mono">#volatil</strong>: sempre
                        confira se houve atualização recente de diretriz ou
                        protocolo antes da prova.
                      </span>
                    </div>
                  )}

                  {/* FSRS 4 Rating Buttons */}
                  <div className="mt-7">
                    <p className="mb-2.5 text-center text-xs font-medium text-slate-500">
                      Como foi sua lembrança? O FSRS agenda a próxima revisão:
                    </p>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {ratingPreviews.map((preview) => {
                        const style = RATING_BUTTON_STYLES[preview.tone];
                        return (
                          <button
                            key={preview.grade}
                            id={`btn-rate-${preview.tone}`}
                            type="button"
                            onClick={() => handleRate(preview.grade)}
                            className={`flex min-h-[68px] cursor-pointer flex-col items-center justify-center rounded-xl border px-3 py-2.5 transition-all ${style.wrapper}`}
                          >
                            <span className="text-sm font-semibold">
                              {preview.label}
                            </span>
                            <span
                              className={`mt-1 font-mono text-xs font-medium ${style.interval}`}
                            >
                              {preview.intervalLabel}
                            </span>
                            <span className="mt-1 hidden items-center gap-1 font-mono text-[10px] opacity-75 sm:inline-flex">
                              <kbd className="rounded border border-current/25 bg-white/60 px-1.5 py-0.5 leading-none">
                                {preview.shortcut}
                              </kbd>
                              {preview.shortcut === "3" && (
                                <span className="opacity-75">· Espaço</span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Subtle Desktop Keyboard Shortcuts Legend */}
            <div className="hidden items-center justify-center gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-2.5 text-[11px] text-slate-500 sm:flex">
              <Keyboard className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                  Espaço
                </kbd>{" "}
                {isRevealed ? "Bom" : "Mostrar resposta"}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                  1
                </kbd>{" "}
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                  2
                </kbd>{" "}
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                  3
                </kbd>{" "}
                <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                  4
                </kbd>{" "}
                Avaliar (também Numpad)
              </span>
            </div>
          </div>
        ) : flashcards.length === 0 ? (
          /* Empty Database State */
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <Database className="mx-auto h-8 w-8 text-slate-400" />
            <h2 className="mt-4 text-xl font-semibold text-slate-900">
              Nenhum flashcard cadastrado ainda
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
              Cadastre o primeiro cartão do grupo ou popule o banco com os 10
              exemplos iniciais de questões e flashcards.
            </p>
            <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
              <button
                id="btn-seed-flashcards"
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
              <Link
                href="/cadastro"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                <span>Cadastrar novo flashcard</span>
              </Link>
            </div>
          </div>
        ) : (
          /* Completed Queue State */
          <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-12 text-center shadow-2xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-xl font-semibold text-slate-900">
              {selectedArea === "Todas"
                ? "Fila de revisão concluída!"
                : `Sem cartões pendentes em ${selectedArea}`}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
              {sessionReviewsCount > 0
                ? `Você já avaliou ${sessionReviewsCount} ${
                    sessionReviewsCount === 1 ? "cartão" : "cartões"
                  } nesta sessão. Seu progresso FSRS está salvo no Supabase.`
                : "Todos os cartões desse filtro já estão agendados para datas futuras no seu perfil."}
            </p>

            <div className="mt-6 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
              <button
                id="btn-refresh-deck"
                type="button"
                onClick={() => void refreshData()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Atualizar fila</span>
              </button>
              <Link
                href="/cadastro"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                <span>Cadastrar novo flashcard</span>
              </Link>
            </div>
          </div>
        )}

        {/* Last FSRS review confirmation bar */}
        {lastReview && (
          <div className="animate-fade-in flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/80 px-4 py-2.5 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-teal-600" />
              <span>
                Última avaliação:{" "}
                <strong className="text-slate-900">
                  {lastReview.ratingLabel}
                </strong>{" "}
                → agendado para{" "}
                <strong className="font-mono text-teal-700">
                  {lastReview.intervalLabel}
                </strong>
              </span>
            </div>
            <span className="truncate text-[11px] text-slate-400">
              {lastReview.frontPreview}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
