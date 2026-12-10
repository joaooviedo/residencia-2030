import type { Metadata } from "next";
import { StatsDashboard } from "@/components/StatsDashboard";

export const metadata: Metadata = {
  title: "Estatísticas",
  description:
    "Guia estatístico das bancas, ofensiva de estudos, desempenho dos últimos 7 dias e revisão inteligente de pontos fracos.",
};

export default function EstatisticasPage() {
  return <StatsDashboard />;
}
