"use client";
/* eslint-disable @next/next/no-img-element */

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
} from "react";
import {
  AlertCircle,
  ClipboardPaste,
  ImagePlus,
  Loader2,
  X,
} from "lucide-react";
import { useStudyStore } from "@/context/StudyStoreContext";
import {
  formatBytesShort,
  MAX_IMAGES_PER_QUESTION,
} from "@/lib/questionImages";

interface QuestionImagesFieldProps {
  imageUrls: string[];
  onChange: (nextUrls: string[]) => void;
  /** Chamado quando um arquivo novo é enviado nesta sessão (permite limpar no Storage se o usuário cancelar). */
  onSessionUpload?: (url: string) => void;
  /** Chamado ao clicar no X de uma imagem para removê-la. */
  onRemoveImage?: (url: string) => void;
  /** Permite colar print (Ctrl+V) em qualquer ponto do formulário/modal quando a área de transferência contiver imagem. */
  enableGlobalPaste?: boolean;
  /** Layout mais compacto para cards de revisão em lote (/importar). */
  compact?: boolean;
  disabled?: boolean;
}

function extractImageFiles(items: DataTransferItemList | FileList | null): File[] {
  if (!items) return [];
  const files: File[] = [];

  if ("length" in items && items.length > 0) {
    if ("item" in items && items instanceof FileList) {
      for (let i = 0; i < items.length; i += 1) {
        const file = items[i];
        if (file && file.type.startsWith("image/")) {
          files.push(file);
        }
      }
      return files;
    }

    const list = items as DataTransferItemList;
    for (let i = 0; i < list.length; i += 1) {
      const entry = list[i];
      if (entry.kind === "file" && entry.type.startsWith("image/")) {
        const file = entry.getAsFile();
        if (file) files.push(file);
      }
    }
  }

  return files;
}

