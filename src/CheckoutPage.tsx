import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { auth } from './firebase';
import { initHeroCanvas } from './webgl/heroCanvas';
import { BagItem, clearCart, loadCart, saveCart } from './services/cartStorage';
import {
  ConfirmedOrderReceipt,
  DeliveryMode,
  submitCheckoutOrder,
} from './services/orderService';

type EmailAuthMode = 'login' | 'register';

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Se cerró la ventana de Google antes de completar el inicio de sesión.';
    case 'auth/popup-blocked':
      return 'El navegador bloqueó la ventana emergente de Google. Permití ventanas emergentes e intentá nuevamente.';
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Correo electrónico o contraseña incorrectos.';
    case 'auth/email-already-in-use':
      return 'Ese correo ya está registrado. Probá iniciar sesión con tu contraseña o con Google.';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos seguidos. Esperá unos instantes antes de volver a intentar.';
    case 'auth/operation-not-allowed':
      return 'El acceso con correo y contraseña aún no está habilitado en Firebase Authentication. Podés habilitarlo en la consola de Firebase o iniciar sesión automáticamente con tu cuenta de Google.';
    default:
      return error instanceof Error
        ? error.message
        : 'No se pudo completar la autenticación. Intentá nuevamente.';
  }
}

function getUserInitials(user: User): string {
  const base = (user.displayName || user.email || 'R').trim();
  const parts = base.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return base.slice(0, 2).toUpperCase();
}

