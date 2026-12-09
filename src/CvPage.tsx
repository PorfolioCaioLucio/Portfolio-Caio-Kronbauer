import { useEffect, useRef, useState } from 'react';
import { initHeroCanvas } from './webgl/heroCanvas';
import { initPortfolioButtonCanvas } from './webgl/portfolioButtonCanvas';
import { PdfDocumentViewer } from './components/PdfDocumentViewer';
import {
  clearFrontendClicksView,
  filterVisibleClickRecords,
  FrontendClearState,
  getFrontendClearState,
  getVisibleClickCount,
  PortfolioClickRecord,
  PortfolioStatsData,
  subscribePortfolioStats,
  subscribeRecentPortfolioClicks,
} from './services/portfolioTracker';

const PDF_URL = '/assets/aistudio/Caio_Kronbauer_Resume_English_fa2c067d.pdf';
const HERO_WORKSPACE_IMG = '/assets/aistudio/opera_WFbJhzQ4eR_d5371040.png';

const MONTH_NAMES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatClickSpanish(
  day: number,
  month: number,
  year: number,
  hour: number,
  minute?: number
): string {
  if (!day || !month) return 'Sin registros aún';
  const monthName = MONTH_NAMES_ES[month - 1] ?? `mes ${month}`;
  const timeStr =
    typeof minute === 'number'
      ? `${pad2(hour)}:${pad2(minute)} hs`
      : `${pad2(hour)}:00 hs`;
  return `${day} de ${monthName} de ${year} · ${timeStr}`;
}

