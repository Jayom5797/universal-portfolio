"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";

type PdfDoc = { numPages: number; getPage: (n: number) => Promise<PdfPage> };
// In PDF.js 6, destroy() is on the loading task; the document proxy only has cleanup().
type LoadingTask = { promise: Promise<unknown>; destroy: () => Promise<void> };
type PdfPage = {
  getViewport: (o: { scale: number }) => { width: number; height: number };
  render: (o: { canvas: HTMLCanvasElement; canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void>; cancel: () => void };
};

/** Renders one page at a time with PDF.js. The worker is served from /pdf.worker.min.mjs (copied at build). */
export function PdfViewer({ url, fileName, allowDownload }: { url: string; fileName: string; allowDownload: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let task: LoadingTask | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        task = pdfjs.getDocument({
          url,
          wasmUrl: "/pdfjs/wasm/",
          iccUrl: "/pdfjs/iccs/",
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
        }) as unknown as LoadingTask;
        const loaded = (await task.promise) as PdfDoc;
        if (!cancelled) { setDoc(loaded); setPage(1); }
      } catch {
        if (!cancelled) setError("This PDF could not be previewed.");
      }
    })();
    return () => { cancelled = true; void task?.destroy().catch(() => {}); };
  }, [url]);

  useEffect(() => {
    if (!doc || !canvas.current || !box.current) return;
    let task: { cancel: () => void } | null = null;
    (async () => {
      setRendering(true);
      const p = await doc.getPage(page);
      const width = box.current?.clientWidth || 600;
      const base = p.getViewport({ scale: 1 });
      const scale = (width / base.width) * Math.min(window.devicePixelRatio || 1, 2);
      const viewport = p.getViewport({ scale });
      const c = canvas.current!;
      c.width = viewport.width;
      c.height = viewport.height;
      c.style.width = "100%";
      // willReadFrequently keeps the canvas in CPU memory. A GPU-backed canvas came out blank next to the
      // WebGL model viewers in testing; a CPU-backed one is not affected by GPU load.
      const ctx = c.getContext("2d", { willReadFrequently: true });
      if (!ctx) { setError("This browser cannot draw the PDF preview. Use Download to open it."); return; }
      const t = p.render({ canvas: c, canvasContext: ctx, viewport });
      task = t;
      await t.promise.catch((e: { name?: string }) => {
        if (e?.name === "RenderingCancelledException") return;
        console.error("PDF page render failed", e);
        setError("This page of the PDF could not be drawn. Use Download to open it.");
      });
      setRendering(false);
    })();
    return () => task?.cancel();
  }, [doc, page]);

  return (
    <div className="pf-card">
      <div ref={box} className="relative max-h-[70vh] overflow-auto bg-white" aria-busy={rendering} role="region" aria-label={`${fileName}, scrollable pages`} tabIndex={0}>
        {rendering && !error ? <p className="absolute left-3 top-3 rounded bg-neutral-900/80 px-2 py-1 text-xs text-white">Rendering page {page}…</p> : null}
        {error ? <p className="p-6 text-sm text-neutral-600">{error}</p> : <canvas ref={canvas} aria-label={`Preview of ${fileName}`} />}
        {!doc && !error ? <p className="p-6 text-sm text-neutral-500">Loading document…</p> : null}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm" style={{ borderTop: "1px solid var(--pf-border)" }}>
        <span className="pf-muted truncate">{fileName}</span>
        <div className="flex items-center gap-2">
          {doc && doc.numPages > 1 ? (
            <>
              <button type="button" className="pf-chip" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={14} /></button>
              <span className="pf-mono text-xs">{page} / {doc.numPages}</span>
              <button type="button" className="pf-chip" disabled={page >= doc.numPages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={14} /></button>
            </>
          ) : null}
          {allowDownload ? <a className="pf-chip" href={url} download={fileName} target="_blank" rel="noopener noreferrer"><Download size={14} /> Download</a> : null}
        </div>
      </div>
    </div>
  );
}
