import type { Metadata } from "next";
import { QuickAddForm } from "@/components/QuickAddForm";

export const metadata: Metadata = {
  title: "Cadastro Rápido",
  description:
    "Adicione novas questões ou flashcards definindo a Grande Área e a tag #perene ou #volatil.",
};

export default function CadastroPage() {
  return <QuickAddForm />;
}
