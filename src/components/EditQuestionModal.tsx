"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Check,
  Loader2,
  MinusCircle,
  PlusCircle,
  Save,
  X,
} from "lucide-react";
import { TagBadge } from "@/components/Badges";
import { QuestionImagesField } from "@/components/QuestionImagesField";
import { useStudyStore } from "@/context/StudyStoreContext";
import { normalizeQuestionNumber } from "@/lib/questionNumber";
import {
  GRANDE_AREAS,
  KNOWLEDGE_TAG_META,
  OPTION_LETTERS,
  type GrandeArea,
  type KnowledgeTag,
  type Question,
  type QuestionOptions,
  type Topic,
  type UpdateQuestionInput,
} from "@/types/study";

const CUSTOM_TOPIC_VALUE = "__custom__";

interface EditQuestionModalProps {
  question: Question;
  topics: Topic[];
  onClose: () => void;
  onSave: (
    questionId: string,
    input: UpdateQuestionInput
  ) => Promise<Question>;
}

export function EditQuestionModal({
  question,
  topics,
  onClose,
  onSave,
}: EditQuestionModalProps) {
  const { removeUploadedImages } = useStudyStore();
  const uploadedInSessionRef = useRef<Set<string>>(new Set());

  const initialMatchedTopic = question.topicId
    ? topics.find((t) => t.id === question.topicId)
    : undefined;
  const hasInitialManualSubtema =
    !initialMatchedTopic && Boolean(question.subtema?.trim());

  const [area, setArea] = useState<GrandeArea>(question.area);
  const [tag, setTag] = useState<KnowledgeTag>(question.tag);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>(
    initialMatchedTopic?.specialty ?? question.specialty ?? ""
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    initialMatchedTopic?.id ??
      (hasInitialManualSubtema ? CUSTOM_TOPIC_VALUE : "")
  );
  const [manualSubtema, setManualSubtema] = useState<string>(
    hasInitialManualSubtema ? (question.subtema ?? "") : ""
  );
  const [banca, setBanca] = useState<string>(question.banca ?? "");
  const [ano, setAno] = useState<string>(
    question.ano ? String(question.ano) : ""
  );
  const [questionNumber, setQuestionNumber] = useState<string>(
    question.questionNumber ?? ""
  );
  const [extraTagsInput, setExtraTagsInput] = useState<string>(
    question.extraTags?.join(", ") ?? ""
  );
  const [statement, setStatement] = useState<string>(question.statement);
  const [imageUrls, setImageUrls] = useState<string[]>(
    question.imageUrls ?? []
  );
  const [options, setOptions] = useState<string[]>([...question.options]);
  const [correctIndex, setCorrectIndex] = useState<number>(
    question.correctIndex
  );
  const [explanation, setExplanation] = useState<string>(
    question.explanation ?? ""
  );

  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const hasFifthOption = options.length === 5;

  const handleCancel = useCallback(() => {
    if (uploadedInSessionRef.current.size > 0) {
      const unsaved = Array.from(uploadedInSessionRef.current);
      uploadedInSessionRef.current.clear();
      void removeUploadedImages(unsaved);
    }
    onClose();
  }, [onClose, removeUploadedImages]);

  // Close on Escape (when not saving) & lock background scroll
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSaving) {
        handleCancel();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleCancel, isSaving]);

  const areaTopics = useMemo(
    () => topics.filter((topic) => topic.area === area),
    [topics, area]
  );

  const availableSpecialties = useMemo(() => {
    const set = new Set<string>();
    for (const topic of areaTopics) {
      if (topic.specialty) set.add(topic.specialty);
    }
    if (selectedSpecialty) set.add(selectedSpecialty);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [areaTopics, selectedSpecialty]);

  const filteredTopics = useMemo(() => {
    if (!selectedSpecialty) return areaTopics;
    return areaTopics.filter((topic) => topic.specialty === selectedSpecialty);
  }, [areaTopics, selectedSpecialty]);

  const showManualSubtemaInput =
    areaTopics.length === 0 || selectedTopicId === CUSTOM_TOPIC_VALUE;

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
    setOptions((prev) =>
      prev.map((item, idx) => (idx === index ? value : item))
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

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

    setIsSaving(true);
    try {
      await onSave(question.id, {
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
      uploadedInSessionRef.current.clear();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar as alterações da questão."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-question-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          handleCancel();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-[2px] sm:p-6"
    >
      <form
        onSubmit={handleSubmit}
        className="animate-fade-in flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        {/* Sticky Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 sm:px-6">
          <div>
            <h2
              id="edit-question-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Editar questão
            </h2>
            <p className="text-xs text-slate-500">
              Ajuste metadados, número na prova, enunciado, gabarito ou
              comentário.
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleCancel}
            aria-label="Fechar modal de edição"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Grande Área */}
          <fieldset>
            <legend className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Grande Área
            </legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {GRANDE_AREAS.map((item) => {
                const active = area === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => handleAreaSelect(item)}
                    className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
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

          {/* 2. Knowledge Tag */}
          <fieldset>
            <legend className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Estabilidade do Conteúdo
            </legend>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(["perene", "volatil"] as KnowledgeTag[]).map((item) => {
                const active = tag === item;
                const meta = KNOWLEDGE_TAG_META[item];
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setTag(item)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all ${
                      active
                        ? item === "perene"
                          ? "border-emerald-500 bg-emerald-50/45 ring-1 ring-emerald-500/25"
                          : "border-amber-500 bg-amber-50/55 ring-1 ring-amber-500/25"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <span className="flex flex-col gap-1">
                      <TagBadge tag={item} />
                      <span className="text-[11px] text-slate-500">
                        {meta.shortDescription}
                      </span>
                    </span>
                    {active && (
                      <Check
                        className={`h-4 w-4 shrink-0 ${
                          item === "perene"
                            ? "text-emerald-600"
                            : "text-amber-600"
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* 3. Banca, Ano & Nº na prova */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="edit-banca"
                className="block text-xs font-medium text-slate-600"
              >
                Banca <span className="text-slate-400">(opcional)</span>
              </label>
              <input
                id="edit-banca"
                type="text"
                value={banca}
                onChange={(e) => setBanca(e.target.value)}
                placeholder="Ex.: USP-SP, ENARE"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-ano"
                className="block text-xs font-medium text-slate-600"
              >
                Ano <span className="text-slate-400">(opcional)</span>
              </label>
              <input
                id="edit-ano"
                type="number"
                inputMode="numeric"
                min={1990}
                max={2035}
                value={ano}
                onChange={(e) => setAno(e.target.value)}
                placeholder="2025"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="edit-question-number"
                className="block text-xs font-medium text-slate-600"
              >
                Nº na prova <span className="text-slate-400">(opcional)</span>
              </label>
              <input
                id="edit-question-number"
                type="text"
                inputMode="numeric"
                value={questionNumber}
                onChange={(e) => setQuestionNumber(e.target.value)}
                placeholder="Ex.: 14"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>
          </div>

          {/* 4. Taxonomy: Especialidade & Subtema */}
          {areaTopics.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="edit-specialty"
                  className="block text-xs font-medium text-slate-600"
                >
                  Especialidade{" "}
                  <span className="text-slate-400">(opcional)</span>
                </label>
                <select
                  id="edit-specialty"
                  value={selectedSpecialty}
                  onChange={(e) => handleSpecialtyChange(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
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
                  htmlFor="edit-topic"
                  className="block text-xs font-medium text-slate-600"
                >
                  Subtema <span className="text-slate-400">(taxonomia)</span>
                </label>
                <select
                  id="edit-topic"
                  value={selectedTopicId}
                  onChange={(e) => handleTopicChange(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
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

          {/* 5. Extra Tags (+ optional Manual Subtema) */}
          <div
            className={`grid grid-cols-1 gap-3 ${
              showManualSubtemaInput ? "sm:grid-cols-2" : ""
            }`}
          >
            <div>
              <label
                htmlFor="edit-extra-tags"
                className="block text-xs font-medium text-slate-600"
              >
                Tags extras <span className="text-slate-400">(opcional)</span>
              </label>
              <input
                id="edit-extra-tags"
                type="text"
                value={extraTagsInput}
                onChange={(e) => setExtraTagsInput(e.target.value)}
                placeholder="Ex.: ECG, urgência"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
              />
            </div>

            {showManualSubtemaInput && (
              <div>
                <label
                  htmlFor="edit-manual-subtema"
                  className="block text-xs font-medium text-slate-600"
                >
                  Subtema manual{" "}
                  <span className="text-slate-400">(opcional)</span>
                </label>
                <input
                  id="edit-manual-subtema"
                  type="text"
                  value={manualSubtema}
                  onChange={(e) => setManualSubtema(e.target.value)}
                  placeholder="Ex.: Insuficiência Cardíaca"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* 6. Enunciado */}
          <div>
            <label
              htmlFor="edit-statement"
              className="block text-xs font-semibold tracking-wide text-slate-500 uppercase"
            >
              Enunciado
            </label>
            <textarea
              id="edit-statement"
              rows={4}
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
            />
          </div>

          {/* 6b. Imagens da questão */}
          <QuestionImagesField
            imageUrls={imageUrls}
            onChange={setImageUrls}
            onSessionUpload={(url) => {
              uploadedInSessionRef.current.add(url);
            }}
            onRemoveImage={(url) => {
              if (uploadedInSessionRef.current.has(url)) {
                uploadedInSessionRef.current.delete(url);
                void removeUploadedImages([url]);
              }
            }}
            enableGlobalPaste
            disabled={isSaving}
          />

          {/* 7. Alternativas */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Alternativas{" "}
                <span className="font-normal normal-case text-slate-400">
                  (toque na letra para ajustar o gabarito)
                </span>
              </span>

              <button
                type="button"
                onClick={toggleFifthOption}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
              >
                {hasFifthOption ? (
                  <>
                    <MinusCircle className="h-3.5 w-3.5 text-slate-500" />
                    <span>Usar 4 (A–D)</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="h-3.5 w-3.5 text-teal-700" />
                    <span>Adicionar E</span>
                  </>
                )}
              </button>
            </div>

            <div className="mt-2.5 space-y-2">
              {options.map((value, idx) => {
                const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
                const isCorrect = correctIndex === idx;

                return (
                  <div key={letter} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCorrectIndex(idx)}
                      title={`Marcar alternativa ${letter} como gabarito`}
                      aria-label={`Marcar alternativa ${letter} como gabarito`}
                      aria-pressed={isCorrect}
                      className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border font-mono text-xs font-semibold transition-all ${
                        isCorrect
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-2xs"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      {letter}
                    </button>

                    <input
                      type="text"
                      value={value}
                      onChange={(e) => handleOptionChange(idx, e.target.value)}
                      placeholder={`Alternativa ${letter}${
                        isCorrect ? " (Gabarito)" : ""
                      }`}
                      className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none ${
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

          {/* 8. Comentário do gabarito */}
          <div>
            <label
              htmlFor="edit-explanation"
              className="block text-xs font-semibold tracking-wide text-slate-500 uppercase"
            >
              Comentário do gabarito{" "}
              <span className="font-normal normal-case text-slate-400">
                (opcional)
              </span>
            </label>
            <textarea
              id="edit-explanation"
              rows={3}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Explique resumidamente por que o gabarito está correto..."
              className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
            />
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200/80 bg-slate-50/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleCancel}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            id="btn-save-edit-question"
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Salvando...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>Salvar alterações</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
