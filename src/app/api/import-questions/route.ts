import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Part,
  type Schema,
} from "@google/genai";
import { NextResponse } from "next/server";
import { normalizeQuestionNumber } from "@/lib/questionNumber";
import { createClient } from "@/lib/supabase/server";
import {
  MAX_IMPORT_UPLOAD_BYTES,
  type ImportQuestionsApiResponse,
  type ImportedQuestionDraft,
} from "@/types/import";
import {
  GRANDE_AREAS,
  type GrandeArea,
  type KnowledgeTag,
  type QuestionOptions,
  type Topic,
} from "@/types/study";

export const runtime = "nodejs";
export const maxDuration = 300;

interface RawTopicRow {
  id: string;
  grande_area: string;
  especialidade: string;
  nome: string;
}

interface RawGeminiFlashcard {
  frente?: unknown;
  verso?: unknown;
  tag?: unknown;
}

interface RawGeminiQuestion {
  numero_questao?: unknown;
  anulada?: unknown;
  enunciado?: unknown;
  alternativas?: unknown;
  correta_index?: unknown;
  explicacao?: unknown;
  topic_id?: unknown;
  grande_area?: unknown;
  especialidade?: unknown;
  subtema?: unknown;
  tag?: unknown;
  tags_extras?: unknown;
  flashcard?: RawGeminiFlashcard | null;
}

interface RawGeminiPayload {
  questoes?: RawGeminiQuestion[];
}

function isPdfFile(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return type === "application/pdf" || name.endsWith(".pdf");
}

function normalizeArea(value: unknown): GrandeArea {
  if (
    typeof value === "string" &&
    (GRANDE_AREAS as readonly string[]).includes(value.trim())
  ) {
    return value.trim() as GrandeArea;
  }
  return "Clínica Médica";
}

function normalizeTag(value: unknown): KnowledgeTag {
  return typeof value === "string" && value.trim().toLowerCase() === "volatil"
    ? "volatil"
    : "perene";
}

function normalizeOptions(raw: unknown): QuestionOptions | null {
  if (!Array.isArray(raw)) return null;
  const cleaned = raw
    .map((item) => String(item ?? "").trim())
    .filter((item) => item.length > 0);

  if (cleaned.length < 4) return null;
  if (cleaned.length >= 5) {
    return [cleaned[0], cleaned[1], cleaned[2], cleaned[3], cleaned[4]];
  }
  return [cleaned[0], cleaned[1], cleaned[2], cleaned[3]];
}

function normalizeExtraTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => String(item ?? "").trim().replace(/^#/, ""))
    .filter((item) => item.length > 0)
    .slice(0, 6);
}

