/**
 * Normalizes an original exam question number (e.g. "Q14", "Questão 05", "#22", " 14A ")
 * into a clean canonical value without prefixes (e.g. "14", "5", "22", "14A").
 */
export function normalizeQuestionNumber(
  raw: string | number | null | undefined
): string | undefined {
  if (raw === null || raw === undefined) return undefined;
  const trimmed = String(raw).trim();
  if (!trimmed) return undefined;

  const stripped = trimmed
    .replace(/^(?:quest[ãa]o|q|n[º°]?|#)\s*[:.\-]?\s*/i, "")
    .trim();

  if (!stripped) return undefined;

  if (/^\d+$/.test(stripped)) {
    const parsed = Number.parseInt(stripped, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return String(parsed);
    }
    return undefined;
  }

  return stripped.slice(0, 16);
}

/**
 * Formats an original exam question number for UI display
 * (e.g. "5" -> "Q05", "14" -> "Q14", "100" -> "Q100", "14A" -> "Q14A").
 */
export function formatQuestionNumberLabel(questionNumber: string): string {
  const normalized =
    normalizeQuestionNumber(questionNumber) ?? questionNumber.trim();
  if (/^\d+$/.test(normalized)) {
    return `Q${normalized.padStart(2, "0")}`;
  }
  return `Q${normalized}`;
}

/**
 * Compares two optional original exam question numbers in natural ascending order
 * (e.g. "1" < "2" < "10" < "14A" < "14B"). Questions without a number sort after numbered ones.
 */
export function compareQuestionNumbers(a?: string, b?: string): number {
  const normA = normalizeQuestionNumber(a);
  const normB = normalizeQuestionNumber(b);

  if (!normA && !normB) return 0;
  if (!normA) return 1;
  if (!normB) return -1;

  const matchA = normA.match(/^(\d+)(.*)$/);
  const matchB = normB.match(/^(\d+)(.*)$/);

  if (matchA && matchB) {
    const numDiff =
      Number.parseInt(matchA[1], 10) - Number.parseInt(matchB[1], 10);
    if (numDiff !== 0) return numDiff;
    return matchA[2].localeCompare(matchB[2], "pt-BR", { numeric: true });
  }

  return normA.localeCompare(normB, "pt-BR", { numeric: true });
}