export default function CvPage() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem('corrientes-theme-v2');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [isThemeHovered, setIsThemeHovered] = useState<boolean>(false);
  const [isThemePulsing, setIsThemePulsing] = useState<boolean>(false);
  const [stats, setStats] = useState<PortfolioStatsData>({
    totalClicks: 0,
    lastClickHour: 0,
    lastClickDay: 0,
    lastClickMonth: 0,
    lastClickYear: 0,
    lastClickedAt: null,
  });
  const [recentClicks, setRecentClicks] = useState<PortfolioClickRecord[]>([]);
  const [clearState, setClearState] = useState<FrontendClearState>(() =>
    getFrontendClearState()
  );

  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pizzeriaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const repoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeBtnRef = useRef<HTMLButtonElement | null>(null);
  const themeHoverRef = useRef<boolean>(false);
  const themePulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('corrientes-theme-v2', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const cleanupGl = initHeroCanvas(heroCanvasRef.current);
    const cleanupPizzeriaGl = initPortfolioButtonCanvas(
      pizzeriaCanvasRef.current
    );
    const cleanupRepoGl = initPortfolioButtonCanvas(repoCanvasRef.current);
    const unsubStats = subscribePortfolioStats(setStats);
    const unsubClicks = subscribeRecentPortfolioClicks(setRecentClicks, 20);

    return () => {
      if (themePulseTimerRef.current !== null) {
        window.clearTimeout(themePulseTimerRef.current);
      }
      cleanupGl();
      cleanupPizzeriaGl();
      cleanupRepoGl();
      unsubStats();
      unsubClicks();
    };
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
    setIsThemePulsing(true);
    if (themePulseTimerRef.current !== null) {
      window.clearTimeout(themePulseTimerRef.current);
    }
    themePulseTimerRef.current = window.setTimeout(() => {
      themePulseTimerRef.current = null;
      setIsThemePulsing(false);
    }, 180);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!themeHoverRef.current) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (['Tab', 'Escape', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) {
        return;
      }
      const isFocusedTrigger =
        document.activeElement === themeBtnRef.current &&
        (e.key === 'Enter' || e.key === ' ');
      if (isFocusedTrigger) return;
      if (e.key === ' ') e.preventDefault();
      toggleTheme();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const visibleClicks = filterVisibleClickRecords(recentClicks, clearState);
  const visibleTotalClicks = getVisibleClickCount(
    stats.totalClicks,
    clearState
  );

  return (
    <>
      <canvas
        ref={heroCanvasRef}
        id="cv-gl-canvas"
        className="page-gl-canvas"
        aria-hidden="true"
      />
      <div className="grain-overlay" aria-hidden="true" />

      <header className="site-header" id="cv-header">
        <div className="container header-inner">
          <a href="/" className="btn btn-ghost btn-sm">
            <svg
              width="16"
              height="16"
              viewBox="0 0 256 256"
              fill="none"
              aria-hidden="true"
            >
              <polyline
                points="160 208 80 128 160 48"
                stroke="currentColor"
                strokeWidth="22"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>Volver al inicio</span>
          </a>

          <div className="header-action">
            <button
              ref={themeBtnRef}
              type="button"
              className={`icon-btn theme-moon-btn${
                isThemeHovered ? ' is-key-armed' : ''
              }${isThemePulsing ? ' is-key-triggered' : ''}`}
              aria-label={
                theme === 'light'
                  ? 'Activar modo oscuro'
                  : 'Activar modo claro'
              }
              aria-pressed={theme === 'dark'}
              title={
                theme === 'light'
                  ? 'Modo oscuro (clic o tecla)'
                  : 'Modo claro (clic o tecla)'
              }
              onClick={toggleTheme}
              onPointerEnter={() => {
                themeHoverRef.current = true;
                setIsThemeHovered(true);
              }}
              onPointerLeave={() => {
                themeHoverRef.current = false;
                setIsThemeHovered(false);
                if (themeBtnRef.current) {
                  themeBtnRef.current.style.removeProperty('--mx');
                  themeBtnRef.current.style.removeProperty('--my');
                }
              }}
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const mx = ((e.clientX - rect.left) / rect.width - 0.5) * 6;
                const my = ((e.clientY - rect.top) / rect.height - 0.5) * 6;
                e.currentTarget.style.setProperty('--mx', `${mx.toFixed(1)}px`);
                e.currentTarget.style.setProperty('--my', `${my.toFixed(1)}px`);
              }}
            >
              <svg
                className="moon-icon"
                width="19"
                height="19"
                viewBox="0 0 256 256"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M210.69 158.18A96.78 96.78 0 0 1 192 160 96.11 96.11 0 0 1 96 64a96.78 96.78 0 0 1 1.82-18.69A96.04 96.04 0 1 0 210.69 158.18Z"
                  fill={theme === 'dark' ? 'currentColor' : 'none'}
                  stroke="currentColor"
                  strokeWidth="18"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <a
              href={PDF_URL}
              download="Caio_Kronbauer_Resume_English.pdf"
              className="bag-cta-btn"
            >
              <span>Descargar PDF</span>
            </a>
          </div>
        </div>
      </header>

      <main className="cv-main">
        <div className="container cv-stack">
          <section className="section-card cv-hero-card">
            <img
              src={HERO_WORKSPACE_IMG}
              alt="Espacio de trabajo minimalista frente al mar al atardecer"
              className="cv-hero-bg"
            />
            <div className="cv-hero-scrim" aria-hidden="true" />
            <div className="cv-hero-content">
              <h1 className="cv-title">Caio Lucio Kronbauer</h1>
              <p className="cv-subtitle">
                Senior QA Engineer · Test Automation · API &amp; Backend Testing · AI
              </p>
            </div>
          </section>

          <section className="section-card cv-viewer-card">
            <PdfDocumentViewer
              url={PDF_URL}
              fileName="Caio_Kronbauer_Resume_English.pdf"
            />
            <div className="cv-viewer-footer">
              <a
                href="https://github.com/PorfolioCaioLucio/porfolioAutomation"
                target="_blank"
                rel="noopener noreferrer"
                className="portfolio-btn"
                id="cv-repo-btn"
                aria-label="Repositorio de automatización en GitHub"
              >
                <canvas
                  ref={repoCanvasRef}
                  className="portfolio-btn-canvas"
                  aria-hidden="true"
                />
                <span className="portfolio-btn-label">Repositorio</span>
              </a>
            </div>
          </section>

          <section className="section-card cv-history-card">
            <div className="cv-history-header">
              <div>
                <h2 className="cv-history-title">
                  Contador de clicks en Porfolio ({visibleTotalClicks})
                </h2>
              </div>
              <div className="cv-history-actions">
                <span className="cv-history-count">
                  {visibleClicks.length} visibles
                </span>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm portfolio-clear-btn"
                  id="cv-clear-clicks-btn"
                  title="Borra los datos visibles solo en el frontend sin eliminar la base de datos"
                  onClick={() =>
                    setClearState(clearFrontendClicksView(stats.totalClicks))
                  }
                >
                  Borrar datos
                </button>
              </div>
            </div>

            {visibleClicks.length === 0 ? (
              <p className="cv-history-empty">
                No hay clicks visibles en esta vista local.
              </p>
            ) : (
              <div className="cv-history-list">
                {visibleClicks.map((click, index) => (
                  <div key={click.id} className="cv-history-row">
                    <span className="cv-history-index">
                      #{Math.max(1, visibleTotalClicks - index)}
                    </span>
                    <span className="cv-history-date">
                      {formatClickSpanish(
                        click.day,
                        click.month,
                        click.year,
                        click.hour,
                        click.minute
                      )}
                    </span>
                    <span className="cv-history-mono">
                      {pad2(click.hour)}:{pad2(click.minute)} · Día {pad2(click.day)} · Mes{' '}
                      {pad2(click.month)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <a
            href="/"
            className="portfolio-btn"
            id="pizzeria-btn"
            aria-label="Pizzeria — Volver a la página principal"
          >
            <canvas
              ref={pizzeriaCanvasRef}
              className="portfolio-btn-canvas"
              aria-hidden="true"
            />
            <span className="portfolio-btn-label">Pizzeria</span>
          </a>
          <span>Currículum Vitae independiente · Caio Kronbauer</span>
          <span>(c) 2026 Kronbauer</span>
        </div>
      </footer>
    </>
  );
}
