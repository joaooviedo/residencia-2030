"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Layers,
  Loader2,
  Lock,
  Pencil,
  Save,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { TagBadge } from "@/components/Badges";
import type {
  Flashcard,
  KnowledgeTag,
  NewFlashcardInput,
  Question,
  QuestionNote,
} from "@/types/study";

interface QuestionPersonalNoteProps {
  question: Question;
  savedNote?: QuestionNote;
  onSaveNote: (
    questionId: string,
    content: string
  ) => Promise<QuestionNote | null>;
  onCreateFlashcard: (input: NewFlashcardInput) => Promise<Flashcard>;
}

function buildDefaultFlashcardFront(question: Question): string {
  const topicLabel = question.subtema || question.specialty;
  if (topicLabel) {
    return `${topicLabel}: qual o ponto-chave ou pegadinha?`;
  }
  return "";
}

export function QuestionPersonalNote({
  question,
  savedNote,
  onSaveNote,
  onCreateFlashcard,
}: QuestionPersonalNoteProps) {
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [draftContent, setDraftContent] = useState(savedNote?.content ?? "");
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [noteSavedToast, setNoteSavedToast] = useState(false);

  // Inline "Virar flashcard" composer state
  const [isFlashcardOpen, setIsFlashcardOpen] = useState(false);
  const [cardFront, setCardFront] = useState("");
  const [cardBack, setCardBack] = useState("");
  const [cardTag, setCardTag] = useState<KnowledgeTag>(question.tag);
  const [isCreatingCard, setIsCreatingCard] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [cardCreatedSuccess, setCardCreatedSuccess] = useState(false);

  const openNoteEditor = () => {
    setDraftContent(savedNote?.content ?? "");
    setNoteError(null);
    setNoteSavedToast(false);
    setIsEditingNote(true);
  };

  const handleSaveNote = async () => {
    setNoteError(null);
    setNoteSavedToast(false);
    setIsSavingNote(true);
    try {
      await onSaveNote(question.id, draftContent);
      setIsEditingNote(false);
      if (draftContent.trim()) {
        setNoteSavedToast(true);
      }
    } catch (err) {
      setNoteError(
        err instanceof Error
          ? err.message
          : "Não foi possível salvar sua anotação pessoal."
      );
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleDeleteNote = async () => {
    setNoteError(null);
    setNoteSavedToast(false);
    setIsSavingNote(true);
    try {
      await onSaveNote(question.id, "");
      setDraftContent("");
      setIsEditingNote(false);
    } catch (err) {
      setNoteError(
        err instanceof Error
          ? err.message
          : "Não foi possível apagar sua anotação pessoal."
      );
    } finally {
      setIsSavingNote(false);
    }
  };

  const openFlashcardComposer = () => {
    const noteText = (isEditingNote ? draftContent : savedNote?.content ?? "").trim();
    setCardFront(buildDefaultFlashcardFront(question));
    setCardBack(noteText);
    setCardTag(question.tag);
    setCardError(null);
    setCardCreatedSuccess(false);
    setIsFlashcardOpen(true);
  };

  const handleCreateFlashcard = async () => {
    setCardError(null);
    const trimmedFront = cardFront.trim();
    const trimmedBack = cardBack.trim();

    if (!trimmedFront || !trimmedBack) {
      setCardError("Preencha a frente e o verso do flashcard.");
      return;
    }

    setIsCreatingCard(true);
    try {
      // Se o usuário editou a anotação e ainda não salvou, salva junto automaticamente
      if (
        isEditingNote &&
        draftContent.trim() !== (savedNote?.content ?? "").trim()
      ) {
        try {
          await onSaveNote(question.id, draftContent);
          setIsEditingNote(false);
        } catch {
          // Não bloqueia a criação do flashcard caso a tabela de notas ainda não exista
        }
      }

      await onCreateFlashcard({
        area: question.area,
        tag: cardTag,
        front: trimmedFront,
        back: trimmedBack,
        sourceQuestionId: question.id,
      });

      setIsFlashcardOpen(false);
      setCardCreatedSuccess(true);
    } catch (err) {
      setCardError(
        err instanceof Error
          ? err.message
          : "Não foi possível criar o flashcard."
      );
    } finally {
      setIsCreatingCard(false);
    }
  };

  const activeNoteText = isEditingNote
    ? draftContent.trim()
    : (savedNote?.content ?? "").trim();

  return (
    <div className="mt-4 border-t border-slate-100 pt-3">
      {/* Compact Trigger (no note yet & closed) */}
      {!savedNote && !isEditingNote && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            id={`btn-add-note-${question.id}`}
            type="button"
            onClick={openNoteEditor}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-amber-50/70 hover:text-amber-800"
          >
            <StickyNote className="h-3.5 w-3.5" />
            <span>Anotação pessoal (motivo do erro / pérola)</span>
          </button>

          {cardCreatedSuccess && (
            <Link
              href="/flashcards"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
            >
              <CheckCircle2 className="h-3 w-3" />
              <span>Flashcard criado · Revisar</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>
      )}

      {/* Saved Note Display (collapsed) */}
      {savedNote && !isEditingNote && (
        <div className="rounded-xl border border-amber-200/75 bg-amber-50/45 px-3.5 py-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-amber-900">
                <span className="inline-flex items-center gap-1">
                  <StickyNote className="h-3 w-3 text-amber-600" />
                  <span>Minha anotação</span>
                </span>
                <span
                  title="Visível apenas na sua conta"
                  className="inline-flex items-center gap-0.5 font-normal text-amber-700/80"
                >
                  <Lock className="h-2.5 w-2.5" />
                  <span>Privada</span>
                </span>
                {noteSavedToast && (
                  <span className="inline-flex items-center gap-0.5 text-emerald-700">
                    <Check className="h-3 w-3" />
                    <span>Salva</span>
                  </span>
                )}
              </div>
              <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                {savedNote.content}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={openFlashcardComposer}
                title="Criar um flashcard a partir desta anotação"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 transition-colors hover:bg-teal-50"
              >
                <Layers className="h-3 w-3" />
                <span>Virar flashcard</span>
              </button>
              <button
                type="button"
                onClick={openNoteEditor}
                title="Editar anotação pessoal"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-200/90 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-amber-50 hover:text-slate-900"
              >
                <Pencil className="h-3 w-3" />
                <span>Editar</span>
              </button>
            </div>
          </div>

          {cardCreatedSuccess && !isFlashcardOpen && (
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-amber-200/60 pt-2 text-[11px] text-emerald-800">
              <span className="inline-flex items-center gap-1 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>Flashcard criado e vinculado a esta questão!</span>
              </span>
              <Link
                href="/flashcards"
                className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
              >
                <span>Revisar</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Note Editor */}
      {isEditingNote && (
        <div className="animate-fade-in rounded-xl border border-amber-200/90 bg-amber-50/40 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-950">
              <StickyNote className="h-3.5 w-3.5 text-amber-600" />
              <span>Anotação pessoal</span>
              <span className="inline-flex items-center gap-0.5 font-normal text-amber-800/75">
                <Lock className="h-2.5 w-2.5" />
                <span>só você vê</span>
              </span>
            </span>
            <button
              type="button"
              disabled={isSavingNote}
              onClick={() => {
                setIsEditingNote(false);
                setNoteError(null);
              }}
              aria-label="Fechar editor de anotação"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <textarea
            autoFocus
            rows={2}
            value={draftContent}
            onChange={(e) => setDraftContent(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                void handleSaveNote();
              }
            }}
            placeholder="Ex.: Errei porque confundi síndrome nefrítica com nefrótica — lembrar de dismorfismo eritrocitário e hematúria..."
            className="mt-2 w-full resize-y rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
          />

          {noteError && (
            <p
              role="alert"
              className="mt-2 flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
              <span>{noteError}</span>
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {savedNote && (
                <button
                  type="button"
                  disabled={isSavingNote}
                  onClick={() => void handleDeleteNote()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Apagar</span>
                </button>
              )}
              <span className="hidden text-[10px] text-slate-400 sm:inline">
                Ctrl+Enter para salvar
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {activeNoteText.length > 0 && (
                <button
                  type="button"
                  disabled={isSavingNote}
                  onClick={openFlashcardComposer}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-800 transition-colors hover:bg-teal-50 disabled:opacity-50"
                >
                  <Layers className="h-3 w-3" />
                  <span>Virar flashcard</span>
                </button>
              )}
              <button
                type="button"
                disabled={isSavingNote}
                onClick={() => void handleSaveNote()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingNote ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-3 w-3" />
                    <span>Salvar nota</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline "Virar Flashcard" Composer */}
      {isFlashcardOpen && (
        <div className="animate-fade-in mt-2.5 rounded-xl border border-teal-200/90 bg-teal-50/45 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-950">
              <Layers className="h-3.5 w-3.5 text-teal-700" />
              <span>Transformar anotação em flashcard ({question.area})</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setCardTag((prev) =>
                    prev === "perene" ? "volatil" : "perene"
                  )
                }
                title="Clique para alternar entre #perene e #volatil"
                className="cursor-pointer transition-opacity hover:opacity-80"
              >
                <TagBadge tag={cardTag} />
              </button>
              <button
                type="button"
                disabled={isCreatingCard}
                onClick={() => setIsFlashcardOpen(false)}
                aria-label="Fechar criador de flashcard"
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-white hover:text-slate-800 disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="block text-[10px] font-semibold tracking-wide text-teal-900/80 uppercase">
                Frente (Pergunta / Gatilho)
              </label>
              <textarea
                rows={2}
                value={cardFront}
                onChange={(e) => setCardFront(e.target.value)}
                placeholder="Ex.: O que diferencia síndrome nefrítica de nefrótica na urinálise?"
                className="mt-1 w-full resize-y rounded-lg border border-teal-200/90 bg-white px-2.5 py-1.5 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold tracking-wide text-teal-900/80 uppercase">
                Verso (Resposta / Sua anotação)
              </label>
              <textarea
                rows={2}
                value={cardBack}
                onChange={(e) => setCardBack(e.target.value)}
                placeholder="Resposta concisa baseada na sua anotação..."
                className="mt-1 w-full resize-y rounded-lg border border-teal-200/90 bg-white px-2.5 py-1.5 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          {cardError && (
            <p
              role="alert"
              className="mt-2 flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
              <span>{cardError}</span>
            </p>
          )}

          <div className="mt-2.5 flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={isCreatingCard}
              onClick={() => setIsFlashcardOpen(false)}
              className="cursor-pointer rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isCreatingCard}
              onClick={() => void handleCreateFlashcard()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {isCreatingCard ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Criando...</span>
                </>
              ) : (
                <>
                  <Layers className="h-3.5 w-3.5" />
                  <span>Salvar na fila FSRS</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
