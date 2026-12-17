"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Layers,
  Loader2,
  MinusCircle,
  PlusCircle,
  Sparkles,
} from "lucide-react";
import { TagBadge } from "@/components/Badges";
import { QuestionImagesField } from "@/components/QuestionImagesField";
import { useStudyStore } from "@/context/StudyStoreContext";
import {
  formatQuestionNumberLabel,
  normalizeQuestionNumber,
} from "@/lib/questionNumber";
import {
  GRANDE_AREAS,
  KNOWLEDGE_TAG_META,
  OPTION_LETTERS,
  type GrandeArea,
  type KnowledgeTag,
  type QuestionOptions,
} from "@/types/study";

type EntryMode = "question" | "flashcard";

const CUSTOM_TOPIC_VALUE = "__custom__";

export function QuickAddForm() {
  const {
    topics,
    questions,
    addQuestion,
    addFlashcard,
    removeUploadedImages,
  } = useStudyStore();

  const [mode, setMode] = useState<EntryMode>("question");
  const [area, setArea] = useState<GrandeArea>("Clínica Médica");
  const [tag, setTag] = useState<KnowledgeTag>("perene");

  // Question fields
  const [banca, setBanca] = useState("");
  const [ano, setAno] = useState("");
  const [questionNumber, setQuestionNumber] = useState("");
  const [selectedSpecialty, setSelectedSpecialty] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [manualSubtema, setManualSubtema] = useState("");
  const [extraTagsInput, setExtraTagsInput] = useState("");
  const [statement, setStatement] = useState("");
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [options, setOptions] = useState<string[]>(["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState<number>(0);
  const [explanation, setExplanation] = useState("");

  // Flashcard fields
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [sourceQuestionId, setSourceQuestionId] = useState("");

  // UI feedback
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<{
    type: EntryMode;
    area: GrandeArea;
    tag: KnowledgeTag;
  } | null>(null);

  const hasFifthOption = options.length === 5;

  // Cascading topics for the selected Grande Área
  const areaTopics = useMemo(
    () => topics.filter((topic) => topic.area === area),
    [topics, area]
  );

  const availableSpecialties = useMemo(() => {
    const set = new Set<string>();
    for (const topic of areaTopics) {
      if (topic.specialty) set.add(topic.specialty);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [areaTopics]);

  const filteredTopics = useMemo(() => {
    if (!selectedSpecialty) return areaTopics;
    return areaTopics.filter((topic) => topic.specialty === selectedSpecialty);
  }, [areaTopics, selectedSpecialty]);

  const handleAreaSelect = (nextArea: GrandeArea) => {
    setArea(nextArea);
    setSelectedSpecialty("");
    setSelectedTopicId("");
    setManualSubtema("");
  };

  const handleSpecialtyChange = (nextSpecialty: string) => {
    setSelectedSpecialty(nextSpecialty);
    setSelectedTopicId("");
  };

  const handleTopicChange = (nextTopicId: string) => {
    setSelectedTopicId(nextTopicId);
    if (nextTopicId && nextTopicId !== CUSTOM_TOPIC_VALUE) {
      const matched = areaTopics.find((t) => t.id === nextTopicId);
      if (matched && !selectedSpecialty) {
        setSelectedSpecialty(matched.specialty);
      }
      setManualSubtema("");
    }
  };

  const toggleFifthOption = () => {
    setError(null);
    if (hasFifthOption) {
      setOptions((prev) => prev.slice(0, 4));
      if (correctIndex === 4) {
        setCorrectIndex(0);
      }
    } else {
      setOptions((prev) => [...prev, ""]);
    }
  };

  const handleOptionChange = (index: number, value: string) => {
    setOptions((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSavedFeedback(null);

    if (mode === "question") {
      if (!statement.trim()) {
        setError("Preencha o enunciado da questão.");
        return;
      }

      const trimmedOptions = options.map((opt) => opt.trim());
      if (trimmedOptions.some((opt) => !opt)) {
        setError(
          `Preencha todas as ${trimmedOptions.length} alternativas (ou remova a alternativa E se a banca tiver apenas 4).`
        );
        return;
      }

      let parsedYear: number | undefined;
      if (ano.trim()) {
        const numericYear = Number(ano.trim());
        if (
          !Number.isInteger(numericYear) ||
          numericYear < 1990 ||
          numericYear > 2035
        ) {
          setError("Informe um ano válido (ex.: 2025) ou deixe em branco.");
          return;
        }
        parsedYear = numericYear;
      }

      const matchedTopic =
        selectedTopicId && selectedTopicId !== CUSTOM_TOPIC_VALUE
          ? areaTopics.find((t) => t.id === selectedTopicId)
          : undefined;

      const resolvedSpecialty =
        matchedTopic?.specialty || selectedSpecialty.trim() || undefined;
      const resolvedSubtema =
        matchedTopic?.name || manualSubtema.trim() || undefined;

      const parsedExtraTags = extraTagsInput
        .split(",")
        .map((item) => item.trim().replace(/^#/, ""))
        .filter((item) => item.length > 0);

      setIsSubmitting(true);
      try {
        await addQuestion({
          area,
          tag,
          statement,
          options: trimmedOptions as QuestionOptions,
          correctIndex,
          explanation: explanation.trim() || undefined,
          banca: banca.trim() || undefined,
          ano: parsedYear,
          questionNumber: normalizeQuestionNumber(questionNumber),
          specialty: resolvedSpecialty,
          topicId: matchedTopic?.id,
          subtema: resolvedSubtema,
          extraTags: parsedExtraTags.length > 0 ? parsedExtraTags : undefined,
          imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
        });

        setStatement("");
        setImageUrls([]);
        setOptions(hasFifthOption ? ["", "", "", "", ""] : ["", "", "", ""]);
        setCorrectIndex(0);
        setExplanation("");
        setBanca("");
        setAno("");
        setQuestionNumber("");
        setSelectedSpecialty("");
        setSelectedTopicId("");
        setManualSubtema("");
        setExtraTagsInput("");
        setSavedFeedback({ type: "question", area, tag });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível salvar a questão no Supabase."
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Flashcard validation
    if (!front.trim() || !back.trim()) {
      setError("Preencha a frente e o verso do flashcard.");
      return;
    }

    setIsSubmitting(true);
    try {
      await addFlashcard({
        area,
        tag,
        front,
        back,
        sourceQuestionId: sourceQuestionId || undefined,
      });

      setFront("");
      setBack("");
      setSourceQuestionId("");
      setSavedFeedback({ type: "flashcard", area, tag });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar o flashcard no Supabase."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const showManualSubtemaInput =
    areaTopics.length === 0 || selectedTopicId === CUSTOM_TOPIC_VALUE;

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
          Cadastro Rápido
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Adicione uma nova questão ou flashcard compartilhado com o grupo.
        </p>
      </div>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Tipo de item para cadastrar"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200/90 bg-slate-100/80 p-1.5 sm:gap-2"
      >
        <button
          id="mode-question"
          type="button"
          role="tab"
          aria-selected={mode === "question"}
          onClick={() => {
            setMode("question");
            setError(null);
            setSavedFeedback(null);
          }}
          className={`flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-semibold transition-all sm:gap-2 sm:px-4 sm:text-sm ${
            mode === "question"
              ? "bg-white text-teal-800 shadow-xs ring-1 ring-slate-200/80"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <BookOpenCheck className="h-4 w-4 shrink-0" />
          <span className="truncate">Nova Questão</span>
        </button>
        <button
          id="mode-flashcard"
          type="button"
          role="tab"
          aria-selected={mode === "flashcard"}
          onClick={() => {
            setMode("flashcard");
            setError(null);
            setSavedFeedback(null);
          }}
          className={`flex min-h-[46px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-semibold transition-all sm:gap-2 sm:px-4 sm:text-sm ${
            mode === "flashcard"
              ? "bg-white text-teal-800 shadow-xs ring-1 ring-slate-200/80"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Layers className="h-4 w-4 shrink-0" />
          <span className="truncate">Novo Flashcard</span>
        </button>
        <Link
          id="mode-import-ai"
          href="/importar"
          className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-semibold text-teal-800 transition-all hover:bg-white/80 sm:gap-2 sm:px-4 sm:text-sm"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-teal-700" />
          <span className="truncate">Importar IA</span>
        </Link>
      </div>

      {/* Saved Confirmation Banner */}
      {savedFeedback && (
        <div className="animate-fade-in flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="text-sm text-emerald-950">
              <p className="font-semibold">
                {savedFeedback.type === "question"
                  ? "Questão adicionada ao banco!"
                  : "Flashcard adicionado à fila FSRS!"}
              </p>
              <p className="mt-0.5 text-xs text-emerald-800">
                {savedFeedback.area} ·{" "}
                <span className="font-mono">
                  {KNOWLEDGE_TAG_META[savedFeedback.tag].hashtag}
                </span>
              </p>
            </div>
          </div>

          <Link
            href={
              savedFeedback.type === "question" ? "/questoes" : "/flashcards"
            }
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800"
          >
            <span>
              {savedFeedback.type === "question"
                ? "Ver no Banco"
                : "Revisar agora"}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Main Form Card */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6"
      >
        {/* 1. Grande Área */}
        <fieldset>
          <legend className="text-sm font-semibold text-slate-900">
            Grande Área
          </legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {GRANDE_AREAS.map((item) => {
              const active = area === item;
              return (
                <button
                  key={item}
                  id={`select-area-${item.toLowerCase().replace(/\s+/g, "-")}`}
                  type="button"
                  onClick={() => handleAreaSelect(item)}
                  className={`cursor-pointer rounded-full border px-3.5 py-2 text-sm font-medium transition-all ${
                    active
                      ? "border-teal-700 bg-teal-700 text-white shadow-2xs"
                      : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* 2. Knowledge Tag (#perene / #volatil) */}
        <fieldset>
          <legend className="text-sm font-semibold text-slate-900">
            Estabilidade do Conteúdo
          </legend>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(["perene", "volatil"] as KnowledgeTag[]).map((item) => {
              const active = tag === item;
              const meta = KNOWLEDGE_TAG_META[item];
              return (
                <button
                  key={item}
                  id={`select-tag-${item}`}
                  type="button"
                  onClick={() => setTag(item)}
                  className={`flex cursor-pointer flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-all ${
                    active
                      ? item === "perene"
                        ? "border-emerald-500 bg-emerald-50/40 ring-1 ring-emerald-500/30"
                        : "border-amber-500 bg-amber-50/50 ring-1 ring-amber-500/30"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <span className="flex w-full items-center justify-between">
                    <TagBadge tag={item} />
                    {active && (
                      <Check
                        className={`h-4 w-4 ${
                          item === "perene"
                            ? "text-emerald-600"
                            : "text-amber-600"
                        }`}
                      />
                    )}
                  </span>
                  <span className="block">
                    <span className="block text-xs font-semibold text-slate-800">
                      {meta.shortDescription}
                    </span>
                    <span className="mt-0.5 block text-xs leading-snug text-slate-500">
                      {meta.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <hr className="border-slate-100" />

        {/* 3. Specific Mode Fields */}
        {mode === "question" ? (
          <div className="space-y-5">
            {/* Cascading Taxonomy: Especialidade -> Subtema (public.topics) */}
            {areaTopics.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="select-specialty"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Especialidade{" "}
                    <span className="text-slate-400">(opcional)</span>
                  </label>
                  <select
                    id="select-specialty"
                    value={selectedSpecialty}
                    onChange={(e) => handleSpecialtyChange(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
                  >
                    <option value="">Todas de {area}</option>
                    {availableSpecialties.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="select-topic"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Subtema <span className="text-slate-400">(taxonomia)</span>
                  </label>
                  <select
                    id="select-topic"
                    value={selectedTopicId}
                    onChange={(e) => handleTopicChange(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
                  >
                    <option value="">Selecionar subtema...</option>
                    {filteredTopics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {selectedSpecialty
                          ? topic.name
                          : `${topic.specialty} · ${topic.name}`}
                      </option>
                    ))}
                    <option value={CUSTOM_TOPIC_VALUE}>
                      Outro (digitar manualmente)
                    </option>
                  </select>
                </div>
              </div>
            )}

            {/* Metadata row: Banca, Ano, Nº na prova */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="input-banca"
                  className="block text-xs font-medium text-slate-600"
                >
                  Banca <span className="text-slate-400">(opcional)</span>
                </label>
                <input
                  id="input-banca"
                  type="text"
                  value={banca}
                  onChange={(e) => setBanca(e.target.value)}
                  placeholder="Ex.: USP-SP, ENARE"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="input-ano"
                  className="block text-xs font-medium text-slate-600"
                >
                  Ano <span className="text-slate-400">(opcional)</span>
                </label>
                <input
                  id="input-ano"
                  type="number"
                  inputMode="numeric"
                  min={1990}
                  max={2035}
                  value={ano}
                  onChange={(e) => setAno(e.target.value)}
                  placeholder="2025"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="input-question-number"
                  className="block text-xs font-medium text-slate-600"
                >
                  Nº na prova <span className="text-slate-400">(opcional)</span>
                </label>
                <input
                  id="input-question-number"
                  type="text"
                  inputMode="numeric"
                  value={questionNumber}
                  onChange={(e) => setQuestionNumber(e.target.value)}
                  placeholder="Ex.: 14"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
                />
              </div>
            </div>

            {/* Secondary metadata row: Tags extras (+ Subtema manual when shown) */}
            <div
              className={`grid grid-cols-1 gap-3 ${
                showManualSubtemaInput ? "sm:grid-cols-2" : ""
              }`}
            >
              <div>
                <label
                  htmlFor="input-extra-tags"
                  className="block text-xs font-medium text-slate-600"
                >
                  Tags extras <span className="text-slate-400">(opcional)</span>
                </label>
                <input
                  id="input-extra-tags"
                  type="text"
                  value={extraTagsInput}
                  onChange={(e) => setExtraTagsInput(e.target.value)}
                  placeholder="Ex.: ECG, urgência"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
                />
              </div>

              {showManualSubtemaInput && (
                <div>
                  <label
                    htmlFor="input-subtema"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Subtema manual{" "}
                    <span className="text-slate-400">(opcional)</span>
                  </label>
                  <input
                    id="input-subtema"
                    type="text"
                    value={manualSubtema}
                    onChange={(e) => setManualSubtema(e.target.value)}
                    placeholder="Ex.: Insuficiência Cardíaca"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Enunciado */}
            <div>
              <label
                htmlFor="input-statement"
                className="block text-sm font-semibold text-slate-900"
              >
                Enunciado da questão
              </label>
              <textarea
                id="input-statement"
                rows={4}
                value={statement}
                onChange={(e) => setStatement(e.target.value)}
                placeholder="Descreva o caso clínico e a pergunta..."
                className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            {/* Imagens da questão */}
            <QuestionImagesField
              imageUrls={imageUrls}
              onChange={setImageUrls}
              onRemoveImage={(url) => {
                void removeUploadedImages([url]);
              }}
              enableGlobalPaste={mode === "question"}
              disabled={isSubmitting}
            />

            {/* Alternatives (4 or 5) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  Alternativas{" "}
                  <span className="font-normal text-slate-500">
                    (toque na letra para marcar o gabarito)
                  </span>
                </span>

                <button
                  id="btn-toggle-option-e"
                  type="button"
                  onClick={toggleFifthOption}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  {hasFifthOption ? (
                    <>
                      <MinusCircle className="h-3.5 w-3.5 text-slate-500" />
                      <span>Usar 4 alternativas (A–D)</span>
                    </>
                  ) : (
                    <>
                      <PlusCircle className="h-3.5 w-3.5 text-teal-700" />
                      <span>Adicionar alternativa E</span>
                    </>
                  )}
                </button>
              </div>

              <div className="mt-3 space-y-2.5">
                {options.map((value, idx) => {
                  const letter = OPTION_LETTERS[idx];
                  const isCorrect = correctIndex === idx;

                  return (
                    <div key={letter} className="flex items-center gap-2.5">
                      <button
                        type="button"
                        id={`mark-correct-${letter.toLowerCase()}`}
                        onClick={() => setCorrectIndex(idx)}
                        title={`Marcar alternativa ${letter} como correta`}
                        aria-label={`Marcar alternativa ${letter} como gabarito`}
                        aria-pressed={isCorrect}
                        className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border font-mono text-xs font-semibold transition-all ${
                          isCorrect
                            ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        {letter}
                      </button>

                      <input
                        id={`input-option-${letter.toLowerCase()}`}
                        type="text"
                        value={value}
                        onChange={(e) =>
                          handleOptionChange(idx, e.target.value)
                        }
                        placeholder={`Alternativa ${letter}${
                          isCorrect ? " (Gabarito)" : ""
                        }`}
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none ${
                          isCorrect
                            ? "border-emerald-300 bg-emerald-50/30"
                            : "border-slate-200 bg-white"
                        }`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Explanation */}
            <div>
              <label
                htmlFor="input-explanation"
                className="block text-sm font-semibold text-slate-900"
              >
                Comentário do gabarito{" "}
                <span className="font-normal text-slate-400">(opcional)</span>
              </label>
              <textarea
                id="input-explanation"
                rows={3}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder="Explique resumidamente por que o gabarito está correto..."
                className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>
          </div>
        ) : (
          /* Flashcard fields */
          <div className="space-y-5">
            <div>
              <label
                htmlFor="input-front"
                className="block text-sm font-semibold text-slate-900"
              >
                Frente do cartão (Pergunta / Estímulo)
              </label>
              <textarea
                id="input-front"
                rows={3}
                value={front}
                onChange={(e) => setFront(e.target.value)}
                placeholder="Ex.: Qual o antibiótico de escolha na profilaxia intraparto para EGB em gestante alérgica sem anafilaxia?"
                className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="input-back"
                className="block text-sm font-semibold text-slate-900"
              >
                Verso do cartão (Resposta / Pérola clínica)
              </label>
              <textarea
                id="input-back"
                rows={4}
                value={back}
                onChange={(e) => setBack(e.target.value)}
                placeholder="Ex.: Cefazolina 2 g IV de ataque seguida de 1 g IV a cada 8 horas até o parto."
                className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="select-source-question"
                className="block text-sm font-semibold text-slate-900"
              >
                Vincular a uma questão de origem{" "}
                <span className="font-normal text-slate-400">(opcional)</span>
              </label>
              <select
                id="select-source-question"
                value={sourceQuestionId}
                onChange={(e) => setSourceQuestionId(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              >
                <option value="">Sem vínculo com questão</option>
                {questions.map((q) => {
                  const prefix = [
                    q.banca,
                    q.ano,
                    q.questionNumber
                      ? formatQuestionNumberLabel(q.questionNumber)
                      : undefined,
                    q.subtema,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  const snippet =
                    q.statement.length > 52
                      ? `${q.statement.slice(0, 52).trim()}…`
                      : q.statement;
                  return (
                    <option key={q.id} value={q.id}>
                      {prefix ? `${prefix} — ${snippet}` : `${q.area} — ${snippet}`}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
        )}

        {/* Validation Error */}
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800"
          >
            {error}
          </p>
        )}

        {/* Submit */}
        <button
          id="btn-submit-quick-add"
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-all hover:bg-teal-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Salvando no banco...</span>
            </>
          ) : (
            <span>
              {mode === "question"
                ? "Salvar questão no banco"
                : "Salvar flashcard"}
            </span>
          )}
        </button>
      </form>
    </section>
  );
}