export default function CheckoutPage() {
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

  const [cart, setCart] = useState<BagItem[]>(() => loadCart());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  const [emailMode, setEmailMode] = useState<EmailAuthMode>('login');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [registerName, setRegisterName] = useState<string>('');
  const [registerAddress, setRegisterAddress] = useState<string>('');
  const [registerPhone, setRegisterPhone] = useState<string>('');
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('pickup');
  const [address, setAddress] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [submittingOrder, setSubmittingOrder] = useState<boolean>(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ConfirmedOrderReceipt | null>(null);

  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);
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
    const unsubscribeAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setAuthError(null);
        setCustomerName((prev) => {
          if (prev.trim()) return prev;
          if (nextUser.displayName?.trim()) return nextUser.displayName.trim();
          const emailPrefix = nextUser.email?.split('@')[0] ?? '';
          return emailPrefix;
        });
        try {
          const savedRaw = window.localStorage.getItem(
            `ricoberto-customer-contact-v1:${nextUser.uid}`
          );
          if (savedRaw) {
            const parsed = JSON.parse(savedRaw) as {
              phone?: unknown;
              address?: unknown;
            };
            if (typeof parsed.phone === 'string' && parsed.phone.trim()) {
              setPhone((prev) => (prev.trim() ? prev : parsed.phone as string));
            }
            if (typeof parsed.address === 'string' && parsed.address.trim()) {
              setAddress((prev) =>
                prev.trim() ? prev : (parsed.address as string)
              );
            }
          }
        } catch {
          // ignore storage errors
        }
      }
    });

    return () => {
      if (themePulseTimerRef.current !== null) {
        window.clearTimeout(themePulseTimerRef.current);
      }
      cleanupGl();
      unsubscribeAuth();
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

  useEffect(() => {
    if (!receipt) {
      saveCart(cart);
    }
  }, [cart, receipt]);

  const updateCartQty = (idx: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      const updated = next[idx].qty + delta;
      if (updated <= 0) {
        next.splice(idx, 1);
      } else {
        next[idx] = { ...next[idx], qty: updated };
      }
      return next;
    });
  };

  const handleClearCart = () => {
    clearCart();
    setCart([]);
  };

  const handleGoogleSignIn = async () => {
    if (authBusy) return;
    setAuthError(null);
    setAuthBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (authBusy) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setAuthError('Ingresá tu correo electrónico.');
      return;
    }
    if (password.length < 6) {
      setAuthError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (emailMode === 'register' && !registerName.trim()) {
      setAuthError('Ingresá tu nombre para crear la cuenta.');
      return;
    }
    if (emailMode === 'register' && registerAddress.trim().length < 4) {
      setAuthError('Ingresá tu dirección para crear la cuenta.');
      return;
    }
    if (emailMode === 'register' && registerPhone.trim().length < 4) {
      setAuthError('Ingresá tu teléfono de contacto para crear la cuenta.');
      return;
    }

    setAuthError(null);
    setAuthBusy(true);
    try {
      if (emailMode === 'login') {
        await signInWithEmailAndPassword(auth, trimmedEmail, password);
      } else {
        const cred = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        const cleanName = registerName.trim();
        const cleanAddress = registerAddress.trim();
        const cleanPhone = registerPhone.trim();
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
          setCustomerName(cleanName);
        }
        if (cleanPhone) setPhone(cleanPhone);
        if (cleanAddress) setAddress(cleanAddress);
        try {
          window.localStorage.setItem(
            `ricoberto-customer-contact-v1:${cred.user.uid}`,
            JSON.stringify({ phone: cleanPhone, address: cleanAddress })
          );
        } catch {
          // ignore storage errors
        }
      }
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setOrderError(null);
    await signOut(auth);
  };

  const handlePlaceOrder = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submittingOrder || cart.length === 0) return;

    if (!customerName.trim()) {
      setOrderError('Ingresá tu nombre para preparar el pedido.');
      return;
    }
    if (phone.trim().length < 4) {
      setOrderError('Ingresá un teléfono de contacto válido.');
      return;
    }
    if (deliveryMode === 'delivery' && address.trim().length < 4) {
      setOrderError('Ingresá la dirección para el envío a domicilio.');
      return;
    }

    setOrderError(null);
    setSubmittingOrder(true);
    try {
      const confirmed = await submitCheckoutOrder({
        customerName,
        phone,
        deliveryMode,
        address,
        notes,
        items: cart,
      });
      if (user) {
        try {
          window.localStorage.setItem(
            `ricoberto-customer-contact-v1:${user.uid}`,
            JSON.stringify({
              phone: phone.trim(),
              address: address.trim(),
            })
          );
        } catch {
          // ignore storage errors
        }
      }
      clearCart();
      setCart([]);
      setReceipt(confirmed);
    } catch (error) {
      setOrderError(
        error instanceof Error
          ? error.message
          : 'No pudimos confirmar el pedido. Intentá nuevamente.'
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  const displayItems = receipt ? receipt.items : cart;
  const totalQty = displayItems.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = displayItems.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );

  const isGoogleUser = Boolean(
    user?.providerData?.some((p) => p.providerId === 'google.com')
  );

  return (
    <>
      <canvas
        ref={heroCanvasRef}
        id="checkout-gl-canvas"
        className="page-gl-canvas"
        aria-hidden="true"
      />
      <div className="grain-overlay" aria-hidden="true" />

      <header className="site-header" id="checkout-header">
        <div className="container header-inner">
          <a
            href="/"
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

            <a href="/" className="btn btn-ghost btn-sm" id="checkout-back-home">
              Volver a la Home
            </a>
          </div>
        </div>
      </header>

      <main className="checkout-main-wrap">
        <section className="checkout-section">
          <div className="container">
            <div className="checkout-header-block">
              <span className="eyebrow-kicker">Finalizar compra</span>
              <h1 className="checkout-title">Checkout</h1>
              <p className="checkout-subtitle">
                Ingresá escribiendo tu mail o logueate automáticamente con tu cuenta de Google para confirmar tu pedido.
              </p>
            </div>

            <div className="checkout-grid">
              <div className="checkout-primary section-card">
                {receipt ? (
                  <div className="checkout-receipt" id="checkout-receipt">
                    <div className="checkout-receipt-badge">
                      <svg
                        width="24"
                        height="24"
                        viewBox="0 0 256 256"
                        fill="none"
                        aria-hidden="true"
                      >
                        <polyline
                          points="48 136 96 184 208 72"
                          stroke="currentColor"
                          strokeWidth="22"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                    <h2 className="checkout-card-title">¡Pedido Confirmado!</h2>
                    <p className="checkout-card-sub">
                      Ya recibimos tu orden en el horno de piedra. Guardamos el comprobante asociado a tu cuenta.
                    </p>

                    <div className="checkout-receipt-meta">
                      <div className="spec-row">
                        <span className="spec-key">Código de pedido</span>
                        <span className="spec-val">{receipt.orderId}</span>
                      </div>
                      <div className="spec-row">
                        <span className="spec-key">Cliente</span>
                        <span className="spec-val">{receipt.customerName}</span>
                      </div>
                      <div className="spec-row">
                        <span className="spec-key">Cuenta</span>
                        <span className="spec-val">{receipt.customerEmail}</span>
                      </div>
                      <div className="spec-row">
                        <span className="spec-key">Entrega</span>
                        <span className="spec-val">{receipt.address}</span>
                      </div>
                      <div className="spec-row">
                        <span className="spec-key">Total abonado</span>
                        <span className="spec-val">${receipt.totalPrice}</span>
                      </div>
                    </div>

                    <div className="checkout-receipt-actions">
                      <a href="/" className="btn btn-primary">
                        Volver a RICOBERTO
                      </a>
                    </div>
                  </div>
                ) : !authReady ? (
                  <div className="checkout-loading" aria-live="polite">
                    <p>Verificando sesión...</p>
                  </div>
                ) : !user ? (
                  <div className="checkout-auth-card" id="checkout-auth-card">
                    <h2 className="checkout-card-title">Identificate para confirmar</h2>
                    <p className="checkout-card-sub">
                      Elegí tu método preferido para continuar con el pedido.
                    </p>

                    <button
                      type="button"
                      className="google-auth-link-btn"
                      id="checkout-google-login-btn"
                      disabled={authBusy}
                      onClick={handleGoogleSignIn}
                    >
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          fill="#EA4335"
                          d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.09 14.97 0 12 0 7.31 0 3.26 2.69 1.29 6.61l3.67 2.85C5.83 6.86 8.67 5 12 5Z"
                        />
                        <path
                          fill="#4285F4"
                          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.72 2.89c2.17-2 3.7-4.95 3.7-8.71Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M4.96 14.54A7.01 7.01 0 0 1 4.59 12c0-.88.15-1.74.37-2.54L1.29 6.61A11.96 11.96 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.67-2.85Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.72-2.89c-1.07.72-2.44 1.15-4.21 1.15-3.33 0-6.17-1.86-7.04-4.81L1.29 17.39C3.26 21.31 7.31 24 12 24Z"
                        />
                      </svg>
                      <span>
                        {authBusy
                          ? 'Conectando con Google...'
                          : 'Loguearme con Google'}
                      </span>
                    </button>

                    <div className="checkout-divider" role="separator">
                      <span>o ingresá escribiendo tu mail</span>
                    </div>

                    <div className="checkout-auth-tabs" role="tablist" aria-label="Modo de acceso por mail">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={emailMode === 'login'}
                        className={`pill-option${emailMode === 'login' ? ' is-active' : ''}`}
                        onClick={() => {
                          setEmailMode('login');
                          setAuthError(null);
                        }}
                      >
                        Iniciar sesión
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={emailMode === 'register'}
                        className={`pill-option${emailMode === 'register' ? ' is-active' : ''}`}
                        onClick={() => {
                          setEmailMode('register');
                          setAuthError(null);
                        }}
                      >
                        Crear cuenta
                      </button>
                    </div>

                    <form
                      className="checkout-form"
                      id="checkout-email-form"
                      onSubmit={handleEmailSubmit}
                      noValidate
                    >
                      {emailMode === 'register' && (
                        <>
                          <label className="checkout-field">
                            <span className="checkout-field-label">Nombre completo</span>
                            <input
                              type="text"
                              id="checkout-name-input"
                              className="checkout-input"
                              placeholder="Ej: Lucio Kronbauer"
                              autoComplete="name"
                              value={registerName}
                              onChange={(e) => setRegisterName(e.target.value)}
                              maxLength={100}
                              required
                            />
                          </label>

                          <label className="checkout-field">
                            <span className="checkout-field-label">Dirección</span>
                            <input
                              type="text"
                              id="checkout-register-address-input"
                              className="checkout-input"
                              placeholder="Ej: Av. Corrientes 1234, Piso 2"
                              autoComplete="street-address"
                              value={registerAddress}
                              onChange={(e) => setRegisterAddress(e.target.value)}
                              maxLength={200}
                              required
                            />
                          </label>

                          <label className="checkout-field">
                            <span className="checkout-field-label">Teléfono</span>
                            <input
                              type="tel"
                              id="checkout-register-phone-input"
                              className="checkout-input"
                              placeholder="Ej: 11 5555-1234"
                              autoComplete="tel"
                              value={registerPhone}
                              onChange={(e) => setRegisterPhone(e.target.value)}
                              maxLength={40}
                              required
                            />
                          </label>
                        </>
                      )}

                      <label className="checkout-field">
                        <span className="checkout-field-label">Correo electrónico</span>
                        <input
                          type="email"
                          id="checkout-email-input"
                          className="checkout-input"
                          placeholder="tu@mail.com"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                        />
                      </label>

                      <label className="checkout-field">
                        <span className="checkout-field-label">Contraseña</span>
                        <input
                          type="password"
                          id="checkout-password-input"
                          className="checkout-input"
                          placeholder="Mínimo 6 caracteres"
                          autoComplete={
                            emailMode === 'login' ? 'current-password' : 'new-password'
                          }
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          minLength={6}
                          required
                        />
                      </label>

                      {authError && (
                        <div className="checkout-alert" role="alert" id="checkout-auth-error">
                          {authError}
                        </div>
                      )}

                      <button
                        type="submit"
                        className="btn btn-primary btn-full"
                        id="checkout-email-submit"
                        disabled={authBusy}
                      >
                        {authBusy
                          ? 'Ingresando...'
                          : emailMode === 'login'
                            ? 'Ingresar con mi mail'
                            : 'Crear cuenta y continuar'}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div className="checkout-authenticated" id="checkout-authenticated">
                    <div className="checkout-user-card">
                      <div className="checkout-user-identity">
                        {user.photoURL ? (
                          <img
                            src={user.photoURL}
                            alt={user.displayName || user.email || 'Usuario'}
                            className="checkout-user-avatar"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="checkout-user-initials" aria-hidden="true">
                            {getUserInitials(user)}
                          </div>
                        )}
                        <div className="checkout-user-meta">
                          <div className="checkout-user-name">
                            {user.displayName || 'Cliente RICOBERTO'}
                          </div>
                          <div className="checkout-user-email">
                            {user.email} · {isGoogleUser ? 'Google' : 'Correo electrónico'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        id="checkout-signout-btn"
                        onClick={handleSignOut}
                      >
                        Cambiar cuenta
                      </button>
                    </div>

                    {cart.length === 0 ? (
                      <div className="checkout-empty-inline">
                        <p>Tu carrito está vacío. Volvé al menú para sumar pizzas, empanadas o bebidas.</p>
                        <a href="/#order" className="btn btn-primary">
                          Elegir del Menú
                        </a>
                      </div>
                    ) : (
                      <form
                        className="checkout-form"
                        id="checkout-order-form"
                        onSubmit={handlePlaceOrder}
                        noValidate
                      >
                        <h2 className="checkout-card-title">Datos para la entrega</h2>

                        <label className="checkout-field">
                          <span className="checkout-field-label">Nombre quien recibe / retira</span>
                          <input
                            type="text"
                            id="checkout-order-name"
                            className="checkout-input"
                            placeholder="Tu nombre"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            maxLength={100}
                            required
                          />
                        </label>

                        <label className="checkout-field">
                          <span className="checkout-field-label">Teléfono de contacto</span>
                          <input
                            type="tel"
                            id="checkout-order-phone"
                            className="checkout-input"
                            placeholder="Ej: 11 5555-1234"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            maxLength={40}
                            required
                          />
                        </label>

                        <div className="checkout-field">
                          <span className="checkout-field-label">Modalidad</span>
                          <div className="option-row">
                            <button
                              type="button"
                              className={`pill-option${
                                deliveryMode === 'pickup' ? ' is-active' : ''
                              }`}
                              onClick={() => setDeliveryMode('pickup')}
                            >
                              Retiro en el local
                            </button>
                            <button
                              type="button"
                              className={`pill-option${
                                deliveryMode === 'delivery' ? ' is-active' : ''
                              }`}
                              onClick={() => setDeliveryMode('delivery')}
                            >
                              Envío a domicilio
                            </button>
                          </div>
                        </div>

                        {deliveryMode === 'delivery' && (
                          <label className="checkout-field">
                            <span className="checkout-field-label">Dirección</span>
                            <input
                              type="text"
                              id="checkout-order-address"
                              className="checkout-input"
                              placeholder="Calle, altura, piso / depto"
                              value={address}
                              onChange={(e) => setAddress(e.target.value)}
                              maxLength={200}
                              required
                            />
                          </label>
                        )}

                        <label className="checkout-field">
                          <span className="checkout-field-label">Notas (opcional)</span>
                          <input
                            type="text"
                            id="checkout-order-notes"
                            className="checkout-input"
                            placeholder="Ej: Sin aceitunas, timbre roto"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            maxLength={300}
                          />
                        </label>

                        {orderError && (
                          <div className="checkout-alert" role="alert" id="checkout-order-error">
                            {orderError}
                          </div>
                        )}

                        <button
                          type="submit"
                          className="btn btn-primary btn-full"
                          id="checkout-confirm-btn"
                          disabled={submittingOrder}
                        >
                          {submittingOrder
                            ? 'Confirmando pedido...'
                            : `Confirmar y Enviar Pedido — $${totalPrice}`}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>

              <aside className="checkout-summary section-card" aria-label="Resumen de Mi Carrito">
                <div className="checkout-summary-head">
                  <h2 className="checkout-summary-title">Mi Carrito</h2>
                  <div className="checkout-summary-head-right">
                    <span className="checkout-summary-count">
                      {totalQty} {totalQty === 1 ? 'producto' : 'productos'}
                    </span>
                    {!receipt && cart.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm checkout-clear-btn"
                        id="checkout-clear-cart-btn"
                        onClick={handleClearCart}
                      >
                        Vaciar
                      </button>
                    )}
                  </div>
                </div>

                {displayItems.length === 0 ? (
                  <div className="checkout-summary-empty">
                    <p>No hay productos cargados en el carrito.</p>
                    <a href="/#order" className="btn btn-ghost btn-sm">
                      Armar pedido
                    </a>
                  </div>
                ) : (
                  <>
                    <div className="checkout-items">
                      {displayItems.map((item, idx) => (
                        <div key={item.key} className="bag-item">
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.name}
                              className="bag-item-thumb"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="bag-drink-thumb" aria-hidden="true">
                              <span>{item.fallbackTitle.slice(0, 2).toUpperCase()}</span>
                            </div>
                          )}

                          <div className="bag-item-info">
                            <div className="bag-item-name">{item.name}</div>
                            <div className="bag-item-meta">
                              {item.formatLabel} · ${item.price}
                            </div>
                            {!receipt ? (
                              <div className="bag-qty-row">
                                <button
                                  type="button"
                                  className="qty-btn"
                                  aria-label="Disminuir cantidad"
                                  onClick={() => updateCartQty(idx, -1)}
                                >
                                  -
                                </button>
                                <span className="bag-qty">{item.qty}</span>
                                <button
                                  type="button"
                                  className="qty-btn"
                                  aria-label="Aumentar cantidad"
                                  onClick={() => updateCartQty(idx, 1)}
                                >
                                  +
                                </button>
                              </div>
                            ) : (
                              <div className="bag-item-meta">Cantidad: {item.qty}</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="checkout-total-row">
                      <span>Total</span>
                      <span className="drawer-total" id="checkout-total">
                        ${totalPrice}
                      </span>
                    </div>
                  </>
                )}
              </aside>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
