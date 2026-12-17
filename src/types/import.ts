import type { GrandeArea, KnowledgeTag, QuestionOptions } from "@/types/study";

export const MAX_IMPORT_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (limite Vercel gratuito)

export interface ImportedFlashcardDraft {
  include: boolean;
  front: string;
  back: string;
  tag: KnowledgeTag;
}

export interface ImportedQuestionDraft {
  tempId: string;
  questionNumber?: string;
  selected: boolean;
  isAnnulled: boolean;
  statement: string;
  options: QuestionOptions;
  correctIndex: number;
  explanation: string;
  area: GrandeArea;
  specialty: string;
  topicId: string;
  subtema: string;
  tag: KnowledgeTag;
  extraTags: string[];
  imageUrls?: string[];
  banca: string;
  ano?: number;
  flashcard?: ImportedFlashcardDraft;
  topicWarning?: boolean;
}

export interface ImportQuestionsApiResponse {
  model: string;
  drafts: ImportedQuestionDraft[];
  warnings?: string[];
}
