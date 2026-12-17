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
import type { User } from "@supabase/supabase-js";
import type { Grade } from "ts-fsrs";
import { SEED_BASE_DATE } from "@/data/seed";
import {
  applyFsrsReview,
  formatIntervalPt,
  getRatingLabel,
  isCardReadyForSession,
} from "@/lib/fsrs";
import {
  deleteQuestionImagesFromStorage,
  uploadQuestionImage as uploadQuestionImageToStorage,
  type UploadedQuestionImage,
} from "@/lib/questionImages";
import { createClient } from "@/lib/supabase/client";
import {
  deleteQuestion as deleteQuestionInDb,
  fetchStudyData,
  insertFlashcard,
  insertQuestion,
  insertQuestionAttempt,
  seedInitialStudyData,
  updateQuestion as updateQuestionInDb,
  upsertFlashcardProgress,
  upsertQuestionNote,
} from "@/lib/supabase/studyRepository";
import type {
  Flashcard,
  LastReviewSummary,
  NewFlashcardInput,
  NewQuestionInput,
  Question,
  QuestionAttempt,
  QuestionNote,
  Topic,
  UpdateQuestionInput,
} from "@/types/study";

interface StudyStoreValue {
  user: User | null;
  isLoading: boolean;
  isSeeding: boolean;
  error: string | null;
  topics: Topic[];
  questions: Question[];
  questionNotes: Record<string, QuestionNote>;
  answers: Record<string, number>;
  attempts: QuestionAttempt[];
  flashcards: Flashcard[];
  flashcardActivityDates: string[];
  referenceNow: Date;
  dueFlashcardsCount: number;
  sessionReviewsCount: number;
  lastReview: LastReviewSummary | null;
  syncClock: () => void;
  refreshData: () => Promise<void>;
  seedSampleData: () => Promise<void>;
  signOut: () => Promise<void>;
  answerQuestion: (questionId: string, selectedIndex: number) => void;
  resetQuestionAnswer: (questionId: string) => void;
  reviewFlashcard: (cardId: string, grade: Grade) => void;
  addQuestion: (input: NewQuestionInput) => Promise<Question>;
  updateQuestion: (
    questionId: string,
    input: UpdateQuestionInput
  ) => Promise<Question>;
  deleteQuestion: (questionId: string) => Promise<void>;
  saveQuestionNote: (
    questionId: string,
    content: string
  ) => Promise<QuestionNote | null>;
  uploadQuestionImage: (file: File) => Promise<UploadedQuestionImage>;
  removeUploadedImages: (urls: string[]) => Promise<void>;
  addFlashcard: (input: NewFlashcardInput) => Promise<Flashcard>;
}

const StudyStoreContext = createContext<StudyStoreValue | null>(null);

