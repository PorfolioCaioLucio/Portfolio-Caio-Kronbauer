import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfDocumentViewerProps {
  url: string;
  fileName: string;
}

interface PdfPageCanvasProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  targetWidth: number;
}

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  targetWidth,
}: PdfPageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeRenderTask: pdfjsLib.RenderTask | null = null;

    async function renderPage() {
      if (!canvasRef.current || targetWidth <= 0) return;

      const page = await pdfDoc.getPage(pageNumber);
      if (cancelled || !canvasRef.current) return;

      const baseViewport = page.getViewport({ scale: 1 });
      const cssScale = targetWidth / baseViewport.width;
      const cssViewport = page.getViewport({ scale: cssScale });

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const outputViewport = page.getViewport({ scale: cssScale * dpr });

      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      canvas.width = Math.floor(outputViewport.width);
      canvas.height = Math.floor(outputViewport.height);
      canvas.style.width = `${Math.floor(cssViewport.width)}px`;
      canvas.style.height = `${Math.floor(cssViewport.height)}px`;

      activeRenderTask = page.render({
        canvas,
        canvasContext: context,
        viewport: outputViewport,
      });

      try {
        await activeRenderTask.promise;
      } catch (err) {
        if (
          !(err instanceof Error && err.name === 'RenderingCancelledException')
        ) {
          throw err;
        }
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      activeRenderTask?.cancel();
    };
  }, [pdfDoc, pageNumber, targetWidth]);

  return (
    <div className="cv-pdf-sheet">
      <canvas
        ref={canvasRef}
        className="cv-pdf-canvas"
        aria-label={`Página ${pageNumber} del Currículum Vitae`}
      />
      <span className="cv-pdf-page-tag">
        Página {pageNumber} de {pdfDoc.numPages}
      </span>
    </div>
  );
}

export function PdfDocumentViewer({ url, fileName }: PdfDocumentViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [containerWidth, setContainerWidth] = useState<number>(820);
  const [zoom, setZoom] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<boolean>(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const nextWidth = Math.max(260, el.clientWidth - 40);
      setContainerWidth(nextWidth);
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    const loadingTask = pdfjsLib.getDocument({ url });

    setLoading(true);
    setLoadError(false);

    loadingTask.promise
      .then((doc) => {
        if (!active) {
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error al cargar el PDF:', err);
        if (!active) return;
        setLoadError(true);
        setLoading(false);
      });

    return () => {
      active = false;
      void loadingTask.destroy();
    };
  }, [url]);

  const pageRenderWidth = Math.min(920, containerWidth) * zoom;

  return (
    <div className="cv-viewer-shell">
      <div className="cv-viewer-bar">
        <div className="cv-viewer-meta">
          <span className="cv-viewer-filename">{fileName}</span>
          {numPages > 0 && (
            <span className="cv-viewer-pages">
              {numPages} {numPages === 1 ? 'página' : 'páginas'}
            </span>
          )}
        </div>

        <div className="cv-viewer-actions">
          <div className="cv-zoom-group" role="group" aria-label="Zoom del PDF">
            <button
              type="button"
              className="qty-btn"
              aria-label="Alejar PDF"
              onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.15).toFixed(2)))}
            >
              −
            </button>
            <button
              type="button"
              className="cv-zoom-reset"
              aria-label="Restablecer zoom"
              onClick={() => setZoom(1)}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className="qty-btn"
              aria-label="Acercar PDF"
              onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
            >
              +
            </button>
          </div>

          <a
            href={url}
            className="btn btn-ghost btn-sm"
            download="Caio_Kronbauer_Resume_English.pdf"
          >
            Guardar copia
          </a>
        </div>
      </div>

      <div className="cv-frame-wrap" ref={containerRef}>
        {loading && (
          <div className="cv-pdf-state">
            <p>Cargando currículum vitae…</p>
          </div>
        )}

        {!loading && loadError && (
          <div className="cv-pdf-state">
            <p>No se pudo previsualizar el documento en este navegador.</p>
            <a
              href={url}
              download="Caio_Kronbauer_Resume_English.pdf"
              className="btn btn-primary btn-sm"
            >
              Descargar PDF
            </a>
          </div>
        )}

        {!loading && !loadError && pdfDoc && (
          <div className="cv-pdf-scroll">
            {Array.from({ length: numPages }, (_, idx) => (
              <PdfPageCanvas
                key={idx + 1}
                pdfDoc={pdfDoc}
                pageNumber={idx + 1}
                targetWidth={pageRenderWidth}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
