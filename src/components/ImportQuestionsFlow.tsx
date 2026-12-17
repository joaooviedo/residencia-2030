"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  FileText,
  Layers,
  Loader2,
  Save,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { TagBadge } from "@/components/Badges";
import { QuestionImagesField } from "@/components/QuestionImagesField";
import { useStudyStore } from "@/context/StudyStoreContext";
import {
  formatQuestionNumberLabel,
  normalizeQuestionNumber,
} from "@/lib/questionNumber";
import {
  MAX_IMPORT_UPLOAD_BYTES,
  type ImportQuestionsApiResponse,
  type ImportedQuestionDraft,
} from "@/types/import";
import {
  GRANDE_AREAS,
  OPTION_LETTERS,
  type GrandeArea,
  type KnowledgeTag,
  type QuestionOptions,
  type Topic,
} from "@/types/study";

type InputSourceMode = "pdf" | "text";

function formatBytesMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2).replace(".", ",")} MB`;
}

export function ImportQuestionsFlow() {
  const { topics, addQuestion, addFlashcard, removeUploadedImages } =
    useStudyStore();

  // Step 1 state
  const [sourceMode, setSourceMode] = useState<InputSourceMode>("pdf");
  const [banca, setBanca] = useState("");
  const [ano, setAno] = useState("");
  const [questionRange, setQuestionRange] = useState("");
  const [examPdf, setExamPdf] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");
  const [answerKeyPdf, setAnswerKeyPdf] = useState<File | null>(null);
  const [answerKeyText, setAnswerKeyText] = useState("");
  const [generateFlashcards, setGenerateFlashcards] = useState(true);

  const examFileInputRef = useRef<HTMLInputElement | null>(null);
  const answerKeyFileInputRef = useRef<HTMLInputElement | null>(null);

  // Extraction & review state
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [usedModel, setUsedModel] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ImportedQuestionDraft[] | null>(null);

  // Batch save state
  const [isSaving, setIsSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [savedSummary, setSavedSummary] = useState<{
    questionsCount: number;
    flashcardsCount: number;
    banca: string;
    ano?: number;
  } | null>(null);

  const totalPdfBytes =
    (sourceMode === "pdf" ? (examPdf?.size ?? 0) : 0) +
    (answerKeyPdf?.size ?? 0);
  const exceedsUploadLimit = totalPdfBytes > MAX_IMPORT_UPLOAD_BYTES;

  const selectedCount = useMemo(
    () => (drafts ? drafts.filter((d) => d.selected).length : 0),
    [drafts]
  );

  const annulledCount = useMemo(
    () => (drafts ? drafts.filter((d) => d.isAnnulled).length : 0),
    [drafts]
  );

  const selectedFlashcardsCount = useMemo(
    () =>
      drafts
        ? drafts.filter((d) => d.selected && d.flashcard?.include).length
        : 0,
    [drafts]
  );

  const handleExtract = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setWarnings([]);
    setSavedSummary(null);

    if (sourceMode === "pdf" && !examPdf) {
      setError("Selecione o arquivo PDF da prova para continuar.");
      return;
    }

    if (sourceMode === "text" && !rawText.trim()) {
      setError("Cole o texto das questões para continuar.");
      return;
    }

    if (exceedsUploadLimit) {
      setError(
        `A soma dos arquivos PDF (${formatBytesMb(totalPdfBytes)}) ultrapassa o limite de 4,00 MB. Divida o PDF em blocos menores de páginas.`
      );
      return;
    }

    if (ano.trim()) {
      const numericYear = Number.parseInt(ano.trim(), 10);
      if (
        !Number.isInteger(numericYear) ||
        numericYear < 1990 ||
        numericYear > 2035
      ) {
        setError("Informe um ano válido (ex.: 2025) ou deixe em branco.");
        return;
      }
    }

    const formData = new FormData();
    if (sourceMode === "pdf" && examPdf) {
      formData.append("pdf", examPdf);
    } else if (sourceMode === "text") {
      formData.append("rawText", rawText.trim());
    }

    if (answerKeyPdf) {
      formData.append("answerKeyPdf", answerKeyPdf);
    }
    if (answerKeyText.trim()) {
      formData.append("answerKey", answerKeyText.trim());
    }
    if (banca.trim()) {
      formData.append("banca", banca.trim());
    }
    if (ano.trim()) {
      formData.append("ano", ano.trim());
    }
    if (questionRange.trim()) {
      formData.append("questionRange", questionRange.trim());
    }
    formData.append("generateFlashcards", String(generateFlashcards));

    setIsExtracting(true);
    try {
      const res = await fetch("/api/import-questions", {
        method: "POST",
        body: formData,
      });

      const responseRawText = await res.text();
      let body: (Partial<ImportQuestionsApiResponse> & { error?: string }) | null =
        null;

      if (responseRawText) {
        try {
          body = JSON.parse(responseRawText) as Partial<ImportQuestionsApiResponse> & {
            error?: string;
          };
        } catch {
          body = null;
        }
      }

      if (!res.ok) {
        const statusPrefix = `HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ""}`;
        const serverMessage =
          body?.error ||
          responseRawText
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 260);

        const hint =
          res.status === 504
            ? " (Timeout do servidor — tente informar uma faixa menor, ex.: '1 a 15'.)"
            : res.status === 413
              ? " (Arquivo muito grande para o limite de envio — reduza ou divida o PDF.)"
              : "";

        setError(
          serverMessage
            ? `${statusPrefix}: ${serverMessage}${hint}`
            : `${statusPrefix}: O servidor não retornou detalhes do erro.${hint}`
        );
        return;
      }

      if (!body) {
        setError(
          `HTTP ${res.status}: Resposta inesperada do servidor (JSON inválido): ${responseRawText.slice(0, 200)}`
        );
        return;
      }

      setUsedModel(body.model ?? null);
      setWarnings(body.warnings ?? []);
      setDrafts(body.drafts ?? []);
    } catch (err) {
      const detail =
        err instanceof Error && err.message ? ` (${err.message})` : "";
      setError(
        `Falha de rede/conexão ao chamar /api/import-questions${detail}. Se o PDF for grande, informe uma faixa de questões (ex.: "1 a 15") e tente novamente.`
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const updateDraft = (
    tempId: string,
    updater: (draft: ImportedQuestionDraft) => ImportedQuestionDraft
  ) => {
    setDrafts((prev) =>
      prev ? prev.map((d) => (d.tempId === tempId ? updater(d) : d)) : prev
    );
  };

  const handleToggleAllValid = (select: boolean) => {
    setDrafts((prev) =>
      prev
        ? prev.map((d) => ({
            ...d,
            selected: select ? !d.isAnnulled : false,
          }))
        : prev
    );
  };

  const handleSaveSelected = async () => {
    if (!drafts) return;
    const toSave = drafts.filter((d) => d.selected);
    if (toSave.length === 0) {
      setError("Selecione pelo menos uma questão para salvar no banco.");
      return;
    }

    setError(null);
    setIsSaving(true);
    setSaveProgress({ done: 0, total: toSave.length });

    let savedQuestions = 0;
    let savedFlashcards = 0;

    try {
      for (const draft of toSave) {
        const createdQuestion = await addQuestion({
          area: draft.area,
          tag: draft.tag,
          statement: draft.statement,
          options: draft.options,
          correctIndex: draft.correctIndex,
          explanation: draft.explanation.trim() || undefined,
          banca: draft.banca.trim() || undefined,
          ano: draft.ano,
          questionNumber: normalizeQuestionNumber(draft.questionNumber),
          specialty: draft.specialty.trim() || undefined,
          topicId: draft.topicId || undefined,
          subtema: draft.subtema.trim() || undefined,
          extraTags:
            draft.extraTags.length > 0 ? draft.extraTags : undefined,
          imageUrls:
            draft.imageUrls && draft.imageUrls.length > 0
              ? draft.imageUrls
              : undefined,
        });
        savedQuestions += 1;

        if (
          draft.flashcard?.include &&
          draft.flashcard.front.trim() &&
          draft.flashcard.back.trim()
        ) {
          await addFlashcard({
            area: draft.area,
            tag: draft.flashcard.tag,
            front: draft.flashcard.front,
            back: draft.flashcard.back,
            sourceQuestionId: createdQuestion.id,
          });
          savedFlashcards += 1;
        }

        setSaveProgress({ done: savedQuestions, total: toSave.length });
      }

      const unselectedImageUrls = drafts
        .filter((d) => !d.selected)
        .flatMap((d) => d.imageUrls ?? []);
      if (unselectedImageUrls.length > 0) {
        void removeUploadedImages(unselectedImageUrls);
      }

      setSavedSummary({
        questionsCount: savedQuestions,
        flashcardsCount: savedFlashcards,
        banca: banca.trim(),
        ano: ano.trim() ? Number.parseInt(ano.trim(), 10) : undefined,
      });
      setDrafts(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao salvar lote de questões no Supabase."
      );
    } finally {
      setIsSaving(false);
      setSaveProgress(null);
    }
  };

  const handleContinueSamePdf = () => {
    setSavedSummary(null);
    setDrafts(null);
    setError(null);
    setWarnings([]);
    setQuestionRange("");
  };

  const handleResetFlow = () => {
    setDrafts(null);
    setError(null);
    setWarnings([]);
    setSavedSummary(null);
    setQuestionRange("");
    setExamPdf(null);
    setRawText("");
    setAnswerKeyPdf(null);
    setAnswerKeyText("");
    if (examFileInputRef.current) examFileInputRef.current.value = "";
    if (answerKeyFileInputRef.current) answerKeyFileInputRef.current.value = "";
  };

  const importedBankHref = useMemo(() => {
    if (!savedSummary) return "/questoes";
    const params = new URLSearchParams();
    if (savedSummary.banca) params.set("banca", savedSummary.banca);
    if (savedSummary.ano) params.set("ano", String(savedSummary.ano));
    const qs = params.toString();
    return qs ? `/questoes?${qs}` : "/questoes";
  }, [savedSummary]);

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      {/* Page Header + Switch back to /cadastro */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-teal-700 uppercase">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Importação Assistida por IA</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900 sm:text-3xl">
            Importar Provas com Gemini
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Extraia questões de PDF ou texto e classifique automaticamente nos{" "}
            <strong className="font-mono text-slate-700">
              {topics.length}
            </strong>{" "}
            temas de{" "}
            <span className="font-mono text-xs text-slate-600">
              public.topics
            </span>
            .
          </p>
        </div>

        <Link
          href="/cadastro"
          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:self-auto"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Cadastro manual</span>
        </Link>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="animate-fade-in flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Warnings Banner */}
      {warnings.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
          <p className="font-semibold">Avisos durante a extração:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Batch Save Completion Card */}
      {savedSummary && (
        <div className="animate-fade-in rounded-2xl border border-emerald-200 bg-emerald-50/75 p-6 text-center shadow-2xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="mt-3 text-xl font-semibold text-emerald-950">
            Importação salva no Supabase!
          </h2>
          <p className="mt-1 text-sm text-emerald-900">
            <strong className="font-mono">{savedSummary.questionsCount}</strong>{" "}
            {savedSummary.questionsCount === 1
              ? "questão salva"
              : "questões salvas"}
            {savedSummary.flashcardsCount > 0 && (
              <>
                {" "}
                e{" "}
                <strong className="font-mono">
                  {savedSummary.flashcardsCount}
                </strong>{" "}
                {savedSummary.flashcardsCount === 1
                  ? "flashcard vinculado"
                  : "flashcards vinculados"}
              </>
            )}
            .
          </p>

          <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <Link
              href={importedBankHref}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 sm:w-auto"
            >
              <span>Ver questões importadas</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            {savedSummary.flashcardsCount > 0 && (
              <Link
                href="/flashcards"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 transition-colors hover:bg-emerald-50 sm:w-auto"
              >
                <Layers className="h-4 w-4" />
                <span>Revisar flashcards</span>
              </Link>
            )}
            {examPdf && (
              <button
                type="button"
                onClick={handleContinueSamePdf}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-100 sm:w-auto"
              >
                <span>Próxima faixa (mesmo PDF)</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleResetFlow}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
            >
              <span>Importar outra prova</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 1: Input Form */}
      {!drafts && !savedSummary && (
        <form
          onSubmit={handleExtract}
          className="space-y-6 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6"
        >
          {/* Banca, Ano & Faixa de questões */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="import-banca"
                className="block text-sm font-semibold text-slate-900"
              >
                Banca
              </label>
              <input
                id="import-banca"
                type="text"
                value={banca}
                onChange={(e) => setBanca(e.target.value)}
                placeholder="Ex.: ENARE, USP-SP"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="import-ano"
                className="block text-sm font-semibold text-slate-900"
              >
                Ano
              </label>
              <input
                id="import-ano"
                type="number"
                inputMode="numeric"
                min={1990}
                max={2035}
                value={ano}
                onChange={(e) => setAno(e.target.value)}
                placeholder="2025"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="import-question-range"
                className="block text-sm font-semibold text-slate-900"
              >
                Faixa de questões{" "}
                <span className="font-normal text-slate-400">(opcional)</span>
              </label>
              <input
                id="import-question-range"
                type="text"
                value={questionRange}
                onChange={(e) => setQuestionRange(e.target.value)}
                placeholder="Ex.: 1 a 15, 16 a 30"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>
          </div>
          <p className="-mt-3 text-xs text-slate-500">
            Dica: para provas completas (60–100 questões), envie o mesmo PDF em
            blocos usando a faixa (ex.:{" "}
            <span className="font-mono text-slate-700">1 a 15</span>, depois{" "}
            <span className="font-mono text-slate-700">16 a 30</span>) para
            extração rápida em poucos segundos.
          </p>

          {/* Exam Source Mode Switcher */}
          <div>
            <span className="block text-sm font-semibold text-slate-900">
              Conteúdo da prova
            </span>
            <div
              role="tablist"
              aria-label="Modo de envio da prova"
              className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
            >
              <button
                id="import-mode-pdf"
                type="button"
                role="tab"
                aria-selected={sourceMode === "pdf"}
                onClick={() => {
                  setSourceMode("pdf");
                  setError(null);
                }}
                className={`flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  sourceMode === "pdf"
                    ? "bg-white text-teal-800 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Upload className="h-4 w-4" />
                <span>Enviar PDF</span>
              </button>
              <button
                id="import-mode-text"
                type="button"
                role="tab"
                aria-selected={sourceMode === "text"}
                onClick={() => {
                  setSourceMode("text");
                  setError(null);
                }}
                className={`flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all sm:text-sm ${
                  sourceMode === "text"
                    ? "bg-white text-teal-800 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>Colar texto</span>
              </button>
            </div>

            {sourceMode === "pdf" ? (
              <div className="mt-3 space-y-2">
                <input
                  ref={examFileInputRef}
                  id="input-exam-pdf"
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    setExamPdf(e.target.files?.[0] ?? null);
                    setError(null);
                  }}
                  className="sr-only"
                />

                {examPdf ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-5 w-5 shrink-0 text-teal-700" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-teal-950">
                          {examPdf.name}
                        </p>
                        <p className="font-mono text-xs text-teal-700">
                          {formatBytesMb(examPdf.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setExamPdf(null);
                        if (examFileInputRef.current) {
                          examFileInputRef.current.value = "";
                        }
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-700"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Remover</span>
                    </button>
                  </div>
                ) : (
                  <label
                    htmlFor="input-exam-pdf"
                    className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 px-4 py-8 text-center transition-colors hover:border-teal-400 hover:bg-teal-50/30"
                  >
                    <Upload className="h-7 w-7 text-teal-700" />
                    <span className="mt-2.5 text-sm font-semibold text-slate-800">
                      Toque para selecionar o PDF da prova
                    </span>
                    <span className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
                      Limite total de <strong>4 MB</strong> (plano gratuito da
                      Vercel). Provas muito grandes podem ser divididas por
                      blocos de páginas (ex.: 15 a 25 questões por envio).
                    </span>
                  </label>
                )}
              </div>
            ) : (
              <div className="mt-3">
                <textarea
                  id="input-raw-text"
                  rows={8}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Cole aqui o texto copiado de uma ou várias questões da prova (com enunciado e alternativas A–D ou A–E)..."
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Optional Answer Key: BOTH PDF + Text supported */}
          <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/55 p-4">
            <div>
              <span className="block text-sm font-semibold text-slate-900">
                Gabarito definitivo da banca{" "}
                <span className="font-normal text-slate-400">(opcional)</span>
              </span>
              <p className="mt-0.5 text-xs text-slate-500">
                Envie o PDF do gabarito oficial e/ou cole o texto (ex.:{" "}
                <span className="font-mono">1-A, 2-C, 3-ANULADA</span>). A IA
                cruza pelo número da questão e desmarca automaticamente as
                anuladas.
              </p>
            </div>

            {/* Answer Key PDF Upload */}
            <div>
              <input
                ref={answerKeyFileInputRef}
                id="input-answer-key-pdf"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => {
                  setAnswerKeyPdf(e.target.files?.[0] ?? null);
                  setError(null);
                }}
                className="sr-only"
              />

              {answerKeyPdf ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-emerald-700" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {answerKeyPdf.name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {formatBytesMb(answerKeyPdf.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAnswerKeyPdf(null);
                      if (answerKeyFileInputRef.current) {
                        answerKeyFileInputRef.current.value = "";
                      }
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:text-rose-700"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Remover</span>
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="input-answer-key-pdf"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50/40 hover:text-teal-900"
                >
                  <Upload className="h-3.5 w-3.5 text-teal-700" />
                  <span>Anexar PDF do gabarito definitivo</span>
                </label>
              )}
            </div>

            {/* Answer Key Pasted Text */}
            <div>
              <label htmlFor="input-answer-key-text" className="sr-only">
                Texto do gabarito
              </label>
              <textarea
                id="input-answer-key-text"
                rows={2}
                value={answerKeyText}
                onChange={(e) => setAnswerKeyText(e.target.value)}
                placeholder="Ou cole o gabarito aqui: 1-A, 2-C, 3-ANULADA, 4-E..."
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            {/* Combined PDF size meter */}
            {totalPdfBytes > 0 && (
              <div
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                  exceedsUploadLimit
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                <span>Tamanho total dos PDFs anexados:</span>
                <strong className="font-mono">
                  {formatBytesMb(totalPdfBytes)} / 4,00 MB
                </strong>
              </div>
            )}
          </div>

          {/* Flashcard Drafts Checkbox */}
          <label
            htmlFor="checkbox-generate-flashcards"
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 transition-colors hover:bg-slate-50/70"
          >
            <input
              id="checkbox-generate-flashcards"
              type="checkbox"
              checked={generateFlashcards}
              onChange={(e) => setGenerateFlashcards(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span className="block">
              <span className="block text-sm font-semibold text-slate-900">
                Gerar rascunho de 1 flashcard por questão
              </span>
              <span className="mt-0.5 block text-xs text-slate-500">
                Cria um cartão estilo Anki (frente/verso +{" "}
                <span className="font-mono">#perene</span>/
                <span className="font-mono">#volatil</span>) já pronto para ser
                vinculado à questão ao salvar.
              </span>
            </span>
          </label>

          {/* Submit Extract Button */}
          <button
            id="btn-extract-gemini"
            type="submit"
            disabled={isExtracting || exceedsUploadLimit}
            className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-all hover:bg-teal-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isExtracting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Analisando prova e classificando nos temas...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>Extrair e classificar com IA</span>
              </>
            )}
          </button>
        </form>
      )}

      {/* STEP 2: Batch Review */}
      {drafts && (
        <div className="space-y-4">
          {/* Batch Review Toolbar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  Revisão em lote:{" "}
                  <strong className="font-mono text-teal-700">
                    {selectedCount}/{drafts.length}
                  </strong>{" "}
                  selecionadas
                </span>
                {usedModel && (
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                    {usedModel}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                {selectedFlashcardsCount > 0 && (
                  <span>
                    {selectedFlashcardsCount}{" "}
                    {selectedFlashcardsCount === 1
                      ? "flashcard vinculado"
                      : "flashcards vinculados"}
                  </span>
                )}
                {annulledCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800">
                    <Ban className="h-3 w-3" />
                    <span>
                      {annulledCount}{" "}
                      {annulledCount === 1
                        ? "anulada desmarcada"
                        : "anuladas desmarcadas"}
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleToggleAllValid(selectedCount === 0)}
                className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              >
                {selectedCount === 0
                  ? "Selecionar válidas"
                  : "Desmarcar todas"}
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  const discardedUrls = drafts.flatMap(
                    (d) => d.imageUrls ?? []
                  );
                  if (discardedUrls.length > 0) {
                    void removeUploadedImages(discardedUrls);
                  }
                  setDrafts(null);
                }}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                Voltar
              </button>
              <button
                id="btn-save-batch"
                type="button"
                disabled={isSaving || selectedCount === 0}
                onClick={() => void handleSaveSelected()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>
                      {saveProgress
                        ? `Salvando ${saveProgress.done}/${saveProgress.total}...`
                        : "Salvando..."}
                    </span>
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    <span>Salvar selecionadas no banco</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Editable Draft Cards */}
          <div className="space-y-4">
            {drafts.map((draft, idx) => (
              <DraftQuestionCard
                key={draft.tempId}
                draft={draft}
                index={idx}
                topics={topics}
                onChange={(updater) => updateDraft(draft.tempId, updater)}
                onRemoveImage={(url) => {
                  void removeUploadedImages([url]);
                }}
              />
            ))}
          </div>

          {/* Bottom Save CTA for long batches */}
          {drafts.length >= 3 && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={isSaving || selectedCount === 0}
                onClick={() => void handleSaveSelected()}
                className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      {saveProgress
                        ? `Salvando ${saveProgress.done}/${saveProgress.total}...`
                        : "Salvando..."}
                    </span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>
                      Salvar {selectedCount}{" "}
                      {selectedCount === 1
                        ? "questão selecionada"
                        : "questões selecionadas"}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function DraftQuestionCard({
  draft,
  index,
  topics,
  onChange,
  onRemoveImage,
}: {
  draft: ImportedQuestionDraft;
  index: number;
  topics: Topic[];
  onChange: (
    updater: (prev: ImportedQuestionDraft) => ImportedQuestionDraft
  ) => void;
  onRemoveImage: (url: string) => void;
}) {
  const areaTopics = useMemo(
    () => topics.filter((t) => t.area === draft.area),
    [topics, draft.area]
  );

  const specialties = useMemo(() => {
    const set = new Set<string>();
    for (const t of areaTopics) {
      if (t.specialty) set.add(t.specialty);
    }
    if (draft.specialty) set.add(draft.specialty);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [areaTopics, draft.specialty]);

  const filteredTopics = useMemo(() => {
    if (!draft.specialty) return areaTopics;
    return areaTopics.filter((t) => t.specialty === draft.specialty);
  }, [areaTopics, draft.specialty]);

  const handleOptionEdit = (optIdx: number, text: string) => {
    onChange((prev) => {
      const nextOpts = prev.options.map((item, i) =>
        i === optIdx ? text : item
      ) as QuestionOptions;
      return { ...prev, options: nextOpts };
    });
  };

  const toggleTag = () => {
    onChange((prev) => ({
      ...prev,
      tag: prev.tag === "perene" ? "volatil" : "perene",
    }));
  };

  return (
    <article
      className={`rounded-2xl border bg-white p-5 shadow-2xs transition-all sm:p-6 ${
        draft.isAnnulled
          ? "border-rose-200/90 bg-rose-50/20"
          : draft.selected
            ? "border-slate-200/90"
            : "border-slate-200/70 opacity-65"
      }`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={draft.selected}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, selected: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <span className="font-mono text-xs font-semibold text-slate-700">
              {draft.questionNumber
                ? formatQuestionNumberLabel(draft.questionNumber)
                : `#${String(index + 1).padStart(2, "0")}`}
            </span>
          </label>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1 text-[11px] font-medium text-slate-500">
            <span>Nº prova:</span>
            <input
              type="text"
              value={draft.questionNumber ?? ""}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  questionNumber: e.target.value,
                }))
              }
              placeholder="—"
              aria-label="Número original da questão na prova"
              className="w-12 bg-transparent font-mono text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
          </label>

          {draft.isAnnulled && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
              <Ban className="h-3 w-3" />
              <span>Anulada</span>
            </span>
          )}

          {draft.topicWarning && !draft.topicId && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900">
              <AlertTriangle className="h-3 w-3" />
              <span>Selecionar subtema</span>
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={toggleTag}
          title="Clique para alternar entre #perene e #volatil"
          className="cursor-pointer transition-opacity hover:opacity-80"
        >
          <TagBadge tag={draft.tag} showHint />
        </button>
      </div>

      {/* Cascading Taxonomy Selectors */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div>
          <label className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Grande Área
          </label>
          <select
            value={draft.area}
            onChange={(e) => {
              const nextArea = e.target.value as GrandeArea;
              onChange((prev) => ({
                ...prev,
                area: nextArea,
                specialty: "",
                topicId: "",
                subtema: "",
              }));
            }}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
          >
            {GRANDE_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Especialidade
          </label>
          <select
            value={draft.specialty}
            onChange={(e) => {
              const nextSpec = e.target.value;
              onChange((prev) => ({
                ...prev,
                specialty: nextSpec,
                topicId: "",
                subtema: "",
              }));
            }}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
          >
            <option value="">Todas de {draft.area}</option>
            {specialties.map((spec) => (
              <option key={spec} value={spec}>
                {spec}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Subtema (public.topics)
          </label>
          <select
            value={draft.topicId}
            onChange={(e) => {
              const nextId = e.target.value;
              const matched = areaTopics.find((t) => t.id === nextId);
              onChange((prev) => ({
                ...prev,
                topicId: nextId,
                specialty: matched?.specialty ?? prev.specialty,
                subtema: matched?.name ?? "",
                topicWarning: !matched,
              }));
            }}
            className={`mt-1 w-full rounded-xl border px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none ${
              draft.topicWarning && !draft.topicId
                ? "border-amber-300 bg-amber-50/40"
                : "border-slate-200 bg-slate-50/50"
            }`}
          >
            <option value="">Selecionar subtema...</option>
            {filteredTopics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {draft.specialty
                  ? topic.name
                  : `${topic.specialty} · ${topic.name}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Statement */}
      <div className="mt-4">
        <label className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
          Enunciado
        </label>
        <textarea
          rows={3}
          value={draft.statement}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, statement: e.target.value }))
          }
          className="mt-1 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-800 focus:border-teal-600 focus:outline-none"
        />
      </div>

      {/* Imagens opcionais (colar print do PDF com Ctrl+V ou anexar arquivo) */}
      <div className="mt-3.5">
        <QuestionImagesField
          imageUrls={draft.imageUrls ?? []}
          onChange={(nextUrls) =>
            onChange((prev) => ({ ...prev, imageUrls: nextUrls }))
          }
          onRemoveImage={onRemoveImage}
          compact
        />
      </div>

      {/* Alternatives + Correct Answer Toggle */}
      <div className="mt-4 space-y-2">
        <span className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
          Alternativas (toque na letra para ajustar o gabarito)
        </span>
        {draft.options.map((optText, optIdx) => {
          const letter = OPTION_LETTERS[optIdx] ?? String(optIdx + 1);
          const isCorrect = optIdx === draft.correctIndex;
          return (
            <div key={letter} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({ ...prev, correctIndex: optIdx }))
                }
                aria-pressed={isCorrect}
                title={`Marcar alternativa ${letter} como gabarito`}
                className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-all ${
                  isCorrect
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                }`}
              >
                {isCorrect ? <Check className="h-4 w-4" /> : letter}
              </button>
              <input
                type="text"
                value={optText}
                onChange={(e) => handleOptionEdit(optIdx, e.target.value)}
                className={`w-full rounded-xl border px-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-teal-600 focus:outline-none ${
                  isCorrect
                    ? "border-emerald-300 bg-emerald-50/35 font-medium"
                    : "border-slate-200 bg-white"
                }`}
              />
            </div>
          );
        })}
      </div>

      {/* Explanation + Extra Tags */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Explicação / Gabarito comentado
          </label>
          <textarea
            rows={2}
            value={draft.explanation}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, explanation: e.target.value }))
            }
            className="mt-1 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Tags extras
          </label>
          <input
            type="text"
            value={draft.extraTags.join(", ")}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                extraTags: e.target.value
                  .split(",")
                  .map((s) => s.trim().replace(/^#/, ""))
                  .filter(Boolean),
              }))
            }
            placeholder="ECG, urgência"
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-teal-600 focus:outline-none"
          />
        </div>
      </div>

      {/* Optional Flashcard Draft */}
      {draft.flashcard && (
        <div className="mt-4 rounded-xl border border-teal-200/75 bg-teal-50/40 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-teal-950">
              <input
                type="checkbox"
                checked={draft.flashcard.include}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    flashcard: prev.flashcard
                      ? { ...prev.flashcard, include: e.target.checked }
                      : undefined,
                  }))
                }
                className="h-3.5 w-3.5 rounded border-teal-300 text-teal-700 focus:ring-teal-600"
              />
              <Layers className="h-3.5 w-3.5 text-teal-700" />
              <span>Salvar flashcard vinculado</span>
            </label>

            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  flashcard: prev.flashcard
                    ? {
                        ...prev.flashcard,
                        tag:
                          prev.flashcard.tag === "perene"
                            ? ("volatil" as KnowledgeTag)
                            : ("perene" as KnowledgeTag),
                      }
                    : undefined,
                }))
              }
              className="cursor-pointer"
            >
              <TagBadge tag={draft.flashcard.tag} />
            </button>
          </div>

          {draft.flashcard.include && (
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-[10px] font-semibold tracking-wide text-teal-800/80 uppercase">
                  Frente
                </label>
                <textarea
                  rows={2}
                  value={draft.flashcard.front}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      flashcard: prev.flashcard
                        ? { ...prev.flashcard, front: e.target.value }
                        : undefined,
                    }))
                  }
                  className="mt-1 w-full resize-y rounded-lg border border-teal-200/80 bg-white px-2.5 py-1.5 text-xs leading-relaxed text-slate-800 focus:border-teal-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold tracking-wide text-teal-800/80 uppercase">
                  Verso
                </label>
                <textarea
                  rows={2}
                  value={draft.flashcard.back}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      flashcard: prev.flashcard
                        ? { ...prev.flashcard, back: e.target.value }
                        : undefined,
                    }))
                  }
                  className="mt-1 w-full resize-y rounded-lg border border-teal-200/80 bg-white px-2.5 py-1.5 text-xs leading-relaxed text-slate-800 focus:border-teal-600 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
