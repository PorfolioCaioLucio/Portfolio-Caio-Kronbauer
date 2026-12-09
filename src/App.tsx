import { useEffect, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initHeroCanvas } from './webgl/heroCanvas';
import { initSpecsCanvas } from './webgl/specsCanvas';
import { initPortfolioButtonCanvas } from './webgl/portfolioButtonCanvas';
import {
  clearFrontendClicksView,
  FrontendClearState,
  getFrontendClearState,
  getVisibleClickCount,
  recordPortfolioClick,
  subscribePortfolioStats,
} from './services/portfolioTracker';
import { BagItem, clearCart, loadCart, saveCart } from './services/cartStorage';

import imgMuzzarella from './assets/images/pizza_muzzarella_1796337972804.jpg';
import imgCalabresa from './assets/images/pizza_calabresa_1796337973931.jpg';
import imgFugazzeta from './assets/images/pizza_fugazzeta_1796337974181.jpg';
import imgNapolitana from './assets/images/pizza_napolitana_1796337974414.jpg';
import imgFaina from './assets/images/faina_garbanzo_1796337974460.jpg';
import imgEmpanadas from './assets/images/empanadas_criollas_1796337975263.jpg';
import imgOchoPorciones from './assets/images/pizza_ocho_porciones_1796345480612.jpg';
import imgVino from './assets/images/bebida_vino_1796346540496.jpg';
import imgCerveza from './assets/images/bebida_cerveza_1796346540628.jpg';
import imgGaseosa from './assets/images/bebida_gaseosa_1796346541420.jpg';
import imgMoscato from './assets/images/bebida_moscato_1796346541783.jpg';
import imgFernet from './assets/images/bebida_fernet_1796346541230.jpg';
import imgAgua from './assets/images/bebida_agua_1796346541384.jpg';

gsap.registerPlugin(ScrollTrigger);

type ItemId =
  | 'muzzarella'
  | 'calabresa'
  | 'fugazzeta'
  | 'napolitana'
  | 'faina'
  | 'empanadas';

type DrinkId =
  | 'vino'
  | 'cerveza'
  | 'gaseosa'
  | 'moscato'
  | 'fernet'
  | 'agua';

interface DrinkOption {
  id: DrinkId;
  name: string;
  detail: string;
  price: number;
  image: string;
}

const DRINK_OPTIONS: DrinkOption[] = [
  { id: 'vino', name: 'Vino', detail: 'Malbec · 750 ml', price: 14, image: imgVino },
  { id: 'cerveza', name: 'Cerveza', detail: 'Artesanal · 1 L', price: 9, image: imgCerveza },
  { id: 'gaseosa', name: 'Gaseosa', detail: 'Línea clásica · 1,5 L', price: 5, image: imgGaseosa },
  { id: 'moscato', name: 'Moscato', detail: 'Dulce porteño', price: 8, image: imgMoscato },
  { id: 'fernet', name: 'Fernet', detail: 'Con cola y hielo', price: 10, image: imgFernet },
  { id: 'agua', name: 'Agua', detail: 'Mineral · 500 ml', price: 3, image: imgAgua },
];

interface FormatOption {
  label: string;
  price: number;
  scale: number;
}

interface MenuItemMeta {
  id: ItemId;
  shortName: string;
  name: string;
  subtitle: string;
  image: string;
  alt: string;
  cooking: string;
  dough: string;
  pairing: string;
  formats: FormatOption[];
}

