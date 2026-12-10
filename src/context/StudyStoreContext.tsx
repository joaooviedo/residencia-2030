"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Grade } from "ts-fsrs";
import {
  INITIAL_QUESTIONS,
  SEED_BASE_DATE,
  createInitialFlashcards,
} from "@/data/seed";
import {
  applyFsrsReview,
  createNewFsrsCard,
  formatIntervalPt,
  getRatingLabel,
  isCardReadyForSession,
} from "@/lib/fsrs";
import type {
  Flashcard,
  LastReviewSummary,
  NewFlashcardInput,
  NewQuestionInput,
  Question,
} from "@/types/study";

interface StudyStoreValue {
  questions: Question[];
  answers: Record<string, number>;
  flashcards: Flashcard[];
  referenceNow: Date;
  dueFlashcardsCount: number;
  sessionReviewsCount: number;
  lastReview: LastReviewSummary | null;
  syncClock: () => void;
  answerQuestion: (questionId: string, selectedIndex: number) => void;
  resetQuestionAnswer: (questionId: string) => void;
  reviewFlashcard: (cardId: string, grade: Grade) => void;
  resetFlashcardQueue: () => void;
  addQuestion: (input: NewQuestionInput) => Question;
  addFlashcard: (input: NewFlashcardInput) => Flashcard;
}

const StudyStoreContext = createContext<StudyStoreValue | null>(null);

export function StudyStoreProvider({ children }: { children: ReactNode }) {
  const [questions, setQuestions] = useState<Question[]>(INITIAL_QUESTIONS);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flashcards, setFlashcards] = useState<Flashcard[]>(() =>
    createInitialFlashcards()
  );
  const [referenceNow, setReferenceNow] = useState<Date>(SEED_BASE_DATE);
  const [sessionReviewsCount, setSessionReviewsCount] = useState(0);
  const [lastReview, setLastReview] = useState<LastReviewSummary | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setReferenceNow(new Date());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const syncClock = useCallback(() => {
    setReferenceNow(new Date());
  }, []);

  const answerQuestion = useCallback(
    (questionId: string, selectedIndex: number) => {
      setAnswers((prev) => ({
        ...prev,
        [questionId]: selectedIndex,
      }));
    },
    []
  );

  const resetQuestionAnswer = useCallback((questionId: string) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  }, []);

  const reviewFlashcard = useCallback((cardId: string, grade: Grade) => {
    const now = new Date();

    setFlashcards((prev) => {
      const target = prev.find((card) => card.id === cardId);
      if (!target) return prev;

      const { card: updatedFsrsCard } = applyFsrsReview(
        target.fsrsCard,
        grade,
        now
      );

      setLastReview({
        cardId,
        frontPreview:
          target.front.length > 68
            ? `${target.front.slice(0, 68).trim()}…`
            : target.front,
        rating: grade,
        ratingLabel: getRatingLabel(grade),
        intervalLabel: formatIntervalPt(now, updatedFsrsCard.due),
      });

      return prev.map((card) =>
        card.id === cardId
          ? {
              ...card,
              fsrsCard: updatedFsrsCard,
            }
          : card
      );
    });

    setReferenceNow(now);
    setSessionReviewsCount((count) => count + 1);
  }, []);

  const resetFlashcardQueue = useCallback(() => {
    const now = new Date();
    setFlashcards((prev) =>
      prev.map((card, idx) => ({
        ...card,
        fsrsCard: createNewFsrsCard(
          new Date(now.getTime() - (prev.length - idx) * 1000)
        ),
      }))
    );
    setReferenceNow(now);
    setLastReview(null);
  }, []);

  const addQuestion = useCallback((input: NewQuestionInput): Question => {
    const created: Question = {
      id: `q-custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      area: input.area,
      tag: input.tag,
      statement: input.statement.trim(),
      options: input.options.map((opt) => opt.trim()) as Question["options"],
      correctIndex: input.correctIndex,
      explanation: input.explanation?.trim() || undefined,
      banca: input.banca?.trim() || undefined,
      ano: input.ano,
      subtema: input.subtema?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    setQuestions((prev) => [created, ...prev]);
    return created;
  }, []);

  const addFlashcard = useCallback((input: NewFlashcardInput): Flashcard => {
    const now = new Date();
    const created: Flashcard = {
      id: `fc-custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      area: input.area,
      tag: input.tag,
      front: input.front.trim(),
      back: input.back.trim(),
      sourceQuestionId: input.sourceQuestionId || undefined,
      fsrsCard: createNewFsrsCard(now),
      createdAt: now.toISOString(),
    };

    setReferenceNow(now);
    setFlashcards((prev) => [created, ...prev]);
    return created;
  }, []);

  const dueFlashcardsCount = useMemo(() => {
    return flashcards.filter((card) =>
      isCardReadyForSession(card.fsrsCard, referenceNow)
    ).length;
  }, [flashcards, referenceNow]);

  const value = useMemo<StudyStoreValue>(
    () => ({
      questions,
      answers,
      flashcards,
      referenceNow,
      dueFlashcardsCount,
      sessionReviewsCount,
      lastReview,
      syncClock,
      answerQuestion,
      resetQuestionAnswer,
      reviewFlashcard,
      resetFlashcardQueue,
      addQuestion,
      addFlashcard,
    }),
    [
      questions,
      answers,
      flashcards,
      referenceNow,
      dueFlashcardsCount,
      sessionReviewsCount,
      lastReview,
      syncClock,
      answerQuestion,
      resetQuestionAnswer,
      reviewFlashcard,
      resetFlashcardQueue,
      addQuestion,
      addFlashcard,
    ]
  );

  return (
    <StudyStoreContext.Provider value={value}>
      {children}
    </StudyStoreContext.Provider>
  );
}

export function useStudyStore(): StudyStoreValue {
  const ctx = useContext(StudyStoreContext);
  if (!ctx) {
    throw new Error("useStudyStore deve ser usado dentro de StudyStoreProvider");
  }
  return ctx;
}
