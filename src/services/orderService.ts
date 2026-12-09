import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { BagItem } from './cartStorage';

export type DeliveryMode = 'pickup' | 'delivery';

export const OWNER_COPY_EMAIL = 'caio.kron87@gmail.com';

export interface CreateCheckoutOrderInput {
  customerName: string;
  phone: string;
  deliveryMode: DeliveryMode;
  address: string;
  notes: string;
  items: BagItem[];
}

export interface OrderEmailDeliveryStatus {
  sent: boolean;
  configured: boolean;
  customerEmail: string;
  ownerEmail: string;
  message?: string;
}

export interface ConfirmedOrderReceipt {
  orderId: string;
  customerEmail: string;
  ownerCopyEmail: string;
  customerName: string;
  deliveryMode: DeliveryMode;
  address: string;
  totalPrice: number;
  itemCount: number;
  items: BagItem[];
  emailDelivery: OrderEmailDeliveryStatus;
}

const ORDERS_COLLECTION = 'orders';

function createValidOrderId(): string {
  const randomSuffix = Math.random()
    .toString(36)
    .slice(2, 10)
    .replace(/[^a-zA-Z0-9]/g, 'x');
  return `ord_${Date.now()}_${randomSuffix}`;
}

export async function submitCheckoutOrder(
  input: CreateCheckoutOrderInput
): Promise<ConfirmedOrderReceipt> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debés iniciar sesión antes de confirmar el pedido.');
  }

  const sanitizedItems = input.items.slice(0, 30).map((item) => ({
    key: item.key.slice(0, 120),
    name: item.name.slice(0, 100),
    formatLabel: item.formatLabel.slice(0, 120),
    price: Number(item.price),
    qty: Math.max(1, Math.min(99, Math.trunc(item.qty))),
  }));

  if (sanitizedItems.length === 0) {
    throw new Error('Tu carrito está vacío.');
  }

  const totalPrice = sanitizedItems.reduce(
    (sum, item) => sum + item.price * item.qty,
    0
  );
  const itemCount = sanitizedItems.reduce((sum, item) => sum + item.qty, 0);

  const customerName = input.customerName.trim().slice(0, 100);
  const customerEmail = (user.email ?? '').trim().slice(0, 160);
  const phone = input.phone.trim().slice(0, 40);
  const address =
    input.deliveryMode === 'delivery'
      ? input.address.trim().slice(0, 200)
      : 'Retiro en el local';
  const notes = input.notes.trim().slice(0, 300);

  const orderId = createValidOrderId();
  const orderPath = `${ORDERS_COLLECTION}/${orderId}`;

  try {
    await setDoc(doc(db, ORDERS_COLLECTION, orderId), {
      orderCode: orderId,
      userId: user.uid,
      customerEmail,
      ownerCopyEmail: OWNER_COPY_EMAIL,
      customerName,
      phone,
      deliveryMode: input.deliveryMode,
      address,
      notes,
      items: sanitizedItems,
      itemCount,
      totalPrice,
      status: 'confirmed',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }

  let emailDelivery: OrderEmailDeliveryStatus = {
    sent: false,
    configured: false,
    customerEmail,
    ownerEmail: OWNER_COPY_EMAIL,
  };

  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/orders/send-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        orderId,
        customerName,
        phone,
        deliveryMode: input.deliveryMode,
        address,
        notes,
        totalPrice,
        items: sanitizedItems,
      }),
    });

    const data = (await res.json()) as Partial<OrderEmailDeliveryStatus> & {
      error?: string;
    };

    emailDelivery = {
      sent: Boolean(data.sent),
      configured: Boolean(data.configured),
      customerEmail: data.customerEmail || customerEmail,
      ownerEmail: data.ownerEmail || OWNER_COPY_EMAIL,
      message: data.error,
    };
  } catch {
    emailDelivery = {
      sent: false,
      configured: true,
      customerEmail,
      ownerEmail: OWNER_COPY_EMAIL,
      message: 'El pedido quedó guardado en Firebase, pero falló la conexión para enviar el correo.',
    };
  }

  return {
    orderId,
    customerEmail,
    ownerCopyEmail: OWNER_COPY_EMAIL,
    customerName,
    deliveryMode: input.deliveryMode,
    address,
    totalPrice,
    itemCount,
    items: input.items,
    emailDelivery,
  };
}
