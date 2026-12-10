import type { Metadata } from "next";
import { ImportQuestionsFlow } from "@/components/ImportQuestionsFlow";

export const metadata: Metadata = {
  title: "Importar Provas com IA",
  description:
    "Extraia questões de provas de residência médica (PDF ou texto) com Gemini e classifique automaticamente nos temas.",
};

export default function ImportarPage() {
  return <ImportQuestionsFlow />;
}
