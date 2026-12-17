import type { SupabaseClient } from "@supabase/supabase-js";

export const QUESTION_IMAGES_BUCKET = "question-images";
export const MAX_IMAGES_PER_QUESTION = 4;
export const MAX_SOURCE_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB antes da compressão
export const MAX_IMAGE_DIMENSION = 1400; // Nítido para ECG, RX, TC e tabelas
const WEBP_QUALITY = 0.84;
const JPEG_QUALITY = 0.85;

export interface CompressedImageResult {
  blob: Blob;
  contentType: string;
  extension: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

export interface UploadedQuestionImage {
  url: string;
  originalBytes: number;
  compressedBytes: number;
}

export function formatBytesShort(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Não foi possível ler a imagem selecionada."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function compressQuestionImage(
  file: File
): Promise<CompressedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Selecione apenas arquivos de imagem (PNG, JPG ou WebP).");
  }

  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    throw new Error(
      `A imagem excede o limite de ${formatBytesShort(MAX_SOURCE_IMAGE_BYTES)} antes da compressão.`
    );
  }

  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (!srcWidth || !srcHeight) {
    throw new Error("Dimensões inválidas na imagem enviada.");
  }

  const maxSide = Math.max(srcWidth, srcHeight);
  const scale = maxSide > MAX_IMAGE_DIMENSION ? MAX_IMAGE_DIMENSION / maxSide : 1;
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));
  const wasResized = scale < 1;

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Navegador não suporta processamento de imagem em canvas.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Tenta WebP primeiro (menor tamanho mantendo nitidez em ECG/RX/texto)
  let blob = await canvasToBlob(canvas, "image/webp", WEBP_QUALITY);
  let contentType = "image/webp";
  let extension = "webp";

  // Fallback para JPEG caso o navegador não codifique WebP
  if (!blob || blob.type !== "image/webp") {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    blob = await canvasToBlob(canvas, "image/jpeg", JPEG_QUALITY);
    contentType = "image/jpeg";
    extension = "jpg";
  }

  if (!blob) {
    throw new Error("Falha ao comprimir a imagem antes do envio.");
  }

  // Se o original já era WebP/JPEG dentro do tamanho máximo e menor que o re-encode, mantém o original
  if (
    !wasResized &&
    (file.type === "image/webp" || file.type === "image/jpeg") &&
    file.size <= blob.size
  ) {
    return {
      blob: file,
      contentType: file.type,
      extension: file.type === "image/webp" ? "webp" : "jpg",
      originalBytes: file.size,
      compressedBytes: file.size,
      width: targetWidth,
      height: targetHeight,
    };
  }

  return {
    blob,
    contentType,
    extension,
    originalBytes: file.size,
    compressedBytes: blob.size,
    width: targetWidth,
    height: targetHeight,
  };
}

function generateShortId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().slice(0, 8);
  }
  return Math.random().toString(36).slice(2, 10);
}

export async function uploadQuestionImage(
  supabase: SupabaseClient,
  userId: string,
  file: File
): Promise<UploadedQuestionImage> {
  const compressed = await compressQuestionImage(file);
  const storagePath = `${userId}/${Date.now()}-${generateShortId()}.${compressed.extension}`;

  const { error: uploadError } = await supabase.storage
    .from(QUESTION_IMAGES_BUCKET)
    .upload(storagePath, compressed.blob, {
      contentType: compressed.contentType,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) {
    const lower = uploadError.message.toLowerCase();
    if (lower.includes("bucket") && lower.includes("not found")) {
      throw new Error(
        `O bucket "${QUESTION_IMAGES_BUCKET}" ainda não foi criado no Supabase Storage. Execute o SQL de migração no Supabase SQL Editor.`
      );
    }
    if (lower.includes("row-level security") || lower.includes("policy")) {
      throw new Error(
        `Permissão negada no Supabase Storage (${QUESTION_IMAGES_BUCKET}). Execute as políticas RLS do SQL de migração no Supabase.`
      );
    }
    throw new Error(`Erro ao enviar imagem: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(QUESTION_IMAGES_BUCKET)
    .getPublicUrl(storagePath);

  if (!data?.publicUrl) {
    throw new Error("Não foi possível obter a URL pública da imagem enviada.");
  }

  return {
    url: data.publicUrl,
    originalBytes: compressed.originalBytes,
    compressedBytes: compressed.compressedBytes,
  };
}

export function extractStoragePathFromPublicUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    const marker = `/storage/v1/object/public/${QUESTION_IMAGES_BUCKET}/`;
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    const rawPath = parsed.pathname.slice(idx + marker.length);
    return rawPath ? decodeURIComponent(rawPath) : null;
  } catch {
    return null;
  }
}

export async function deleteQuestionImagesFromStorage(
  supabase: SupabaseClient,
  urls: string[]
): Promise<void> {
  const paths = urls
    .map(extractStoragePathFromPublicUrl)
    .filter((p): p is string => Boolean(p));

  if (paths.length === 0) return;

  try {
    await supabase.storage.from(QUESTION_IMAGES_BUCKET).remove(paths);
  } catch {
    // Limpeza best-effort no Storage — não bloqueia a operação principal do banco
  }
}
