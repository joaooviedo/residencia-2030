import { RefreshCw, ShieldCheck } from "lucide-react";
import {
  KNOWLEDGE_TAG_META,
  type GrandeArea,
  type KnowledgeTag,
} from "@/types/study";

const AREA_DOT_COLORS: Record<GrandeArea, string> = {
  "Clínica Médica": "bg-teal-600",
  Cirurgia: "bg-sky-600",
  GO: "bg-rose-500",
  Pediatria: "bg-indigo-500",
  Preventiva: "bg-emerald-600",
};

export function AreaBadge({
  area,
  size = "sm",
}: {
  area: GrandeArea;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-50 font-medium text-slate-700 ${
        size === "sm" ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-xs"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${AREA_DOT_COLORS[area]}`}
        aria-hidden="true"
      />
      <span>{area}</span>
    </span>
  );
}

export function TagBadge({
  tag,
  showHint = false,
  size = "sm",
}: {
  tag: KnowledgeTag;
  showHint?: boolean;
  size?: "sm" | "md";
}) {
  const meta = KNOWLEDGE_TAG_META[tag];
  const isPerene = tag === "perene";

  return (
    <span
      title={`${meta.hashtag} — ${meta.shortDescription}: ${meta.description}`}
      className={`inline-flex items-center gap-1.5 rounded-full border font-mono font-medium transition-colors ${
        size === "sm" ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs"
      } ${
        isPerene
          ? "border-emerald-200/90 bg-emerald-50/90 text-emerald-800"
          : "border-amber-200/90 bg-amber-50/95 text-amber-900"
      }`}
    >
      {isPerene ? (
        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
      ) : (
        <RefreshCw className="h-3.5 w-3.5 shrink-0 text-amber-600" />
      )}
      <span>{meta.hashtag}</span>
      {showHint && (
        <span
          className={`hidden font-sans font-normal sm:inline ${
            isPerene ? "text-emerald-700/85" : "text-amber-800/85"
          }`}
        >
          · {meta.shortDescription}
        </span>
      )}
    </span>
  );
}
