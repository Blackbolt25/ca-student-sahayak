import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Download,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import type { FaqCategory, FaqEntry } from '../../shared/types';

export interface ActiveSourceDocument {
  title: string;
  url: string;
  category?: FaqCategory;
  faqs?: FaqEntry[];
}

interface SourceDocumentModalProps {
  doc: ActiveSourceDocument | null;
  onClose: () => void;
}

function extractQuestionNumbers(label: string): string[] {
  const matches = label.match(/Q\.?\s*\d+(?:\.\d+)?/gi) ?? [];
  return matches.map((m) =>
    m.replace(/\s+/g, '').replace(/^Q\.?/i, '').toLowerCase()
  );
}

function formatCleanFilename(url: string): string {
  const raw = url.split('/').pop()?.split('#')[0]?.split('?')[0] || 'icai-faq.pdf';
  return raw.replace(/_[a-f0-9]{8}(\.pdf)$/i, '$1');
}

function formatFileSize(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SourceDocumentModal({
  doc,
  onClose,
}: SourceDocumentModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (!doc) {
      setBlobUrl(null);
      setFileSize(null);
      setPdfError(null);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;

    setLoadingPdf(true);
    setPdfError(null);
    setFileSize(null);

    fetch(doc.url)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`Unable to prepare PDF (HTTP ${res.status}).`);
        }
        const blob = await res.blob();
        if (cancelled) return;
        setFileSize(blob.size);
        createdUrl = URL.createObjectURL(
          new Blob([blob], { type: 'application/pdf' })
        );
        setBlobUrl(createdUrl);
      })
      .catch((err) => {
        if (cancelled) return;
        setPdfError(
          err instanceof Error ? err.message : 'Unable to prepare PDF download.'
        );
      })
      .finally(() => {
        if (!cancelled) setLoadingPdf(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [doc]);

  const categoryFaqs = useMemo(() => {
    if (!doc?.faqs || !doc.category) return [];
    const list = doc.faqs.filter((f) => f.category === doc.category);
    const refs = extractQuestionNumbers(doc.title);
    if (refs.length === 0) return list;
    return [...list].sort((a, b) => {
      const aMatch = refs.some(
        (r) =>
          a.questionRef.toLowerCase().includes(r) ||
          a.sourceLabel.toLowerCase().includes(r)
      );
      const bMatch = refs.some(
        (r) =>
          b.questionRef.toLowerCase().includes(r) ||
          b.sourceLabel.toLowerCase().includes(r)
      );
      if (aMatch === bMatch) return 0;
      return aMatch ? -1 : 1;
    });
  }, [doc]);

  if (!doc) return null;

  const filename = formatCleanFilename(doc.url);
  const sizeLabel = formatFileSize(fileSize);
  const downloadHref = blobUrl || `${doc.url}?download=1`;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2A44]/60 flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#1664B0] text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold truncate">
                {doc.title}
              </div>
              {doc.category && (
                <div className="text-[11px] text-white/85">
                  Official FAQ Document · {doc.category}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="p-1.5 rounded-lg bg-[#104D88] hover:bg-[#0F2A44] text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#EFE8DE] p-5 space-y-4">
          <div className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-bold text-[#1664B0] uppercase tracking-wide">
                Official FAQ PDF Ready
              </div>
              <div className="font-mono text-sm font-bold text-[#0F2A44] truncate">
                {filename}
              </div>
              <div className="text-xs text-[#0F2A44]/75">
                {loadingPdf ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1664B0]" />
                    Preparing PDF download...
                  </span>
                ) : (
                  <span>
                    PDF Document{sizeLabel ? ` · ${sizeLabel}` : ''} · Click
                    Download PDF to save and view it on your device.
                  </span>
                )}
              </div>
            </div>

            <a
              href={downloadHref}
              download={filename}
              className="px-4 py-2.5 bg-[#1664B0] hover:bg-[#104D88] text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download PDF</span>
            </a>
          </div>

          {pdfError && (
            <div className="bg-[#F9DCE0] border border-[#D21624] rounded-xl p-3.5 flex items-start gap-2 text-xs text-[#0F2A44]">
              <AlertTriangle className="w-4 h-4 text-[#D21624] shrink-0 mt-0.5" />
              <span>
                {pdfError} You can still try the{' '}
                <span className="font-semibold">Download PDF</span> button above.
              </span>
            </div>
          )}

          {categoryFaqs.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F2A44]">
                <BookOpen className="w-3.5 h-3.5 text-[#1664B0]" />
                <span>Verified FAQ Summary ({categoryFaqs.length})</span>
              </div>
              <div className="space-y-2.5">
                {categoryFaqs.map((faq) => (
                  <div
                    key={faq.id}
                    className="bg-[#F6F1EA] border border-[#D2C5B3] rounded-xl p-4 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-[#1664B0]">
                        {faq.questionRef} · {faq.section}
                      </span>
                      <span className="font-mono text-[11px] text-[#0F2A44]/75">
                        Updated: {faq.lastUpdated}
                      </span>
                    </div>
                    <div className="font-display text-sm font-bold text-[#0F2A44]">
                      {faq.question}
                    </div>
                    <p className="text-xs sm:text-sm text-[#0F2A44] leading-relaxed whitespace-pre-line">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
