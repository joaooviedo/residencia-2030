"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Database,
  Loader2,
  Plus,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { AreaBadge, TagBadge } from "@/components/Badges";
import { useStudyStore } from "@/context/StudyStoreContext";
import {
  GRANDE_AREAS,
  OPTION_LETTERS,
  type GrandeArea,
  type Question,
} from "@/types/study";

type AreaFilter = "Todas" | GrandeArea;

export function QuestionBank() {
  const {
    questions,
    answers,
    isLoading,
    isSeeding,
    error,
    refreshData,
    seedSampleData,
    answerQuestion,
    resetQuestionAnswer,
  } = useStudyStore();
  const [selectedArea, setSelectedArea] = useState<AreaFilter>("Todas");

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

  const filteredQuestions = useMemo(() => {
    if (selectedArea === "Todas") return questions;
    return questions.filter((q) => q.area === selectedArea);
  }, [questions, selectedArea]);

  const sessionStats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const q of questions) {
      if (answers[q.id] !== undefined) {
        answered += 1;
        if (answers[q.id] === q.correctIndex) {
          correct += 1;
        }
      }
    }
    const accuracy = answered > 0 ? Math.round((correct / answered) * 100) : 0;
    return { answered, correct, accuracy };
  }, [questions, answers]);

  return (
    <section className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
            Banco de Questões
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Filtre por Grande Área e responda com feedback imediato.
          </p>
        </div>

        {/* Session score indicator */}
        <div className="flex items-center gap-2 self-start rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-2xs sm:self-auto">
          <span>
            Respondidas:{" "}
            <strong className="font-mono text-slate-900">
              {sessionStats.answered}/{questions.length}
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
              onClick={() => setSelectedArea(area)}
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

      {/* Questions List */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white p-12 text-center shadow-2xs">
          <Loader2 className="h-6 w-6 animate-spin text-teal-700" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Carregando questões do Supabase...
          </p>
        </div>
      ) : filteredQuestions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-base font-medium text-slate-800">
            {questions.length === 0
              ? "O banco de questões ainda está vazio"
              : `Nenhuma questão cadastrada em ${selectedArea}`}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {questions.length === 0
              ? "Cadastre sua primeira questão ou popule o banco com os 10 exemplos iniciais (questões e flashcards)."
              : "Adicione a primeira questão dessa área pelo Cadastro Rápido."}
          </p>
          <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            {questions.length === 0 && (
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
          {filteredQuestions.map((question, index) => (
            <QuestionCard
              key={question.id}
              question={question}
              displayNumber={index + 1}
              selectedOption={answers[question.id]}
              onSelectOption={(optIndex) =>
                answerQuestion(question.id, optIndex)
              }
              onReset={() => resetQuestionAnswer(question.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function QuestionCard({
  question,
  displayNumber,
  selectedOption,
  onSelectOption,
  onReset,
}: {
  question: Question;
  displayNumber: number;
  selectedOption: number | undefined;
  onSelectOption: (index: number) => void;
  onReset: () => void;
}) {
  const isAnswered = selectedOption !== undefined;
  const isCorrect = isAnswered && selectedOption === question.correctIndex;

  const metaParts = [
    question.banca,
    question.ano ? String(question.ano) : undefined,
    question.subtema,
  ].filter(Boolean);

  return (
    <article className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition-shadow hover:shadow-xs sm:p-6">
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-medium text-slate-400">
            #{String(displayNumber).padStart(2, "0")}
          </span>
          <AreaBadge area={question.area} />
          {metaParts.length > 0 && (
            <span className="text-xs font-medium text-slate-500">
              {metaParts.join(" · ")}
            </span>
          )}
        </div>
        <TagBadge tag={question.tag} />
      </div>

      {/* Statement */}
      <p className="mt-4 text-[15px] leading-relaxed text-slate-800 sm:text-base">
        {question.statement}
      </p>

      {/* Options */}
      <div className="mt-5 space-y-2.5">
        {question.options.map((optionText, idx) => {
          const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
          const isThisCorrect = idx === question.correctIndex;
          const isThisSelected = selectedOption === idx;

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
          }

          return (
            <button
              key={`${question.id}-opt-${idx}`}
              id={`question-${question.id}-opt-${letter.toLowerCase()}`}
              type="button"
              disabled={isAnswered}
              onClick={() => onSelectOption(idx)}
              className={`group flex min-h-[50px] w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition-all sm:px-4 ${
                isAnswered ? "cursor-default" : "cursor-pointer"
              } ${containerStyle}`}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold transition-colors ${letterStyle}`}
              >
                {letter}
              </span>
              <span className="flex-1 leading-relaxed">{optionText}</span>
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
          );
        })}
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
              onClick={onReset}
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
    </article>
  );
}