const MENU_ITEMS: Record<ItemId, MenuItemMeta> = {
  muzzarella: {
    id: 'muzzarella',
    shortName: 'Muzzarella',
    name: 'Pizza de Muzzarella',
    subtitle: 'Doble muzzarella hilada, tomate triturado, orégano y aceitunas verdes',
    image: imgMuzzarella,
    alt: 'Pizza de muzzarella artesanal con aceitunas verdes y orégano recién salida del horno de piedra',
    cooking: 'Horno de piedra a 450 °C',
    dough: 'Masa madre · 48 hs de frío',
    pairing: 'Ideal con fainá de garbanzo',
    formats: [
      { label: 'Chica (4 porciones)', price: 14, scale: 0.96 },
      { label: 'Grande (8 porciones)', price: 22, scale: 1.0 },
      { label: 'Grande + 2 Fainá', price: 27, scale: 1.04 },
    ],
  },
  calabresa: {
    id: 'calabresa',
    shortName: 'Calabresa',
    name: 'Pizza Calabresa',
    subtitle: 'Longaniza calabresa curada, doble muzzarella, provolone y ají molido',
    image: imgCalabresa,
    alt: 'Pizza calabresa con rodajas doradas de longaniza picante y queso fundido sobre pizarra oscura',
    cooking: 'Horno de piedra a 450 °C',
    dough: 'Masa madre · 48 hs de frío',
    pairing: 'Vino tinto o cerveza roja',
    formats: [
      { label: 'Chica (4 porciones)', price: 17, scale: 0.96 },
      { label: 'Grande (8 porciones)', price: 26, scale: 1.0 },
      { label: 'Grande + 2 Fainá', price: 31, scale: 1.04 },
    ],
  },
  fugazzeta: {
    id: 'fugazzeta',
    shortName: 'Fugazzeta',
    name: 'Pizza Fugazzeta',
    subtitle: 'Cebolla dulce caramelizada, muzzarella fundida, oliva y pimienta negra',
    image: imgFugazzeta,
    alt: 'Pizza fugazzeta porteña con abundante cebolla caramelizada y muzzarella derretida',
    cooking: 'Horno de piedra a 430 °C',
    dough: 'Al molde esponjoso o a la piedra',
    pairing: 'Fainá clásica con pimienta',
    formats: [
      { label: 'Chica (4 porciones)', price: 16, scale: 0.96 },
      { label: 'Grande (8 porciones)', price: 25, scale: 1.0 },
      { label: 'Grande + 2 Fainá', price: 30, scale: 1.04 },
    ],
  },
  napolitana: {
    id: 'napolitana',
    shortName: 'Napolitana',
    name: 'Pizza Napolitana',
    subtitle: 'Tomate fresco en rodajas, muzzarella, provenzal de ajo y perejil, aceitunas',
    image: imgNapolitana,
    alt: 'Pizza napolitana con rodajas de tomate fresco, ajo y perejil provenzal y aceitunas verdes',
    cooking: 'Horno de piedra a 450 °C',
    dough: 'Masa madre · 48 hs de frío',
    pairing: 'Aceite de oliva y fainá',
    formats: [
      { label: 'Chica (4 porciones)', price: 16, scale: 0.96 },
      { label: 'Grande (8 porciones)', price: 25, scale: 1.0 },
      { label: 'Grande + 2 Fainá', price: 30, scale: 1.04 },
    ],
  },
  faina: {
    id: 'faina',
    shortName: 'Fainá',
    name: 'Fainá de Garbanzo',
    subtitle: 'Harina de garbanzo tostada en molde de hierro con pimienta negra molida',
    image: imgFaina,
    alt: 'Porciones doradas y crocantes de fainá de garbanzo espolvoreadas con pimienta negra',
    cooking: 'Molde de hierro a 440 °C',
    dough: '100% harina de garbanzo y oliva',
    pairing: 'Sobre muzzarella o fugazzeta',
    formats: [
      { label: 'Porción', price: 4, scale: 0.96 },
      { label: 'Media (4 porciones)', price: 12, scale: 1.0 },
      { label: 'Entera (8 porciones)', price: 20, scale: 1.04 },
    ],
  },
  empanadas: {
    id: 'empanadas',
    shortName: 'Empanadas',
    name: 'Empanadas Criollas',
    subtitle: 'Carne cortada a cuchillo, jamón y queso o humita con repulgue artesanal',
    image: imgEmpanadas,
    alt: 'Empanadas criollas doradas al horno con repulgue artesanal sobre plato de cerámica oscura',
    cooking: 'Horno de barro a 380 °C',
    dough: 'Masa criolla hojaldrada a mano',
    pairing: 'Salsa yasgua y limón fresco',
    formats: [
      { label: '2 Unidades', price: 7, scale: 0.96 },
      { label: 'Media Docena (6)', price: 18, scale: 1.0 },
      { label: 'Docena (12)', price: 34, scale: 1.04 },
    ],
  },
};

const ITEM_ORDER: ItemId[] = [
  'muzzarella',
  'calabresa',
  'fugazzeta',
  'napolitana',
  'faina',
  'empanadas',
];

const EMPANADA_FLAVORS = [
  'Carne cortada a cuchillo',
  'Jamón y queso',
  'Humita',
] as const;

type EmpanadaFlavor = (typeof EMPANADA_FLAVORS)[number];

const SHOWCASE_STAGES = [
  {
    src: imgMuzzarella,
    alt: 'Pizza de muzzarella dorada con aceitunas verdes frente al horno de leña',
    title: 'Pizza de Muzzarella',
    sub: 'Doble muzzarella hilada, salsa de tomate triturado, orégano y aceitunas verdes',
  },
  {
    src: imgCalabresa,
    alt: 'Pizza calabresa artesanal con longaniza picante curada sobre pizarra',
    title: 'Pizza Calabresa',
    sub: 'Rodajas de longaniza calabresa crocante al borde sobre queso fundido',
  },
  {
    src: imgFugazzeta,
    alt: 'Pizza fugazzeta porteña recién cortada con cebolla caramelizada y queso fundido',
    title: 'Pizza Fugazzeta',
    sub: 'Cebolla dulce caramelizada al horno de piedra sobre base de muzzarella',
  },
  {
    src: imgNapolitana,
    alt: 'Pizza napolitana con tomate fresco en rodajas, provenzal y aceitunas verdes',
    title: 'Pizza Napolitana',
    sub: 'Tomate perita fresco, ajo, perejil picado y borde aireado de masa madre',
  },
];