function buildResponseSchema(includeFlashcard: boolean): Schema {
  const questionProperties: Record<string, Schema> = {
    numero_questao: {
      type: Type.STRING,
      description:
        "Número original da questão na prova de origem quando existir (ex.: '1', '14', '42'), usado tanto para preservar a numeração da prova quanto para cruzar com o gabarito. Deixe vazio apenas se não houver número na fonte.",
    },
    anulada: {
      type: Type.BOOLEAN,
      description:
        "true se a questão constar como ANULADA, NULA, X ou cancelada no gabarito definitivo; false caso contrário.",
    },
    enunciado: {
      type: Type.STRING,
      description:
        "Enunciado completo e limpo da questão clínica, preservando dados laboratoriais e exame físico.",
    },
    alternativas: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "Lista ordenada de 4 ou 5 alternativas (sem prefixos como 'A)', 'B)' no texto de cada item).",
    },
    correta_index: {
      type: Type.INTEGER,
      description:
        "Índice base-0 da alternativa correta (0=A, 1=B, 2=C, 3=D, 4=E). Se anulada, informe 0.",
    },
    explicacao: {
      type: Type.STRING,
      description:
        "Justificativa médica breve e didática (2 a 4 frases) explicando o gabarito (ou motivo se anulada).",
    },
    topic_id: {
      type: Type.STRING,
      description:
        "ID UUID exatamente igual a um dos tópicos fornecidos na lista fechada de public.topics.",
    },
    grande_area: {
      type: Type.STRING,
      enum: [...GRANDE_AREAS],
      description: "Grande Área correspondente ao topic_id escolhido.",
    },
    especialidade: {
      type: Type.STRING,
      description: "Especialidade correspondente ao topic_id escolhido.",
    },
    subtema: {
      type: Type.STRING,
      description: "Nome do subtema correspondente ao topic_id escolhido.",
    },
    tag: {
      type: Type.STRING,
      enum: ["perene", "volatil"],
      description:
        "'perene' para fisiopatologia, semiologia, anatomia ou diagnóstico clássico; 'volatil' para metas numéricas, vacinas, rastreamento e protocolos sujeitos a atualização.",
    },
    tags_extras: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        "Até 3 palavras-chave curtas sem '#' (ex.: ['ATLS', 'choque', 'ECG']).",
    },
  };

  const requiredFields = [
    "anulada",
    "enunciado",
    "alternativas",
    "correta_index",
    "explicacao",
    "topic_id",
    "grande_area",
    "especialidade",
    "subtema",
    "tag",
    "tags_extras",
  ];

  if (includeFlashcard) {
    questionProperties.flashcard = {
      type: Type.OBJECT,
      description:
        "Rascunho de 1 flashcard de alta retenção estilo Anki focado no conceito central da questão.",
      properties: {
        frente: {
          type: Type.STRING,
          description: "Pergunta direta e objetiva na frente do cartão.",
        },
        verso: {
          type: Type.STRING,
          description: "Resposta concisa e memorável no verso do cartão.",
        },
        tag: {
          type: Type.STRING,
          enum: ["perene", "volatil"],
          description: "Classificação de estabilidade do flashcard.",
        },
      },
      required: ["frente", "verso", "tag"],
    };
    requiredFields.push("flashcard");
  }

  return {
    type: Type.OBJECT,
    properties: {
      questoes: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: questionProperties,
          required: requiredFields,
        },
      },
    },
    required: ["questoes"],
  };
}

function classifyGeminiError(err: unknown): {
  status: number;
  message: string;
} {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return {
      status: 429,
      message:
        "Limite da camada gratuita da API do Gemini atingido no momento. Aguarde alguns minutos ou envie um bloco menor de páginas/questões.",
    };
  }

  if (
    lower.includes("401") ||
    lower.includes("403") ||
    lower.includes("api key") ||
    lower.includes("permission_denied")
  ) {
    return {
      status: 502,
      message:
        "Falha de autenticação com a API do Gemini. Confira se GEMINI_API_KEY está válida nas variáveis de ambiente.",
    };
  }

  if (lower.includes("404") || lower.includes("not found")) {
    return {
      status: 502,
      message:
        "Modelo Gemini configurado não foi encontrado. Verifique a variável de ambiente GEMINI_MODEL.",
    };
  }

  return {
    status: 500,
    message: `Erro ao processar questões com o Gemini: ${rawMessage}`,
  };
}

