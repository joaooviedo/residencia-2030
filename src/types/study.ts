import type { Card, Grade } from "ts-fsrs";

export const GRANDE_AREAS = [
  "Clínica Médica",
  "Cirurgia",
  "GO",
  "Pediatria",
  "Preventiva",
] as const;

export type GrandeArea = (typeof GRANDE_AREAS)[number];

export type KnowledgeTag = "perene" | "volatil";

export type QuestionOptions =
  | [string, string, string, string]
  | [string, string, string, string, string];

export interface Topic {
  id: string;
  area: GrandeArea;
  specialty: string;
  name: string;
}

export interface QuestionAttempt {
  id: string;
  questionId: string;
  selectedIndex: number;
  isCorrect: boolean;
  createdAt: string;
}

export interface QuestionNote {
  questionId: string;
  content: string;
  updatedAt: string;
}

export interface Question {
  id: string;
  area: GrandeArea;
  tag: KnowledgeTag;
  statement: string;
  options: QuestionOptions;
  correctIndex: number;
  explanation?: string;
  banca?: string;
  ano?: number;
  questionNumber?: string;
  specialty?: string;
  topicId?: string;
  subtema?: string;
  extraTags?: string[];
  imageUrls?: string[];
  createdAt: string;
}

export interface Flashcard {
  id: string;
  area: GrandeArea;
  tag: KnowledgeTag;
  front: string;
  back: string;
  sourceQuestionId?: string;
  fsrsCard: Card;
  createdAt: string;
}

export interface NewQuestionInput {
  area: GrandeArea;
  tag: KnowledgeTag;
  statement: string;
  options: QuestionOptions;
  correctIndex: number;
  explanation?: string;
  banca?: string;
  ano?: number;
  questionNumber?: string;
  specialty?: string;
  topicId?: string;
  subtema?: string;
  extraTags?: string[];
  imageUrls?: string[];
}

export type UpdateQuestionInput = NewQuestionInput;

export interface NewFlashcardInput {
  area: GrandeArea;
  tag: KnowledgeTag;
  front: string;
  back: string;
  sourceQuestionId?: string;
}

export interface LastReviewSummary {
  cardId: string;
  frontPreview: string;
  rating: Grade;
  ratingLabel: string;
  intervalLabel: string;
}

export const OPTION_LETTERS = ["A", "B", "C", "D", "E"] as const;

export const KNOWLEDGE_TAG_META: Record<
  KnowledgeTag,
  {
    hashtag: string;
    label: string;
    shortDescription: string;
    description: string;
  }
> = {
  perene: {
    hashtag: "#perene",
    label: "Perene",
    shortDescription: "Conceito base",
    description: "Fisiopatologia, semiologia, anatomia ou mecanismo clássico.",
  },
  volatil: {
    hashtag: "#volatil",
    label: "Volátil",
    shortDescription: "Diretriz sujeita a mudança",
    description: "Protocolos, fluxogramas, vacinas ou esquemas que atualizam.",
  },
};