export function QuestionImagesField({
  imageUrls,
  onChange,
  onSessionUpload,
  onRemoveImage,
  enableGlobalPaste = false,
  compact = false,
  disabled = false,
}: QuestionImagesFieldProps) {
  const { uploadQuestionImage } = useStudyStore();
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageUrlsRef = useRef(imageUrls);

  useEffect(() => {
    imageUrlsRef.current = imageUrls;
  }, [imageUrls]);

  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lastSavingsNote, setLastSavingsNote] = useState<string | null>(null);

  const remainingSlots = Math.max(0, MAX_IMAGES_PER_QUESTION - imageUrls.length);

  const handleFiles = useCallback(
    async (incomingFiles: File[]) => {
      if (disabled || incomingFiles.length === 0) return;

      const current = imageUrlsRef.current;
      const available = MAX_IMAGES_PER_QUESTION - current.length;
      if (available <= 0) {
        setUploadError(
          `Limite máximo de ${MAX_IMAGES_PER_QUESTION} imagens por questão atingido.`
        );
        return;
      }

      const batch = incomingFiles.slice(0, available);
      const skippedCount = incomingFiles.length - batch.length;

      setUploadError(null);
      setIsUploading(true);

      const addedUrls: string[] = [];
      let totalOriginal = 0;
      let totalCompressed = 0;

      try {
        for (const file of batch) {
          const uploaded = await uploadQuestionImage(file);
          addedUrls.push(uploaded.url);
          totalOriginal += uploaded.originalBytes;
          totalCompressed += uploaded.compressedBytes;
          onSessionUpload?.(uploaded.url);
        }

        if (addedUrls.length > 0) {
          const next = [...imageUrlsRef.current, ...addedUrls];
          imageUrlsRef.current = next;
          onChange(next);
          setLastSavingsNote(
            `${addedUrls.length === 1 ? "Imagem otimizada" : `${addedUrls.length} imagens otimizadas`}: ${formatBytesShort(totalOriginal)} → ${formatBytesShort(totalCompressed)}`
          );
        }

        if (skippedCount > 0) {
          setUploadError(
            `Limite de ${MAX_IMAGES_PER_QUESTION} imagens por questão (${skippedCount} ${skippedCount === 1 ? "ignorada" : "ignoradas"}).`
          );
        }
      } catch (err) {
        if (addedUrls.length > 0) {
          const next = [...imageUrlsRef.current, ...addedUrls];
          imageUrlsRef.current = next;
          onChange(next);
        }
        setUploadError(
          err instanceof Error
            ? err.message
            : "Não foi possível enviar a imagem."
        );
      } finally {
        setIsUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    },
    [disabled, onChange, onSessionUpload, uploadQuestionImage]
  );

  // Global Ctrl+V listener (apenas quando a área de transferência contém arquivo de imagem; texto segue normal)
  useEffect(() => {
    if (!enableGlobalPaste || disabled) return;

    const handleWindowPaste = (event: globalThis.ClipboardEvent) => {
      const files = extractImageFiles(event.clipboardData?.items ?? null);
      if (files.length === 0) return;
      event.preventDefault();
      void handleFiles(files);
    };

    window.addEventListener("paste", handleWindowPaste);
    return () => window.removeEventListener("paste", handleWindowPaste);
  }, [disabled, enableGlobalPaste, handleFiles]);

  const handleZonePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const files = extractImageFiles(event.clipboardData?.items ?? null);
    if (files.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    void handleFiles(files);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!disabled && remainingSlots > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const files = extractImageFiles(event.dataTransfer.files);
    if (files.length > 0) {
      void handleFiles(files);
    }
  };

  const handleRemove = (urlToRemove: string) => {
    const next = imageUrls.filter((url) => url !== urlToRemove);
    onChange(next);
    onRemoveImage?.(urlToRemove);
    setUploadError(null);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={
            compact
              ? "block text-[11px] font-semibold tracking-wide text-slate-500 uppercase"
              : "block text-xs font-semibold tracking-wide text-slate-500 uppercase"
          }
        >
          Imagens da questão{" "}
          <span className="font-normal normal-case text-slate-400">
            (opcional · até {MAX_IMAGES_PER_QUESTION}, WebP automático)
          </span>
        </span>
        {lastSavingsNote && (
          <span className="font-mono text-[11px] text-teal-700">
            {lastSavingsNote}
          </span>
        )}
      </div>

      {/* Attached Thumbnails */}
      {imageUrls.length > 0 && (
        <div
          className={`grid gap-2.5 ${
            compact
              ? "grid-cols-2 sm:grid-cols-4"
              : "grid-cols-2 sm:grid-cols-3"
          }`}
        >
          {imageUrls.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-1.5"
            >
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir imagem em nova aba"
                className="block"
              >
                <img
                  src={url}
                  alt={`Anexo ${idx + 1}`}
                  loading="lazy"
                  className={`w-full rounded-lg bg-white object-contain ${
                    compact ? "h-24" : "h-32"
                  }`}
                />
              </a>
              <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-slate-900/70 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white">
                Img {idx + 1}
              </span>
              <button
                type="button"
                disabled={disabled || isUploading}
                onClick={() => handleRemove(url)}
                aria-label={`Remover imagem ${idx + 1}`}
                title="Remover imagem"
                className="absolute top-2 right-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-slate-900/75 text-white transition-colors hover:bg-rose-600 disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload / Paste / Drop Zone */}
      {remainingSlots > 0 && (
        <div
          tabIndex={0}
          onPaste={handleZonePaste}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-xl border border-dashed transition-all focus:border-teal-500 focus:ring-2 focus:ring-teal-500/15 focus:outline-none ${
            compact ? "px-3 py-2.5" : "px-4 py-3.5"
          } ${
            isDragging
              ? "border-teal-500 bg-teal-50/70"
              : "border-slate-300/90 bg-slate-50/55 hover:border-teal-400 hover:bg-teal-50/25"
          }`}
        >
          <input
            ref={fileInputRef}
            id={inputId}
            type="file"
            accept="image/*"
            multiple={remainingSlots > 1}
            disabled={disabled || isUploading}
            onChange={(e) => {
              const files = extractImageFiles(e.target.files);
              if (files.length > 0) {
                void handleFiles(files);
              }
            }}
            className="sr-only"
          />

          {isUploading ? (
            <div className="flex items-center justify-center gap-2 py-1 text-xs font-medium text-teal-800">
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
              <span>Comprimindo em WebP e enviando imagem...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
              <div className="flex items-center gap-2.5 text-xs text-slate-600">
                <ClipboardPaste className="h-4 w-4 shrink-0 text-teal-700" />
                <span>
                  {compact ? (
                    <>
                      Clique aqui e dê{" "}
                      <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px] text-slate-700">
                        Ctrl+V
                      </kbd>{" "}
                      para colar um print, ou anexe um arquivo
                    </>
                  ) : (
                    <>
                      Cole um print com{" "}
                      <kbd className="rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px] text-slate-700">
                        Ctrl+V
                      </kbd>
                      , arraste para cá ou selecione do computador (ECG, RX, TC,
                      gráficos)
                    </>
                  )}
                </span>
              </div>

              <label
                htmlFor={inputId}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 shadow-2xs transition-colors hover:border-teal-300 hover:bg-teal-50/50"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Adicionar imagem</span>
              </label>
            </div>
          )}
        </div>
      )}

      {/* Upload Error */}
      {uploadError && (
        <p
          role="alert"
          className="flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
          <span>{uploadError}</span>
        </p>
      )}
    </div>
  );
}
