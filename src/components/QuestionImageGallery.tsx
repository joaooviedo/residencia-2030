"use client";
/* eslint-disable @next/next/no-img-element */
// Usamos <img> nativo com loading="lazy" direto da URL pública do Supabase Storage (já comprimida em WebP + CDN)
// para evitar custos/limites extras de Vercel Image Optimization e preservar cache longo no navegador.

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

interface QuestionImageGalleryProps {
  imageUrls: string[];
  altPrefix?: string;
}

export function QuestionImageGallery({
  imageUrls,
  altPrefix = "Imagem da questão",
}: QuestionImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);

  const isOpen = activeIndex !== null && imageUrls[activeIndex] !== undefined;
  const total = imageUrls.length;

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveIndex(null);
        setZoomed(false);
        return;
      }
      if (total > 1 && event.key === "ArrowRight") {
        setZoomed(false);
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % total));
      }
      if (total > 1 && event.key === "ArrowLeft") {
        setZoomed(false);
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + total) % total
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, total]);

  if (total === 0) return null;

  const openLightbox = (index: number) => {
    setZoomed(false);
    setActiveIndex(index);
  };

  const closeLightbox = () => {
    setActiveIndex(null);
    setZoomed(false);
  };

  return (
    <>
      <div
        className={`mt-4 grid gap-2.5 ${
          total === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"
        }`}
      >
        {imageUrls.map((url, idx) => (
          <button
            key={`${url}-${idx}`}
            type="button"
            onClick={() => openLightbox(idx)}
            title="Clique para ampliar a imagem"
            className="group relative flex cursor-zoom-in items-center justify-center overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/75 p-2 transition-all hover:border-teal-300 hover:bg-slate-50"
          >
            <img
              src={url}
              alt={`${altPrefix}${total > 1 ? ` (${idx + 1} de ${total})` : ""}`}
              loading="lazy"
              decoding="async"
              className={`w-full rounded-lg object-contain ${
                total === 1 ? "max-h-[380px]" : "max-h-[260px]"
              }`}
            />
            <span className="pointer-events-none absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-900/70 px-2 py-1 text-[11px] font-medium text-white opacity-90 shadow-xs backdrop-blur-[2px] transition-opacity group-hover:opacity-100">
              <ZoomIn className="h-3.5 w-3.5" />
              <span>Ampliar</span>
            </span>
          </button>
        ))}
      </div>

      {/* Fullscreen Lightbox */}
      {isOpen && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualização ampliada da imagem da questão"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeLightbox();
          }}
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 backdrop-blur-xs"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-white sm:px-6">
            <span className="font-mono text-xs text-slate-300">
              {total > 1 ? `Imagem ${activeIndex + 1} de ${total}` : altPrefix}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoomed((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
              >
                {zoomed ? (
                  <>
                    <ZoomOut className="h-3.5 w-3.5" />
                    <span>Ajustar à tela</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="h-3.5 w-3.5" />
                    <span>Zoom 2×</span>
                  </>
                )}
              </button>

              <a
                href={imageUrls[activeIndex]}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/20"
                title="Abrir imagem em nova aba"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Abrir original</span>
              </a>

              <button
                type="button"
                onClick={closeLightbox}
                aria-label="Fechar visualização ampliada"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Image Stage */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) closeLightbox();
            }}
            className={`relative flex flex-1 items-center justify-center p-4 sm:p-6 ${
              zoomed ? "overflow-auto" : "overflow-hidden"
            }`}
          >
            {total > 1 && (
              <button
                type="button"
                onClick={() => {
                  setZoomed(false);
                  setActiveIndex((prev) =>
                    prev === null ? null : (prev - 1 + total) % total
                  );
                }}
                aria-label="Imagem anterior"
                className="fixed top-1/2 left-3 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition-colors hover:bg-white/25 sm:left-5"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <img
              src={imageUrls[activeIndex]}
              alt={`${altPrefix} (${activeIndex + 1})`}
              onClick={() => setZoomed((prev) => !prev)}
              className={
                zoomed
                  ? "max-w-none cursor-zoom-out rounded-lg shadow-2xl"
                  : "max-h-[82vh] max-w-full cursor-zoom-in rounded-lg object-contain shadow-2xl"
              }
              style={zoomed ? { width: "min(1600px, 180vw)" } : undefined}
            />

            {total > 1 && (
              <button
                type="button"
                onClick={() => {
                  setZoomed(false);
                  setActiveIndex((prev) =>
                    prev === null ? null : (prev + 1) % total
                  );
                }}
                aria-label="Próxima imagem"
                className="fixed top-1/2 right-3 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition-colors hover:bg-white/25 sm:right-5"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