function SafeImg({
  src,
  alt,
  className,
  style,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="img-fallback" role="img" aria-label={alt}>
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M16 5L26 25C20 27.2 12 27.2 6 25L16 5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="15" cy="17" r="1.5" fill="currentColor" />
          <circle cx="19" cy="21" r="1.5" fill="currentColor" />
        </svg>
        <span>{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      style={style}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

export default function App() {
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
  const [selectedItem, setSelectedItem] = useState<ItemId>('muzzarella');
  const [formatIdx, setFormatIdx] = useState<number>(1);
  const [empanadaFlavor, setEmpanadaFlavor] = useState<EmpanadaFlavor>(
    'Carne cortada a cuchillo'
  );
  const [activeStage, setActiveStage] = useState<number>(0);
  const [splitPct, setSplitPct] = useState<number>(50);
  const [splitAnimate, setSplitAnimate] = useState<boolean>(false);
  const [bag, setBag] = useState<BagItem[]>(() => loadCart());
  const [drinksOpen, setDrinksOpen] = useState<boolean>(false);
  const [selectedDrinks, setSelectedDrinks] = useState<
    Partial<Record<DrinkId, number>>
  >({});
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [portfolioClicks, setPortfolioClicks] = useState<number>(0);
  const [clearState, setClearState] = useState<FrontendClearState>(() =>
    getFrontendClearState()
  );
  const [isRecordingPortfolio, setIsRecordingPortfolio] = useState<boolean>(false);

  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const specsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const portfolioCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroStageRef = useRef<HTMLDivElement | null>(null);
  const tiltWrapRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);
  const bentoGridRef = useRef<HTMLDivElement | null>(null);
  const compWrapRef = useRef<HTMLDivElement | null>(null);
  const themeBtnRef = useRef<HTMLButtonElement | null>(null);
  const themeHoverRef = useRef<boolean>(false);
  const themePulseTimerRef = useRef<number | null>(null);
  const isDraggingRef = useRef<boolean>(false);

  useEffect(() => {
    saveCart(bag);
  }, [bag]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('corrientes-theme-v2', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const unsubStats = subscribePortfolioStats((stats) => {
      setPortfolioClicks(stats.totalClicks);
    });
    return () => unsubStats();
  }, []);

  useEffect(() => {
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const cleanupHeroGl = initHeroCanvas(heroCanvasRef.current);
    const cleanupSpecsGl = initSpecsCanvas(
      specsCanvasRef.current,
      imgOchoPorciones
    );
    const cleanupPortfolioGl = initPortfolioButtonCanvas(portfolioCanvasRef.current);

    let lenis: InstanceType<typeof Lenis> | null = null;
    let lenisTicker: ((time: number) => void) | null = null;
    if (!prefersReduced) {
      lenis = new Lenis({
        duration: 1.05,
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });
      lenis.on('scroll', ScrollTrigger.update);
      lenisTicker = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(lenisTicker);
      gsap.ticker.lagSmoothing(0);
    }

    let targetRotX = 0;
    let targetRotY = 0;
    let curRotX = 0;
    let curRotY = 0;
    let velX = 0;
    let velY = 0;
    let tiltTicker: (() => void) | null = null;

    const heroStage = heroStageRef.current;
    const onHeroMove = (e: PointerEvent) => {
      if (!heroStage) return;
      const rect = heroStage.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetRotY = nx * 9;
      targetRotX = -ny * 7;
    };
    const onHeroLeave = () => {
      targetRotX = 0;
      targetRotY = 0;
    };

    if (heroStage && tiltWrapRef.current && !prefersReduced) {
      heroStage.addEventListener('pointermove', onHeroMove);
      heroStage.addEventListener('pointerleave', onHeroLeave);
      tiltTicker = () => {
        const ax = (targetRotX - curRotX) * 0.08;
        const ay = (targetRotY - curRotY) * 0.08;
        velX = (velX + ax) * 0.82;
        velY = (velY + ay) * 0.82;
        curRotX += velX;
        curRotY += velY;
        if (tiltWrapRef.current) {
          tiltWrapRef.current.style.transform = `rotateX(${curRotX.toFixed(2)}deg) rotateY(${curRotY.toFixed(2)}deg)`;
        }
        if (shadowRef.current) {
          shadowRef.current.style.transform = `translateX(${(-curRotY * 1.4).toFixed(1)}px) scale(${1 - Math.abs(curRotX) * 0.01})`;
        }
      };
      gsap.ticker.add(tiltTicker);
    }

    const gsapCtx = gsap.context(() => {
      if (prefersReduced) return;

      if (bentoGridRef.current) {
        gsap.from('.reveal-tile', {
          y: 28,
          scale: 0.96,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: bentoGridRef.current,
            start: 'top 82%',
            once: true,
          },
        });
      }
    });

    return () => {
      if (themePulseTimerRef.current !== null) {
        window.clearTimeout(themePulseTimerRef.current);
        themePulseTimerRef.current = null;
      }
      cleanupHeroGl();
      cleanupSpecsGl();
      cleanupPortfolioGl();
      gsapCtx.revert();
      if (tiltTicker) gsap.ticker.remove(tiltTicker);
      if (lenisTicker) gsap.ticker.remove(lenisTicker);
      lenis?.destroy();
      heroStage?.removeEventListener('pointermove', onHeroMove);
      heroStage?.removeEventListener('pointerleave', onHeroLeave);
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
      if (e.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false);
        return;
      }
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
  }, [drawerOpen]);

  const selectStage = (idx: number) => {
    const total = SHOWCASE_STAGES.length;
    setActiveStage(((idx % total) + total) % total);
  };

  const prevStage = () => selectStage(activeStage - 1);
  const nextStage = () => selectStage(activeStage + 1);

  const updateSplit = (pct: number, animate: boolean) => {
    const clamped = Math.max(0, Math.min(100, pct));
    setSplitAnimate(animate);
    setSplitPct(clamped);
  };

  const handleCompPointerDown = (e: {
    currentTarget: HTMLDivElement;
    pointerId: number;
    clientX: number;
  }) => {
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    updateSplit(((e.clientX - rect.left) / rect.width) * 100, false);
  };

  const handleCompPointerMove = (e: {
    currentTarget: HTMLDivElement;
    clientX: number;
  }) => {
    if (!isDraggingRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    updateSplit(((e.clientX - rect.left) / rect.width) * 100, false);
  };

  const handleCompPointerUp = () => {
    isDraggingRef.current = false;
  };

  const handleSelectItem = (itemId: ItemId) => {
    setSelectedItem(itemId);
    setFormatIdx(1);
  };

  const activeMeta = MENU_ITEMS[selectedItem];
  const activeFormat = activeMeta.formats[formatIdx] ?? activeMeta.formats[1];

  const updateSelectedDrinkQty = (drinkId: DrinkId, delta: number) => {
    setSelectedDrinks((prev) => {
      const nextQty = Math.max(0, (prev[drinkId] ?? 0) + delta);
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[drinkId];
        return copy;
      }
      return { ...prev, [drinkId]: nextQty };
    });
  };

  const selectedDrinkCount = DRINK_OPTIONS.reduce(
    (sum, d) => sum + (selectedDrinks[d.id] ?? 0),
    0
  );
  const drinksSubtotal = DRINK_OPTIONS.reduce(
    (sum, d) => sum + d.price * (selectedDrinks[d.id] ?? 0),
    0
  );

  const addToBag = () => {
    setBag((prev) => {
      const next = [...prev];

      const mergeItem = (incoming: BagItem) => {
        const idx = next.findIndex((item) => item.key === incoming.key);
        if (idx >= 0) {
          next[idx] = { ...next[idx], qty: next[idx].qty + incoming.qty };
        } else {
          next.push(incoming);
        }
      };

      const itemKey =
        selectedItem === 'empanadas'
          ? `menu-${selectedItem}-${activeFormat.label}-${empanadaFlavor}`
          : `menu-${selectedItem}-${activeFormat.label}`;
      const itemFormatLabel =
        selectedItem === 'empanadas'
          ? `${activeFormat.label} · ${empanadaFlavor}`
          : activeFormat.label;

      mergeItem({
        key: itemKey,
        name: activeMeta.name,
        formatLabel: itemFormatLabel,
        price: activeFormat.price,
        qty: 1,
        image: activeMeta.image,
        fallbackTitle: activeMeta.shortName,
      });

      DRINK_OPTIONS.forEach((drink) => {
        const qty = selectedDrinks[drink.id] ?? 0;
        if (qty > 0) {
          mergeItem({
            key: `drink-${drink.id}`,
            name: drink.name,
            formatLabel: drink.detail,
            price: drink.price,
            qty,
            image: drink.image,
            fallbackTitle: drink.name,
          });
        }
      });

      return next;
    });
    setSelectedDrinks({});
    setDrawerOpen(true);
  };

  const updateBagQty = (idx: number, delta: number) => {
    setBag((prev) => {
      const next = [...prev];
      const updatedQty = next[idx].qty + delta;
      if (updatedQty <= 0) {
        next.splice(idx, 1);
      } else {
        next[idx] = { ...next[idx], qty: updatedQty };
      }
      return next;
    });
  };

  const handleClearBag = () => {
    clearCart();
    setBag([]);
  };

  const handleCheckout = () => {
    if (bag.length === 0) return;
    saveCart(bag);
    window.location.assign('/checkout.html');
  };

  const handlePortfolioClick = async (e: ReactMouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    if (isRecordingPortfolio) return;
    setIsRecordingPortfolio(true);
    try {
      await Promise.race([
        recordPortfolioClick(),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1600)),
      ]);
    } catch (error) {
      console.error('Error al registrar click en Porfolio:', error);
    } finally {
      window.location.assign('/cv.html');
    }
  };

  const visiblePortfolioClicks = getVisibleClickCount(
    portfolioClicks,
    clearState
  );
  const totalQty = bag.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = bag.reduce((sum, item) => sum + item.price * item.qty, 0);

  return (
    <>
      <canvas
        ref={heroCanvasRef}
        id="hero-gl-canvas"
        className="page-gl-canvas"
        aria-hidden="true"
      />
      <div className="grain-overlay" aria-hidden="true" />

      {/* Strictly 3-Zone Top Bar: Brand — Nav Links — Primary Action */}
      <header className="site-header" id="site-header">
        <div className="container header-inner">
          <a
            href="#hero"
            className="brand-wordmark"
            aria-label="RICOBERTO — Inicio"
            title="RICOBERTO"
          >
            <svg
              className="brand-logo-svg"
              width="52"
              height="46"
              viewBox="0 0 64 56"
              fill="none"
              aria-hidden="true"
            >
              {/* Ears */}
              <circle
                cx="11"
                cy="29"
                r="4.2"
                fill="#f4c59f"
                stroke="#161513"
                strokeWidth="2.3"
              />
              <circle
                cx="53"
                cy="29"
                r="4.2"
                fill="#f4c59f"
                stroke="#161513"
                strokeWidth="2.3"
              />
              {/* Plump cheerful face */}
              <path
                d="M12.5 26.5C12.5 14 21 9.5 32 9.5C43 9.5 51.5 14 51.5 26.5C53.2 34.5 49.5 45.5 32 46C14.5 45.5 10.8 34.5 12.5 26.5Z"
                fill="#f4c59f"
                stroke="#161513"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              {/* Hair */}
              <path
                d="M16 18C16 11 22 6 31 6.5C35 4.5 42 6.5 44 10.5C47.5 11.5 49.5 15 48.5 18.5C44 13.5 37 12.5 32 13C26 12.5 20 14 16 18Z"
                fill="#3a261c"
                stroke="#161513"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Happy eyes */}
              <path
                d="M21 23.5C22.2 21.2 25.3 21.2 26.5 23.5"
                stroke="#161513"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              <path
                d="M37.5 23.5C38.7 21.2 41.8 21.2 43 23.5"
                stroke="#161513"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              {/* Chubby rosy cheeks */}
              <ellipse
                cx="19.5"
                cy="31"
                rx="4.2"
                ry="2.6"
                fill="#e47b67"
                opacity="0.7"
              />
              <ellipse
                cx="44.5"
                cy="31"
                rx="4.2"
                ry="2.6"
                fill="#e47b67"
                opacity="0.7"
              />
              {/* Nose */}
              <path
                d="M30 27.5C31.2 29.5 32.8 29.5 34 27.5"
                stroke="#161513"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {/* Mustache */}
              <path
                d="M22.5 32.5C25.5 29.5 29.5 30 32 32C34.5 30 38.5 29.5 41.5 32.5"
                stroke="#3a261c"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              {/* Open mouth */}
              <ellipse
                cx="32"
                cy="37.5"
                rx="7"
                ry="4.8"
                fill="#4a1612"
                stroke="#161513"
                strokeWidth="2"
              />
              {/* Pizza slice in mouth */}
              <path
                d="M29 36.5L56.5 37L45.5 51.5L29 36.5Z"
                fill="#f5c042"
                stroke="#161513"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {/* Pizza crust edge */}
              <path
                d="M56.5 37C54.5 43.5 50.5 48.5 45.5 51.5"
                stroke="#c96e28"
                strokeWidth="4.4"
                strokeLinecap="round"
              />
              <path
                d="M56.5 37C54.5 43.5 50.5 48.5 45.5 51.5"
                stroke="#161513"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {/* Pepperoni & olive toppings */}
              <circle cx="40.5" cy="40.5" r="2.2" fill="#9e2f24" />
              <circle cx="46.5" cy="43.5" r="2" fill="#9e2f24" />
              <circle cx="47.5" cy="39.5" r="1.4" fill="#4f773d" />
            </svg>
            <span className="brand-title">RICOBERTO</span>
          </a>

          <nav className="header-nav" aria-label="Principal">
            <a href="#showcase" className="nav-link">
              Pizzas
            </a>
            <a href="#thermal" className="nav-link">
              Horno
            </a>
            <a href="#craft" className="nav-link">
              Fainá & Empanadas
            </a>
            <a href="#order" className="nav-link">
              Pedir
            </a>
          </nav>

          <div className="header-action">
            <button
              ref={themeBtnRef}
              type="button"
              className={`icon-btn theme-moon-btn${
                isThemeHovered ? ' is-key-armed' : ''
              }${isThemePulsing ? ' is-key-triggered' : ''}`}
              id="theme-toggle"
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
            <button
              type="button"
              className="bag-cta-btn"
              id="bag-trigger"
              aria-label="Abrir carrito"
              onClick={() => setDrawerOpen(true)}
            >
              <span>Carrito</span>
              <span className="bag-cta-count" id="bag-count">
                ({totalQty})
              </span>
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* SECTION 1: Asymmetric Split Hero */}
        <section id="hero" className="hero">
          <div className="container">
            <div className="hero-grid section-card">
              <div className="hero-copy">
              <h1 className="hero-title">Masa madre y horno de piedra.</h1>
              <p className="hero-sub">
                Pizzas porteñas de muzzarella, calabresa, fugazzeta y napolitana
                horneadas a 450 °C, junto con fainá crocante de garbanzo y
                empanadas criollas hechas a mano.
              </p>

              <div className="hero-actions">
                <a href="#order" className="btn btn-primary">
                  Armar Pedido
                </a>
                <a href="#showcase" className="btn btn-ghost">
                  Ver Especialidades
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 256 256"
                    fill="none"
                    aria-hidden="true"
                  >
                    <line
                      x1="64"
                      y1="64"
                      x2="192"
                      y2="192"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                    />
                    <polyline
                      points="88 192 192 192 192 88"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </a>
              </div>
            </div>

            <div className="hero-stage" ref={heroStageRef} id="hero-stage">
              <div
                className="pizza-tilt-wrap"
                ref={tiltWrapRef}
                id="pizza-tilt-wrap"
              >
                <div className="hero-media-card">
                  <SafeImg
                    src={activeMeta.image}
                    alt={activeMeta.alt}
                    className="pizza-hero-img"
                    fallbackTitle={activeMeta.name}
                  />
                  <div className="hero-media-scrim" aria-hidden="true" />
                  <div className="hero-media-caption">
                    <div>
                      <div className="hero-media-title">{activeMeta.name}</div>
                      <div className="hero-media-desc">{activeMeta.subtitle}</div>
                    </div>
                    <span className="hero-media-price">
                      ${activeMeta.formats[1].price}
                    </span>
                  </div>
                </div>
              </div>
              <div className="pizza-shadow" ref={shadowRef} aria-hidden="true" />

              <div
                className="hero-swatches"
                role="radiogroup"
                aria-label="Elegir especialidad"
              >
                {ITEM_ORDER.map((id) => {
                  const item = MENU_ITEMS[id];
                  const isActive = selectedItem === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      className={`swatch-btn${isActive ? ' is-active' : ''}`}
                      aria-checked={isActive}
                      onClick={() => handleSelectItem(id)}
                    >
                      <span>{item.shortName}</span>
                    </button>
                  );
                })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Free-Scroll 4-Angle Pizza Carousel */}
        <section id="showcase" className="showcase-pin">
          <div className="container">
            <div className="showcase-card section-card">
              <div
                className="showcase-viewport"
                id="showcase-viewport"
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') prevStage();
                  if (e.key === 'ArrowRight') nextStage();
                }}
              >
            <div className="showcase-frames" id="showcase-frames">
              {SHOWCASE_STAGES.map((stage, i) => (
                <figure
                  key={stage.title}
                  className={`showcase-frame${activeStage === i ? ' is-active' : ''}`}
                  data-index={i}
                  aria-hidden={activeStage !== i}
                >
                  <SafeImg
                    src={stage.src}
                    alt={stage.alt}
                    className="showcase-img"
                    fallbackTitle={stage.title}
                  />
                </figure>
              ))}
            </div>

            <button
              type="button"
              className="showcase-arrow showcase-arrow-prev"
              aria-label="Pizza anterior"
              onClick={prevStage}
            >
              <svg
                width="22"
                height="22"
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
            </button>

            <button
              type="button"
              className="showcase-arrow showcase-arrow-next"
              aria-label="Siguiente pizza"
              onClick={nextStage}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 256 256"
                fill="none"
                aria-hidden="true"
              >
                <polyline
                  points="96 48 176 128 96 208"
                  stroke="currentColor"
                  strokeWidth="22"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <div className="showcase-hud">
              <div className="showcase-caption" id="showcase-caption">
                <h2 className="caption-title" id="caption-title">
                  {SHOWCASE_STAGES[activeStage].title}
                </h2>
                <p className="caption-sub" id="caption-sub">
                  {SHOWCASE_STAGES[activeStage].sub}
                </p>
              </div>

              <div
                className="showcase-dots"
                role="tablist"
                aria-label="Especialidades de pizza"
              >
                {SHOWCASE_STAGES.map((stage, i) => (
                  <button
                    key={stage.title}
                    type="button"
                    role="tab"
                    aria-selected={activeStage === i}
                    className={`stage-dot${activeStage === i ? ' is-active' : ''}`}
                    aria-label={`Ver ${stage.title}`}
                    onClick={() => selectStage(i)}
                  />
                ))}
                </div>
              </div>
            </div>
          </div>
          </div>
        </section>

        {/* SECTION 3: Interactive Comparison Slider (Calabresa vs Fugazzeta) */}
        <section id="thermal" className="thermal-section">
          <div className="container">
            <div className="thermal-grid section-card">
            <div
              className="comparison-wrap"
              ref={compWrapRef}
              id="comparison-wrap"
              onPointerDown={handleCompPointerDown}
              onPointerMove={handleCompPointerMove}
              onPointerUp={handleCompPointerUp}
              onPointerCancel={handleCompPointerUp}
            >
              <div className="comparison-layer">
                <SafeImg
                  src={imgFugazzeta}
                  alt="Pizza fugazzeta con cebolla dulce caramelizada y muzzarella"
                  className="comparison-img"
                  fallbackTitle="Fugazzeta"
                />
              </div>

              <div
                className="comparison-layer comparison-cold"
                id="comparison-cold"
                style={{
                  clipPath: `inset(0 ${100 - splitPct}% 0 0)`,
                  transition: splitAnimate
                    ? 'clip-path 380ms var(--ease-out)'
                    : 'none',
                }}
              >
                <SafeImg
                  src={imgCalabresa}
                  alt="Pizza calabresa con longaniza curada y provolone fundido"
                  className="comparison-img"
                  fallbackTitle="Calabresa"
                />
              </div>

              <div
                className={`comparison-handle${
                  splitPct <= 2 || splitPct >= 98 ? ' is-edge' : ''
                }`}
                id="comparison-handle"
                role="slider"
                tabIndex={0}
                aria-label="Comparar pizza calabresa y fugazzeta"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(splitPct)}
                style={{
                  left: `clamp(22px, ${splitPct}%, calc(100% - 22px))`,
                  transition: splitAnimate
                    ? 'left 380ms var(--ease-out)'
                    : 'none',
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') updateSplit(splitPct - 8, true);
                  if (e.key === 'ArrowRight') updateSplit(splitPct + 8, true);
                }}
              >
                <div className="handle-line" />
                <div className="handle-knob">
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 256 256"
                    fill="none"
                    aria-hidden="true"
                  >
                    <polyline
                      points="176 144 208 176 176 208"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <line
                      x1="48"
                      y1="176"
                      x2="208"
                      y2="176"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                    />
                    <polyline
                      points="80 112 48 80 80 48"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <line
                      x1="208"
                      y1="80"
                      x2="48"
                      y2="80"
                      stroke="currentColor"
                      strokeWidth="20"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            </div>

            <div className="thermal-copy">
              <h2 className="section-title">Del rojo intenso al dorado dulce.</h2>
              <p className="section-sub">
                Cada pizza fermenta 48 horas en frío antes de entrar al horno de
                ladrillo refractario. Deslizá para comparar la intensidad de
                nuestra Calabresa frente a la suavidad de la Fugazzeta.
              </p>

              <div
                className="segmented-control"
                role="tablist"
                aria-label="Comparar variedades"
              >
                <button
                  type="button"
                  role="tab"
                  className={`seg-btn${splitPct >= 98 ? ' is-active' : ''}`}
                  aria-selected={splitPct >= 98}
                  onClick={() => updateSplit(100, true)}
                >
                  Calabresa
                </button>
                <button
                  type="button"
                  role="tab"
                  className={`seg-btn${splitPct <= 2 ? ' is-active' : ''}`}
                  aria-selected={splitPct <= 2}
                  onClick={() => updateSplit(0, true)}
                >
                  Fugazzeta
                </button>
              </div>

              <div className="thermal-metrics">
                <div className="metric-item">
                  <span className="metric-value">450 °C</span>
                  <span className="metric-label">Horno de piedra</span>
                </div>
                <div className="metric-item">
                  <span className="metric-value">48 hs</span>
                  <span className="metric-label">Fermentación lenta</span>
                </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: Asymmetric 3-Tile Editorial Bento (Empanadas, Fainá & Horno) */}
        <section id="craft" className="bento-section">
          <div className="container">
            <div className="craft-panel section-card">
              <div className="section-header-stack">
                <h2 className="section-title">Fainá y empanadas de la casa.</h2>
              </div>

            <div className="bento-grid" ref={bentoGridRef}>
              <article className="bento-tile bento-tall reveal-tile">
                <SafeImg
                  src={imgEmpanadas}
                  alt="Empanadas criollas recién horneadas con repulgue artesanal"
                  className="bento-img"
                  fallbackTitle="Empanadas Criollas"
                />
                <div className="bento-footer">
                  <h3 className="bento-title">Empanadas Criollas</h3>
                  <p className="bento-sub">
                    Carne cortada a cuchillo, jamón y queso o humita con repulgue a mano
                  </p>
                </div>
              </article>

              <article className="bento-tile bento-top reveal-tile">
                <SafeImg
                  src={imgFaina}
                  alt="Porciones crocantes de fainá de garbanzo con pimienta negra"
                  className="bento-img"
                  fallbackTitle="Fainá de Garbanzo"
                />
                <div className="bento-footer">
                  <h3 className="bento-title">Fainá de Garbanzo</h3>
                  <p className="bento-sub">
                    Crocante por fuera, tierna por dentro y con pimienta recién molida
                  </p>
                </div>
              </article>

              <article className="bento-tile bento-bottom reveal-tile">
                <canvas
                  ref={specsCanvasRef}
                  id="specs-gl-canvas"
                  className="specs-canvas"
                  aria-hidden="true"
                />
                <div className="bento-footer bento-footer-specs">
                  <div>
                    <h3 className="bento-title">8 Porciones</h3>
                    <p className="bento-sub">Masa madre de 48 hs en frío</p>
                  </div>
                  <span className="spec-kicker">Piedra & Leña</span>
                </div>
              </article>
            </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: Interactive Menu Configurator + Order */}
        <section id="order" className="order-section">
          <div className="container">
            <div className="order-grid section-card">
            <div className={`order-visuals${drinksOpen ? ' is-drinks-open' : ''}`}>
              <div className="order-preview" id="order-preview">
                <SafeImg
                  src={activeMeta.image}
                  alt={activeMeta.alt}
                  className="order-pizza-img"
                  style={{ transform: `scale(${activeFormat.scale})` }}
                  fallbackTitle={activeMeta.name}
                />
              </div>

              <div
                id="order-beer-collapse"
                className={`order-drink-collapse${drinksOpen ? ' is-open' : ''}`}
                aria-hidden={!drinksOpen}
              >
                <div className="order-drink-collapse-inner">
                  {drinksOpen && (
                    <div className="order-drink-preview" id="order-beer-preview">
                      <SafeImg
                        src={imgCerveza}
                        alt="Cerveza artesanal fría servida en vaso junto a botella sobre pizarra"
                        className="order-beer-img"
                        fallbackTitle="Cerveza Artesanal"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="order-panel">
              <h2 className="section-title">{activeMeta.name}</h2>
              <p className="order-price" id="order-price">
                ${activeFormat.price}
              </p>

              <div className="config-group">
                <span className="config-label">Especialidad</span>
                <div className="option-row" id="order-finish-row">
                  {ITEM_ORDER.map((id) => {
                    const item = MENU_ITEMS[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        className={`pill-option${
                          selectedItem === id ? ' is-active' : ''
                        }`}
                        onClick={() => handleSelectItem(id)}
                      >
                        {item.shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="config-group">
                <span className="config-label">
                  {selectedItem === 'empanadas' ? 'Cantidad' : 'Formato'}
                </span>
                <div className="option-row" id="order-size-row">
                  {activeMeta.formats.map((opt, idx) => (
                    <button
                      key={opt.label}
                      type="button"
                      className={`pill-option${
                        formatIdx === idx ? ' is-active' : ''
                      }`}
                      onClick={() => setFormatIdx(idx)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {selectedItem === 'empanadas' && (
                <div className="config-group" id="order-empanada-flavor-group">
                  <span className="config-label">Gusto</span>
                  <div
                    className="radio-row"
                    role="radiogroup"
                    aria-label="Seleccionar gusto de empanadas"
                  >
                    {EMPANADA_FLAVORS.map((flavor) => {
                      const isSelected = empanadaFlavor === flavor;
                      return (
                        <label
                          key={flavor}
                          className={`radio-option${
                            isSelected ? ' is-active' : ''
                          }`}
                        >
                          <input
                            type="radio"
                            name="empanada-flavor"
                            value={flavor}
                            checked={isSelected}
                            onChange={() => setEmpanadaFlavor(flavor)}
                            className="radio-input"
                          />
                          <span>{flavor}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="config-group">
                <button
                  type="button"
                  className={`drinks-toggle${drinksOpen ? ' is-open' : ''}`}
                  id="order-drinks-toggle"
                  aria-expanded={drinksOpen}
                  aria-controls="order-drinks-panel"
                  onClick={() => setDrinksOpen((prev) => !prev)}
                >
                  <div className="drinks-toggle-text">
                    <span className="drinks-toggle-title">Bebidas</span>
                    <span className="drinks-toggle-meta">
                      {selectedDrinkCount > 0
                        ? `${selectedDrinkCount} ${
                            selectedDrinkCount === 1
                              ? 'seleccionada'
                              : 'seleccionadas'
                          } · +$${drinksSubtotal}`
                        : 'Vino, cerveza, gaseosa, moscato, fernet y agua'}
                    </span>
                  </div>
                  <svg
                    className="drinks-chevron"
                    width="18"
                    height="18"
                    viewBox="0 0 256 256"
                    fill="none"
                    aria-hidden="true"
                  >
                    <polyline
                      points="48 96 128 176 208 96"
                      stroke="currentColor"
                      strokeWidth="22"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <div
                  id="order-drinks-panel"
                  className={`drinks-panel${drinksOpen ? ' is-open' : ''}`}
                  aria-hidden={!drinksOpen}
                >
                  <div className="drinks-panel-inner">
                    <div className="drinks-list">
                      {DRINK_OPTIONS.map((drink) => {
                        const qty = selectedDrinks[drink.id] ?? 0;
                        return (
                          <div
                            key={drink.id}
                            className={`drink-row${qty > 0 ? ' is-selected' : ''}`}
                          >
                            <div className="drink-info">
                              <span className="drink-name">{drink.name}</span>
                              <span className="drink-detail">{drink.detail}</span>
                            </div>
                            <div className="drink-controls">
                              <span className="drink-price">${drink.price}</span>
                              <button
                                type="button"
                                className="qty-btn"
                                aria-label={`Quitar ${drink.name}`}
                                disabled={qty === 0}
                                tabIndex={drinksOpen ? 0 : -1}
                                onClick={() =>
                                  updateSelectedDrinkQty(drink.id, -1)
                                }
                              >
                                −
                              </button>
                              <span className="drink-qty">{qty}</span>
                              <button
                                type="button"
                                className="qty-btn"
                                aria-label={`Agregar ${drink.name}`}
                                tabIndex={drinksOpen ? 0 : -1}
                                onClick={() =>
                                  updateSelectedDrinkQty(drink.id, 1)
                                }
                              >
                                +
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="spec-list">
                <div className="spec-row">
                  <span className="spec-key">Cocción</span>
                  <span className="spec-val">{activeMeta.cooking}</span>
                </div>
                <div className="spec-row">
                  <span className="spec-key">Preparación</span>
                  <span className="spec-val">{activeMeta.dough}</span>
                </div>
                <div className="spec-row">
                  <span className="spec-key">Acompañamiento</span>
                  <span className="spec-val">{activeMeta.pairing}</span>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-full"
                id="add-to-bag-btn"
                onClick={addToBag}
              >
                <span>
                  Agregar al carrito — ${activeFormat.price + drinksSubtotal}
                </span>
              </button>
            </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="portfolio-actions">
            <a
              href="/cv.html"
              className="portfolio-btn"
              id="portfolio-btn"
              aria-label="Porfolio — Ir a página independiente del Currículum Vitae"
              onClick={handlePortfolioClick}
            >
              <canvas
                ref={portfolioCanvasRef}
                className="portfolio-btn-canvas"
                aria-hidden="true"
              />
              <span className="portfolio-btn-label">Porfolio</span>
              <span className="portfolio-btn-count" id="portfolio-click-count">
                ({visiblePortfolioClicks})
              </span>
            </a>
            <button
              type="button"
              className="btn btn-ghost btn-sm portfolio-clear-btn"
              id="portfolio-clear-btn"
              title="Reiniciar contador solo en el frontend (sin modificar la base de datos)"
              onClick={() =>
                setClearState(clearFrontendClicksView(portfolioClicks))
              }
            >
              Borrar datos
            </button>
          </div>
          <span>Muzzarella · Calabresa · Fugazzeta · Napolitana · Fainá · Empanadas</span>
          <span>(c) 2026 Kronbauer</span>
        </div>
      </footer>

      {/* Slide-Over Order Bag Drawer */}
      <div
        className="drawer-backdrop"
        id="drawer-backdrop"
        hidden={!drawerOpen}
        onClick={() => setDrawerOpen(false)}
      />
      <aside
        className="bag-drawer"
        id="bag-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        hidden={!drawerOpen}
      >
        <div className="drawer-header">
          <h2 id="drawer-title" className="drawer-title">
            Mi Carrito
          </h2>
          <button
            type="button"
            className="icon-btn"
            id="drawer-close"
            aria-label="Cerrar carrito"
            onClick={() => setDrawerOpen(false)}
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 256 256"
              fill="none"
              aria-hidden="true"
            >
              <line
                x1="200"
                y1="56"
                x2="56"
                y2="200"
                stroke="currentColor"
                strokeWidth="20"
                strokeLinecap="round"
              />
              <line
                x1="200"
                y1="200"
                x2="56"
                y2="56"
                stroke="currentColor"
                strokeWidth="20"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div className="drawer-body" id="drawer-body">
          <div className="drawer-empty" id="drawer-empty" hidden={bag.length > 0}>
            <p>Todavía no agregaste pizzas, fainá ni empanadas.</p>
            <a
              href="#order"
              className="btn btn-primary btn-sm"
              id="drawer-empty-cta"
              onClick={() => setDrawerOpen(false)}
            >
              Elegir del Menú
            </a>
          </div>

          <div className="drawer-items" id="drawer-items" hidden={bag.length === 0}>
            {bag.map((item, idx) => (
              <div key={item.key} className="bag-item">
                {item.image ? (
                  <SafeImg
                    src={item.image}
                    alt={item.name}
                    className="bag-item-thumb"
                    fallbackTitle={item.fallbackTitle}
                  />
                ) : (
                  <div className="bag-drink-thumb" aria-hidden="true">
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 256 256"
                      fill="none"
                    >
                      <path
                        d="M72 40h112l-12 72a44 44 0 0 1-88 0L72 40Z"
                        stroke="currentColor"
                        strokeWidth="18"
                        strokeLinejoin="round"
                      />
                      <line
                        x1="128"
                        y1="156"
                        x2="128"
                        y2="216"
                        stroke="currentColor"
                        strokeWidth="18"
                        strokeLinecap="round"
                      />
                      <line
                        x1="88"
                        y1="216"
                        x2="168"
                        y2="216"
                        stroke="currentColor"
                        strokeWidth="18"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                )}
                <div className="bag-item-info">
                  <div className="bag-item-name">{item.name}</div>
                  <div className="bag-item-meta">
                    {item.formatLabel} · ${item.price}
                  </div>
                  <div className="bag-qty-row">
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label="Disminuir cantidad"
                      onClick={() => updateBagQty(idx, -1)}
                    >
                      -
                    </button>
                    <span className="bag-qty">{item.qty}</span>
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label="Aumentar cantidad"
                      onClick={() => updateBagQty(idx, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="drawer-footer" id="drawer-footer" hidden={bag.length === 0}>
          <div className="drawer-total-row">
            <span>Total</span>
            <span className="drawer-total" id="drawer-total">
              ${totalPrice}
            </span>
          </div>
          <div className="drawer-footer-actions">
            <button
              type="button"
              className="btn btn-primary btn-full"
              id="checkout-btn"
              disabled={bag.length === 0}
              onClick={handleCheckout}
            >
              Confirmar Pedido
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-full"
              id="clear-cart-btn"
              disabled={bag.length === 0}
              onClick={handleClearBag}
            >
              Vaciar
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
