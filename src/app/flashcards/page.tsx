import type { Metadata } from "next";
import { FlashcardReview } from "@/components/FlashcardReview";

export const metadata: Metadata = {
  title: "Revisão de Flashcards",
  description:
    "Revisão de flashcards médicos estilo Anki com repetição espaçada FSRS e tags #perene e #volatil.",
};

export default function FlashcardsPage() {
  return <FlashcardReview />;
}
