export interface BagItem {
  key: string;
  name: string;
  formatLabel: string;
  price: number;
  qty: number;
  image?: string;
  fallbackTitle: string;
}

const CART_STORAGE_KEY = 'ricoberto-cart-v1';

export function loadCart(): BagItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BagItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.key === 'string' &&
        typeof item.name === 'string' &&
        typeof item.formatLabel === 'string' &&
        typeof item.price === 'number' &&
        Number.isFinite(item.price) &&
        item.price > 0 &&
        typeof item.qty === 'number' &&
        Number.isInteger(item.qty) &&
        item.qty > 0 &&
        typeof item.fallbackTitle === 'string'
    );
  } catch {
    return [];
  }
}

export function saveCart(items: BagItem[]): void {
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function clearCart(): void {
  try {
    window.localStorage.removeItem(CART_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
