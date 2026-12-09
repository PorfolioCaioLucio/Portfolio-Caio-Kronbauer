import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import nodemailer from 'nodemailer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_OWNER_EMAIL = 'caio.kron87@gmail.com';

interface FirebaseClientConfig {
  apiKey: string;
}

interface OrderEmailItem {
  key: string;
  name: string;
  formatLabel: string;
  price: number;
  qty: number;
}

interface OrderEmailPayload {
  orderId: string;
  customerName: string;
  phone: string;
  deliveryMode: 'pickup' | 'delivery';
  address: string;
  notes: string;
  totalPrice: number;
  items: OrderEmailItem[];
}

function loadFirebaseApiKey(): string {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as Partial<FirebaseClientConfig>;
  if (!parsed.apiKey) {
    throw new Error('Missing apiKey in firebase-applet-config.json');
  }
  return parsed.apiKey;
}

const FIREBASE_API_KEY = loadFirebaseApiKey();

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; email: string } | null> {
  const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
    FIREBASE_API_KEY
  )}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });

  if (!res.ok) {
    return null;
  }

  const data = (await res.json()) as {
    users?: Array<{ localId?: unknown; email?: unknown }>;
  };
  const firstUser = data.users?.[0];
  if (
    !firstUser ||
    typeof firstUser.localId !== 'string' ||
    typeof firstUser.email !== 'string' ||
    !firstUser.email.trim()
  ) {
    return null;
  }

  return {
    uid: firstUser.localId,
    email: firstUser.email.trim(),
  };
}

function parseOrderEmailPayload(body: unknown): OrderEmailPayload | null {
  if (typeof body !== 'object' || body === null) return null;
  const raw = body as Record<string, unknown>;

  if (
    typeof raw.orderId !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(raw.orderId)
  ) {
    return null;
  }
  if (
    typeof raw.customerName !== 'string' ||
    raw.customerName.trim().length < 1 ||
    raw.customerName.trim().length > 100
  ) {
    return null;
  }
  if (
    typeof raw.phone !== 'string' ||
    raw.phone.trim().length < 4 ||
    raw.phone.trim().length > 40
  ) {
    return null;
  }
  if (raw.deliveryMode !== 'pickup' && raw.deliveryMode !== 'delivery') {
    return null;
  }
  if (
    typeof raw.address !== 'string' ||
    raw.address.trim().length < 1 ||
    raw.address.trim().length > 200
  ) {
    return null;
  }
  const notes = typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 300) : '';
  if (
    typeof raw.totalPrice !== 'number' ||
    !Number.isFinite(raw.totalPrice) ||
    raw.totalPrice <= 0 ||
    raw.totalPrice > 100000
  ) {
    return null;
  }
  if (!Array.isArray(raw.items) || raw.items.length < 1 || raw.items.length > 30) {
    return null;
  }

  const items: OrderEmailItem[] = [];
  for (const entry of raw.items) {
    if (typeof entry !== 'object' || entry === null) return null;
    const item = entry as Record<string, unknown>;
    if (
      typeof item.key !== 'string' ||
      typeof item.name !== 'string' ||
      typeof item.formatLabel !== 'string' ||
      typeof item.price !== 'number' ||
      !Number.isFinite(item.price) ||
      item.price <= 0 ||
      typeof item.qty !== 'number' ||
      !Number.isInteger(item.qty) ||
      item.qty < 1 ||
      item.qty > 99
    ) {
      return null;
    }
    items.push({
      key: item.key.slice(0, 120),
      name: item.name.trim().slice(0, 100),
      formatLabel: item.formatLabel.trim().slice(0, 120),
      price: item.price,
      qty: item.qty,
    });
  }

  return {
    orderId: raw.orderId,
    customerName: raw.customerName.trim().slice(0, 100),
    phone: raw.phone.trim().slice(0, 40),
    deliveryMode: raw.deliveryMode,
    address: raw.address.trim().slice(0, 200),
    notes,
    totalPrice: raw.totalPrice,
    items,
  };
}