export async function POST(request: Request) {
  try {
    // 1. Auth check via Supabase Server Client
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Não autenticado. Faça login para importar questões." },
        { status: 401 }
      );
    }

    // 2. Verify server-only Gemini key
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "A variável de ambiente GEMINI_API_KEY não está configurada no servidor.",
        },
        { status: 500 }
      );
    }

    // 3. Parse multipart/form-data
    const formData = await request.formData();

    const pdfEntry = formData.get("pdf");
    const answerKeyPdfEntry = formData.get("answerKeyPdf");
    const rawText = String(formData.get("rawText") ?? "").trim();
    const answerKey = String(formData.get("answerKey") ?? "").trim();
    const banca = String(formData.get("banca") ?? "").trim();
    const anoRaw = String(formData.get("ano") ?? "").trim();
    const questionRange = String(formData.get("questionRange") ?? "").trim();
    const generateFlashcards =
      String(formData.get("generateFlashcards") ?? "false") === "true";

    const examPdf =
      pdfEntry instanceof File && pdfEntry.size > 0 ? pdfEntry : null;
    const answerKeyPdf =
      answerKeyPdfEntry instanceof File && answerKeyPdfEntry.size > 0
        ? answerKeyPdfEntry
        : null;

    if (!examPdf && !rawText) {
      return NextResponse.json(
        {
          error:
            "Envie um arquivo PDF da prova ou cole o texto das questões para importar.",
        },
        { status: 400 }
      );
    }

    if (examPdf && !isPdfFile(examPdf)) {
      return NextResponse.json(
        { error: "O arquivo da prova precisa estar no formato PDF." },
        { status: 400 }
      );
    }

    if (answerKeyPdf && !isPdfFile(answerKeyPdf)) {
      return NextResponse.json(
        { error: "O arquivo do gabarito precisa estar no formato PDF." },
        { status: 400 }
      );
    }

    const totalPdfBytes = (examPdf?.size ?? 0) + (answerKeyPdf?.size ?? 0);
    if (totalPdfBytes > MAX_IMPORT_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          error:
            "A soma dos arquivos PDF ultrapassa o limite de 4 MB. Divida a prova em blocos menores de páginas e tente novamente.",
        },
        { status: 413 }
      );
    }

    let parsedYear: number | undefined;
    if (anoRaw) {
      const numericYear = Number.parseInt(anoRaw, 10);
      if (
        !Number.isInteger(numericYear) ||
        numericYear < 1990 ||
        numericYear > 2035
      ) {
        return NextResponse.json(
          { error: "Informe um ano válido (ex.: 2025) ou deixe em branco." },
          { status: 400 }
        );
      }
      parsedYear = numericYear;
    }

    // 4. Load closed public.topics list from Supabase
    const { data: topicRows, error: topicsError } = await supabase
      .from("topics")
      .select("id, grande_area, especialidade, nome")
      .order("grande_area", { ascending: true })
      .order("especialidade", { ascending: true })
      .order("nome", { ascending: true });

    if (topicsError) {
      return NextResponse.json(
        {
          error: `Erro ao carregar tabela public.topics: ${topicsError.message}`,
        },
        { status: 500 }
      );
    }

    const topics: Topic[] = ((topicRows ?? []) as RawTopicRow[]).map((row) => ({
      id: row.id,
      area: normalizeArea(row.grande_area),
      specialty: row.especialidade.trim(),
      name: row.nome.trim(),
    }));

    const topicsById = new Map<string, Topic>();
    const topicsByName = new Map<string, Topic>();
    for (const topic of topics) {
      topicsById.set(topic.id, topic);
      topicsByName.set(topic.name.toLowerCase(), topic);
    }

    const topicsCatalogText = topics
      .map(
        (t) => `${t.id} | ${t.area} | ${t.specialty} | ${t.name}`
      )
      .join("\n");

    // 5. Build Gemini prompt & multimodal parts
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-4-hydrogen";

    const instructions = [
      "Você é um médico especialista em provas de residência médica brasileira (ENARE, USP, UNIFESP, SUS-SP, PSU-MG, UNICAMP etc.).",
      questionRange
        ? `Sua tarefa é extrair EXCLUSIVAMENTE as questões objetivas na faixa "${questionRange}" (seguindo a numeração original da prova) e retornar estritamente o JSON no schema definido. IGNORE completamente questões fora dessa faixa.`
        : "Sua tarefa é extrair TODAS as questões objetivas de múltipla escolha do material enviado e retornar estritamente o JSON no schema definido.",
      "",
      "REGRAS OBRIGATÓRIAS:",
      "1. Extraia o enunciado completo e limpo e exatamente 4 ou 5 alternativas (sem repetir 'A)', 'B)', 'C)' no início de cada string). Sempre que a prova/texto informar o número original da questão, preencha `numero_questao` apenas com esse número (ex.: '1', '14', '42') e remova o número do início do enunciado.",
      "2. GABARITO E ANULADAS:",
      "   - Se houver um Gabarito Definitivo (em PDF e/ou texto), cruze rigorosamente pelo número da questão (`numero_questao`) para preencher `correta_index` (0=A, 1=B, 2=C, 3=D, 4=E).",
      "   - Se o gabarito definitivo marcar a questão como ANULADA, NULA, X, * ou cancelada, defina `anulada: true` e `correta_index: 0` (e cite que foi anulada na explicação).",
      "   - Se não houver gabarito fornecido, resolva clinicamente a questão com máxima precisão e defina `anulada: false`.",
      "3. CLASSIFICAÇÃO FECHADA EM `public.topics`:",
      "   - Para cada questão, escolha EXATAMENTE UM `topic_id` válido da lista fechada abaixo, copiando o UUID sem alterações, junto com sua `grande_area`, `especialidade` e `subtema` exatos.",
      "4. TAG DE ESTABILIDADE (`tag`):",
      "   - Use `'perene'` para fisiopatologia, semiologia, anatomia, mecanismos e critérios diagnósticos clássicos.",
      "   - Use `'volatil'` para metas numéricas, calendários vacinais, rastreamentos, classificações recentes e protocolos/diretrizes sujeitos a atualização.",
      "5. `explicacao`: justificativa médica curta, objetiva e didática (2 a 4 frases).",
      generateFlashcards
        ? "6. `flashcard`: gere 1 rascunho de flashcard de alta retenção estilo Anki (`frente`, `verso`, `tag`) destilando o conceito/pérola central da questão."
        : "6. Não gere flashcards.",
      "",
      banca || parsedYear || questionRange
        ? `CONTEXTO DA PROVA: Banca=${banca || "não informada"} | Ano=${parsedYear ?? "não informado"}${questionRange ? ` | Faixa solicitada=${questionRange}` : ""}`
        : "",
      "",
      "LISTA FECHADA DE TÓPICOS (`id | grande_area | especialidade | nome`):",
      topicsCatalogText || "(nenhum tópico cadastrado em public.topics)",
    ]
      .filter(Boolean)
      .join("\n");

    const parts: Part[] = [{ text: instructions }];

    if (examPdf) {
      const pdfBytes = Buffer.from(await examPdf.arrayBuffer());
      parts.push({
        text: `DOCUMENTO 1 — PROVA DE RESIDÊNCIA (PDF: ${examPdf.name}):`,
      });
      parts.push({
        inlineData: {
          mimeType: "application/pdf",
          data: pdfBytes.toString("base64"),
        },
      });
    }

    if (rawText) {
      parts.push({
        text: `CONTEÚDO DA PROVA (TEXTO COLADO):\n${rawText}`,
      });
    }

    if (answerKeyPdf) {
      const keyBytes = Buffer.from(await answerKeyPdf.arrayBuffer());
      parts.push({
        text: `DOCUMENTO 2 — GABARITO DEFINITIVO DA BANCA (PDF: ${answerKeyPdf.name}). Use este documento para cruzar o número de cada questão com a alternativa correta oficial e identificar questões ANULADAS:`,
      });
      parts.push({
        inlineData: {
          mimeType: "application/pdf",
          data: keyBytes.toString("base64"),
        },
      });
    }

    if (answerKey) {
      parts.push({
        text: `GABARITO DEFINITIVO (TEXTO INFORMADO PELO USUÁRIO):\n${answerKey}`,
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config: {
        responseMimeType: "application/json",
        responseSchema: buildResponseSchema(generateFlashcards),
        temperature: 0.15,
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
    });

    const responseText = response.text?.trim();
    if (!responseText) {
      return NextResponse.json(
        {
          error:
            "O Gemini retornou uma resposta vazia. Verifique se o PDF contém texto legível e tente novamente.",
        },
        { status: 422 }
      );
    }

    let parsed: RawGeminiPayload;
    try {
      parsed = JSON.parse(responseText) as RawGeminiPayload;
    } catch {
      return NextResponse.json(
        {
          error:
            "Não foi possível interpretar o JSON retornado pela IA. Tente enviar menos questões por vez.",
        },
        { status: 422 }
      );
    }

    const rawQuestions = Array.isArray(parsed.questoes) ? parsed.questoes : [];
    const warnings: string[] = [];

    const drafts: ImportedQuestionDraft[] = [];

    rawQuestions.forEach((item, index) => {
      const statement = String(item.enunciado ?? "").trim();
      const options = normalizeOptions(item.alternativas);
      if (!statement || !options) {
        warnings.push(
          `Questão #${index + 1} ignorada por estar sem enunciado ou com menos de 4 alternativas.`
        );
        return;
      }

      const rawTopicId = String(item.topic_id ?? "").trim();
      const rawSubtema = String(item.subtema ?? "").trim();
      const matchedTopic =
        topicsById.get(rawTopicId) ??
        (rawSubtema ? topicsByName.get(rawSubtema.toLowerCase()) : undefined);

      const isAnnulled = item.anulada === true;
      const rawCorrectIdx =
        typeof item.correta_index === "number"
          ? Math.trunc(item.correta_index)
          : 0;
      const safeCorrectIdx =
        rawCorrectIdx >= 0 && rawCorrectIdx < options.length
          ? rawCorrectIdx
          : 0;

      const area = matchedTopic
        ? matchedTopic.area
        : normalizeArea(item.grande_area);
      const specialty = matchedTopic
        ? matchedTopic.specialty
        : String(item.especialidade ?? "").trim();
      const subtema = matchedTopic ? matchedTopic.name : rawSubtema;
      const tag = normalizeTag(item.tag);

      let flashcard: ImportedQuestionDraft["flashcard"];
      if (
        generateFlashcards &&
        item.flashcard &&
        typeof item.flashcard === "object"
      ) {
        const front = String(item.flashcard.frente ?? "").trim();
        const back = String(item.flashcard.verso ?? "").trim();
        if (front && back) {
          flashcard = {
            include: !isAnnulled,
            front,
            back,
            tag: normalizeTag(item.flashcard.tag ?? tag),
          };
        }
      }

      const questionNumber = normalizeQuestionNumber(
        item.numero_questao !== undefined && item.numero_questao !== null
          ? String(item.numero_questao)
          : undefined
      );

      drafts.push({
        tempId: `draft-${Date.now()}-${index}`,
        questionNumber,
        selected: !isAnnulled,
        isAnnulled,
        statement,
        options,
        correctIndex: safeCorrectIdx,
        explanation: String(item.explicacao ?? "").trim(),
        area,
        specialty,
        topicId: matchedTopic?.id ?? "",
        subtema,
        tag,
        extraTags: normalizeExtraTags(item.tags_extras),
        banca,
        ano: parsedYear,
        flashcard,
        topicWarning: !matchedTopic && topics.length > 0,
      });
    });

    if (drafts.length === 0) {
      return NextResponse.json(
        {
          error:
            "Nenhuma questão completa (com 4 ou 5 alternativas) foi encontrada no conteúdo enviado.",
        },
        { status: 422 }
      );
    }

    const payload: ImportQuestionsApiResponse = {
      model,
      drafts,
      ...(warnings.length > 0 ? { warnings } : {}),
    };

    return NextResponse.json(payload);
  } catch (err) {
    const mapped = classifyGeminiError(err);
    return NextResponse.json({ error: mapped.message }, { status: mapped.status });
  }
}
