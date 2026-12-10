import type { Metadata } from "next";
import { QuestionBank } from "@/components/QuestionBank";

export const metadata: Metadata = {
  title: "Banco de Questões",
  description:
    "Questões de residência médica filtráveis por Grande Área com feedback imediato.",
};

export default function QuestoesPage() {
  return <QuestionBank />;
}