export function StudyStoreProvider({ children }: { children: ReactNode }) {
  const supabase = useMemo(() => createClient(), []);

  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSeeding, setIsSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [topics, setTopics] = useState<Topic[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionNotes, setQuestionNotes] = useState<
    Record<string, QuestionNote>
  >({});
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [attempts, setAttempts] = useState<QuestionAttempt[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [flashcardActivityDates, setFlashcardActivityDates] = useState<
    string[]
  >([]);
  const [referenceNow, setReferenceNow] = useState<Date>(SEED_BASE_DATE);
  const [sessionReviewsCount, setSessionReviewsCount] = useState(0);
  const [lastReview, setLastReview] = useState<LastReviewSummary | null>(null);

  const loadForUser = useCallback(
    async (activeUser: User | null) => {
      if (!activeUser) {
        setTopics([]);
        setQuestions([]);
        setQuestionNotes({});
        setFlashcards([]);
        setAnswers({});
        setAttempts([]);
        setFlashcardActivityDates([]);
        setLastReview(null);
        setSessionReviewsCount(0);
        setError(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);
      try {
        const data = await fetchStudyData(supabase, activeUser.id);
        setTopics(data.topics);
        setQuestions(data.questions);
        setQuestionNotes(data.questionNotes);
        setFlashcards(data.flashcards);
        setAnswers(data.answers);
        setAttempts(data.attempts);
        setFlashcardActivityDates(data.flashcardActivityDates);
        setReferenceNow(new Date());
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Não foi possível carregar os dados do Supabase.";
        setError(message);
      } finally {
        setIsLoading(false);
      }
    },
    [supabase]
  );

  useEffect(() => {
    let active = true;

    const init = async () => {
      const {
        data: { user: initialUser },
      } = await supabase.auth.getUser();
      if (!active) return;
      setUser(initialUser);
      await loadForUser(initialUser);
    };

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setUser((prev) => {
        if (prev?.id === nextUser?.id) return prev;
        void loadForUser(nextUser);
        return nextUser;
      });
    });

    const intervalId = window.setInterval(() => {
      setReferenceNow(new Date());
    }, 30_000);

    return () => {
      active = false;
      subscription.unsubscribe();
      window.clearInterval(intervalId);
    };
  }, [supabase, loadForUser]);

  const syncClock = useCallback(() => {
    setReferenceNow(new Date());
  }, []);

  const refreshData = useCallback(async () => {
    await loadForUser(user);
  }, [loadForUser, user]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setTopics([]);
    setQuestions([]);
    setQuestionNotes({});
    setFlashcards([]);
    setAnswers({});
    setAttempts([]);
    setFlashcardActivityDates([]);
    setLastReview(null);
    setSessionReviewsCount(0);
    setError(null);
  }, [supabase]);

  const answerQuestion = useCallback(
    (questionId: string, selectedIndex: number) => {
      setAnswers((prev) => ({
        ...prev,
        [questionId]: selectedIndex,
      }));

      if (!user) return;
      const question = questions.find((q) => q.id === questionId);
      if (!question) return;

      const isCorrect = selectedIndex === question.correctIndex;
      const optimisticId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const optimisticAttempt: QuestionAttempt = {
        id: optimisticId,
        questionId,
        selectedIndex,
        isCorrect,
        createdAt: new Date().toISOString(),
      };

      setAttempts((prev) => [optimisticAttempt, ...prev]);
      setError(null);

      void insertQuestionAttempt(supabase, {
        userId: user.id,
        questionId,
        selectedIndex,
        isCorrect,
      })
        .then((savedAttempt) => {
          setAttempts((prev) =>
            prev.map((item) => (item.id === optimisticId ? savedAttempt : item))
          );
        })
        .catch((err: unknown) => {
          setAttempts((prev) =>
            prev.filter((item) => item.id !== optimisticId)
          );
          setError(
            err instanceof Error
              ? err.message
              : "Erro ao registrar resposta no banco."
          );
        });
    },
    [questions, supabase, user]
  );

  const resetQuestionAnswer = useCallback((questionId: string) => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  }, []);

  const reviewFlashcard = useCallback(
    (cardId: string, grade: Grade) => {
      const target = flashcards.find((card) => card.id === cardId);
      if (!target) return;

      const now = new Date();
      const nowIso = now.toISOString();
      const { card: updatedFsrsCard } = applyFsrsReview(
        target.fsrsCard,
        grade,
        now
      );

      setFlashcards((prev) =>
        prev.map((card) =>
          card.id === cardId
            ? {
                ...card,
                fsrsCard: updatedFsrsCard,
              }
            : card
        )
      );

      setFlashcardActivityDates((prev) => [nowIso, ...prev]);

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

      setReferenceNow(now);
      setSessionReviewsCount((count) => count + 1);

      if (!user) return;
      setError(null);

      void upsertFlashcardProgress(supabase, {
        userId: user.id,
        flashcardId: cardId,
        fsrsCard: updatedFsrsCard,
      }).catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "Erro ao salvar progresso FSRS no banco."
        );
      });
    },
    [flashcards, supabase, user]
  );

  const addQuestion = useCallback(
    async (input: NewQuestionInput): Promise<Question> => {
      if (!user) {
        throw new Error("Você precisa estar autenticado para salvar questões.");
      }

      const created = await insertQuestion(supabase, user.id, input);
      setQuestions((prev) => [created, ...prev]);
      return created;
    },
    [supabase, user]
  );

  const updateQuestion = useCallback(
    async (
      questionId: string,
      input: UpdateQuestionInput
    ): Promise<Question> => {
      if (!user) {
        throw new Error("Você precisa estar autenticado para editar questões.");
      }

      const previousQuestion = questions.find((q) => q.id === questionId);
      const topicsById = new Map(topics.map((t) => [t.id, t]));
      const updated = await updateQuestionInDb(
        supabase,
        questionId,
        input,
        topicsById
      );

      const previousUrls = previousQuestion?.imageUrls ?? [];
      const nextUrlSet = new Set(updated.imageUrls ?? []);
      const removedUrls = previousUrls.filter((url) => !nextUrlSet.has(url));
      if (removedUrls.length > 0) {
        void deleteQuestionImagesFromStorage(supabase, removedUrls);
      }

      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? updated : q))
      );
      setAnswers((prev) => {
        const selected = prev[questionId];
        if (selected !== undefined && selected >= updated.options.length) {
          const next = { ...prev };
          delete next[questionId];
          return next;
        }
        return prev;
      });
      return updated;
    },
    [questions, supabase, topics, user]
  );

  const deleteQuestion = useCallback(
    async (questionId: string): Promise<void> => {
      if (!user) {
        throw new Error(
          "Você precisa estar autenticado para excluir questões."
        );
      }

      const targetQuestion = questions.find((q) => q.id === questionId);
      await deleteQuestionInDb(supabase, questionId);

      if (targetQuestion?.imageUrls && targetQuestion.imageUrls.length > 0) {
        void deleteQuestionImagesFromStorage(supabase, targetQuestion.imageUrls);
      }

      setQuestions((prev) => prev.filter((q) => q.id !== questionId));
      setQuestionNotes((prev) => {
        if (!(questionId in prev)) return prev;
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
      setAnswers((prev) => {
        if (!(questionId in prev)) return prev;
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
      setAttempts((prev) => prev.filter((a) => a.questionId !== questionId));
      setFlashcards((prev) =>
        prev.map((fc) =>
          fc.sourceQuestionId === questionId
            ? { ...fc, sourceQuestionId: undefined }
            : fc
        )
      );
    },
    [questions, supabase, user]
  );

  const saveQuestionNote = useCallback(
    async (
      questionId: string,
      content: string
    ): Promise<QuestionNote | null> => {
      if (!user) {
        throw new Error(
          "Você precisa estar autenticado para salvar anotações pessoais."
        );
      }

      const saved = await upsertQuestionNote(supabase, {
        userId: user.id,
        questionId,
        content,
      });

      setQuestionNotes((prev) => {
        if (!saved) {
          if (!(questionId in prev)) return prev;
          const next = { ...prev };
          delete next[questionId];
          return next;
        }
        return {
          ...prev,
          [questionId]: saved,
        };
      });

      return saved;
    },
    [supabase, user]
  );

  const uploadQuestionImage = useCallback(
    async (file: File): Promise<UploadedQuestionImage> => {
      if (!user) {
        throw new Error("Você precisa estar autenticado para enviar imagens.");
      }
      return uploadQuestionImageToStorage(supabase, user.id, file);
    },
    [supabase, user]
  );

  const removeUploadedImages = useCallback(
    async (urls: string[]): Promise<void> => {
      if (!user || urls.length === 0) return;
      await deleteQuestionImagesFromStorage(supabase, urls);
    },
    [supabase, user]
  );

  const addFlashcard = useCallback(
    async (input: NewFlashcardInput): Promise<Flashcard> => {
      if (!user) {
        throw new Error(
          "Você precisa estar autenticado para salvar flashcards."
        );
      }

      const created = await insertFlashcard(supabase, user.id, input);
      setReferenceNow(new Date());
      setFlashcards((prev) => [created, ...prev]);
      return created;
    },
    [supabase, user]
  );

  const seedSampleData = useCallback(async () => {
    if (!user) return;
    setIsSeeding(true);
    setError(null);
    try {
      await seedInitialStudyData(supabase, user.id);
      await loadForUser(user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível popular os exemplos iniciais."
      );
    } finally {
      setIsSeeding(false);
    }
  }, [loadForUser, supabase, user]);

  const dueFlashcardsCount = useMemo(() => {
    return flashcards.filter((card) =>
      isCardReadyForSession(card.fsrsCard, referenceNow)
    ).length;
  }, [flashcards, referenceNow]);

  const value = useMemo<StudyStoreValue>(
    () => ({
      user,
      isLoading,
      isSeeding,
      error,
      topics,
      questions,
      questionNotes,
      answers,
      attempts,
      flashcards,
      flashcardActivityDates,
      referenceNow,
      dueFlashcardsCount,
      sessionReviewsCount,
      lastReview,
      syncClock,
      refreshData,
      seedSampleData,
      signOut,
      answerQuestion,
      resetQuestionAnswer,
      reviewFlashcard,
      addQuestion,
      updateQuestion,
      deleteQuestion,
      saveQuestionNote,
      uploadQuestionImage,
      removeUploadedImages,
      addFlashcard,
    }),
    [
      user,
      isLoading,
      isSeeding,
      error,
      topics,
      questions,
      questionNotes,
      answers,
      attempts,
      flashcards,
      flashcardActivityDates,
      referenceNow,
      dueFlashcardsCount,
      sessionReviewsCount,
      lastReview,
      syncClock,
      refreshData,
      seedSampleData,
      signOut,
      answerQuestion,
      resetQuestionAnswer,
      reviewFlashcard,
      addQuestion,
      updateQuestion,
      deleteQuestion,
      saveQuestionNote,
      uploadQuestionImage,
      removeUploadedImages,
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