function buildOrderEmailContent(
  payload: OrderEmailPayload,
  customerEmail: string
) {
  const deliveryLabel =
    payload.deliveryMode === 'delivery'
      ? `Envío a domicilio — ${payload.address}`
      : 'Retiro en el local';

  const itemsRowsHtml = payload.items
    .map((item) => {
      const subtotal = item.price * item.qty;
      return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e7e2da;">
            <strong>${escapeHtml(item.name)}</strong><br />
            <span style="color:#665f57;font-size:13px;">${escapeHtml(
              item.formatLabel
            )}</span>
          </td>
          <td style="padding:10px 12px;border-bottom:1px solid #e7e2da;text-align:center;">${
            item.qty
          }</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e7e2da;text-align:right;">$${
            item.price
          }</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e7e2da;text-align:right;font-weight:600;">$${subtotal}</td>
        </tr>`;
    })
    .join('');

  const itemsText = payload.items
    .map(
      (item) =>
        `- ${item.name} (${item.formatLabel}) x${item.qty} — $${
          item.price * item.qty
        }`
    )
    .join('\n');

  const notesRowHtml = payload.notes
    ? `<tr><td style="padding:6px 0;color:#665f57;">Notas</td><td style="padding:6px 0;font-weight:600;">${escapeHtml(
        payload.notes
      )}</td></tr>`
    : '';

  const html = `
    <div style="font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#161513;background:#fbf9f5;border:1px solid #e5dfd5;border-radius:14px;">
      <h1 style="margin:0 0 6px;font-size:22px;letter-spacing:0.04em;">RICOBERTO</h1>
      <p style="margin:0 0 20px;color:#665f57;font-size:14px;">Confirmación de pedido</p>

      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:14px;">
        <tr>
          <td style="padding:6px 0;color:#665f57;">Código de pedido</td>
          <td style="padding:6px 0;font-family:monospace;font-weight:700;">${escapeHtml(
            payload.orderId
          )}</td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#665f57;">Cliente</td>
          <td style="padding:6px 0;font-weight:600;">${escapeHtml(
            payload.customerName
          )}</td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#665f57;">Cuenta</td>
          <td style="padding:6px 0;font-weight:600;">${escapeHtml(
            customerEmail
          )}</td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#665f57;">Teléfono</td>
          <td style="padding:6px 0;font-weight:600;">${escapeHtml(
            payload.phone
          )}</td>
        </tr>
        <tr>
          <td style="padding:6px 0;color:#665f57;">Entrega</td>
          <td style="padding:6px 0;font-weight:600;">${escapeHtml(
            deliveryLabel
          )}</td>
        </tr>
        ${notesRowHtml}
      </table>

      <h2 style="margin:0 0 10px;font-size:16px;">Mi Carrito</h2>
      <table style="width:100%;border-collapse:collapse;background:#ffffff;border:1px solid #e7e2da;border-radius:10px;overflow:hidden;font-size:14px;">
        <thead>
          <tr style="background:#f3eee6;color:#665f57;text-align:left;">
            <th style="padding:10px 12px;">Producto</th>
            <th style="padding:10px 12px;text-align:center;">Cant.</th>
            <th style="padding:10px 12px;text-align:right;">Unit.</th>
            <th style="padding:10px 12px;text-align:right;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRowsHtml}
        </tbody>
      </table>

      <div style="margin-top:18px;padding-top:14px;border-top:1px solid #e5dfd5;display:flex;justify-content:space-between;font-size:18px;font-weight:700;">
        <span>Total abonado: </span>
        <span>$${payload.totalPrice}</span>
      </div>
    </div>
  `;

  const text = [
    'RICOBERTO — Confirmación de pedido',
    `Código de pedido: ${payload.orderId}`,
    `Cliente: ${payload.customerName}`,
    `Cuenta: ${customerEmail}`,
    `Teléfono: ${payload.phone}`,
    `Entrega: ${deliveryLabel}`,
    payload.notes ? `Notas: ${payload.notes}` : null,
    '',
    'Mi Carrito:',
    itemsText,
    '',
    `Total abonado: $${payload.totalPrice}`,
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  const subject = `RICOBERTO · Pedido confirmado ${payload.orderId}`;

  return { subject, html, text };
}

async function dispatchOrderEmail(
  customerEmail: string,
  ownerEmail: string,
  content: { subject: string; html: string; text: string }
): Promise<{ sent: boolean; configured: boolean; provider?: string }> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();

  const includeCc =
    ownerEmail.toLowerCase() !== customerEmail.toLowerCase()
      ? ownerEmail
      : undefined;

  if (resendKey) {
    const fromAddr =
      process.env.SMTP_FROM?.trim() || 'RICOBERTO Pizzería <onboarding@resend.dev>';
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [customerEmail],
        ...(includeCc ? { cc: [includeCc] } : {}),
        subject: content.subject,
        html: content.html,
        text: content.text,
      }),
    });
    if (!resendRes.ok) {
      const errText = await resendRes.text();
      throw new Error(`Resend error (${resendRes.status}): ${errText}`);
    }
    return { sent: true, configured: true, provider: 'resend' };
  }

  if (smtpUser && smtpPass) {
    const smtpHost = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const smtpPort = Number(process.env.SMTP_PORT) || 465;
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM?.trim() || `RICOBERTO Pizzería <${smtpUser}>`,
      to: customerEmail,
      ...(includeCc ? { cc: includeCc } : {}),
      subject: content.subject,
      text: content.text,
      html: content.html,
    });

    return { sent: true, configured: true, provider: 'smtp' };
  }

  return { sent: false, configured: false };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.post('/api/orders/send-email', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization || '';
      const tokenMatch = /^Bearer\s+(.+)$/i.exec(authHeader);
      if (!tokenMatch) {
        res.status(401).json({ error: 'Sesión no autenticada.' });
        return;
      }

      const verifiedUser = await verifyFirebaseIdToken(tokenMatch[1]);
      if (!verifiedUser) {
        res.status(401).json({ error: 'Token de sesión inválido o expirado.' });
        return;
      }

      const payload = parseOrderEmailPayload(req.body);
      if (!payload) {
        res.status(400).json({ error: 'Datos del pedido inválidos.' });
        return;
      }

      const ownerEmail =
        process.env.OWNER_ORDER_EMAIL?.trim() || DEFAULT_OWNER_EMAIL;
      const content = buildOrderEmailContent(payload, verifiedUser.email);
      const result = await dispatchOrderEmail(
        verifiedUser.email,
        ownerEmail,
        content
      );

      res.status(200).json({
        sent: result.sent,
        configured: result.configured,
        customerEmail: verifiedUser.email,
        ownerEmail,
      });
    } catch (error) {
      console.error('Order email dispatch error:', error);
      res.status(500).json({
        sent: false,
        configured: true,
        error: 'No se pudo enviar el correo de confirmación.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RICOBERTO server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
