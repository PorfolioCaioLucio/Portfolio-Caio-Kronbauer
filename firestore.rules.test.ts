/**
 * Payload-First Security TDD Test Suite for firestore.rules
 * Verifies that all "Dirty Dozen" adversarial payloads return PERMISSION_DENIED
 * and valid atomic portfolio click tracking batches succeed.
 *
 * Run against Firebase Emulator Suite when testing locally with
 * @firebase/rules-unit-testing and vitest/mocha.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Counter inflation on create',
    collectionPath: 'portfolioStats/porfolio',
    operation: 'create',
    payload: {
      totalClicks: 9999,
      lastClickedAt: 'SERVER_TIMESTAMP',
      lastClickHour: 15,
      lastClickDay: 3,
      lastClickMonth: 12,
      lastClickYear: 2026,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Counter jump (+50) on update',
    collectionPath: 'portfolioStats/porfolio',
    operation: 'update',
    payload: {
      totalClicks: 51,
      lastClickedAt: 'SERVER_TIMESTAMP',
      lastClickHour: 15,
      lastClickDay: 3,
      lastClickMonth: 12,
      lastClickYear: 2026,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Counter decrement on update',
    collectionPath: 'portfolioStats/porfolio',
    operation: 'update',
    payload: {
      totalClicks: 0,
      lastClickedAt: 'SERVER_TIMESTAMP',
      lastClickHour: 15,
      lastClickDay: 3,
      lastClickMonth: 12,
      lastClickYear: 2026,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow / ghost field injection on portfolioStats',
    collectionPath: 'portfolioStats/porfolio',
    operation: 'create',
    payload: {
      totalClicks: 1,
      lastClickedAt: 'SERVER_TIMESTAMP',
      lastClickHour: 15,
      lastClickDay: 3,
      lastClickMonth: 12,
      lastClickYear: 2026,
      isAdmin: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Arbitrary document ID in portfolioStats',
    collectionPath: 'portfolioStats/evil_doc',
    operation: 'create',
    payload: {
      totalClicks: 1,
      lastClickedAt: 'SERVER_TIMESTAMP',
      lastClickHour: 15,
      lastClickDay: 3,
      lastClickMonth: 12,
      lastClickYear: 2026,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Forged client timestamp in portfolioClicks',
    collectionPath: 'portfolioClicks/click_forged_time',
    operation: 'create',
    payload: {
      clickedAt: '2020-01-01T00:00:00.000Z',
      hour: 0,
      minute: 0,
      day: 1,
      month: 1,
      year: 2026,
      formattedDate: '01/01/2026 00:00',
      source: 'portfolio-button',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphan click without atomic portfolioStats batch update',
    collectionPath: 'portfolioClicks/click_orphan',
    operation: 'create',
    payload: {
      clickedAt: 'SERVER_TIMESTAMP',
      hour: 15,
      minute: 30,
      day: 3,
      month: 12,
      year: 2026,
      formattedDate: '03/12/2026 15:30',
      source: 'portfolio-button',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Out-of-bounds hour & month values',
    collectionPath: 'portfolioClicks/click_bad_bounds',
    operation: 'create',
    payload: {
      clickedAt: 'SERVER_TIMESTAMP',
      hour: 29,
      minute: 75,
      day: 3,
      month: 15,
      year: 2026,
      formattedDate: '03/15/2026 29:75',
      source: 'portfolio-button',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Resource poisoning via oversized document ID',
    collectionPath: `portfolioClicks/${'A'.repeat(256)}`,
    operation: 'create',
    payload: {
      clickedAt: 'SERVER_TIMESTAMP',
      hour: 15,
      minute: 30,
      day: 3,
      month: 12,
      year: 2026,
      formattedDate: '03/12/2026 15:30',
      source: 'portfolio-button',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Payload poisoning via oversized formattedDate string',
    collectionPath: 'portfolioClicks/click_bad_date_str',
    operation: 'create',
    payload: {
      clickedAt: 'SERVER_TIMESTAMP',
      hour: 15,
      minute: 30,
      day: 3,
      month: 12,
      year: 2026,
      formattedDate: 'X'.repeat(500),
      source: 'portfolio-button',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Tampering with immutable click log via update',
    collectionPath: 'portfolioClicks/click_existing',
    operation: 'update',
    payload: {
      hour: 10,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Default-deny catch-all on unlisted collection',
    collectionPath: 'admins/attacker',
    operation: 'create',
    payload: {
      role: 'admin',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Identity spoofing when creating checkout order for another userId',
    collectionPath: 'orders/ord_spoofed_uid',
    operation: 'create',
    payload: {
      userId: 'other_user_uid',
      customerEmail: 'attacker@example.com',
      customerName: 'Attacker',
      phone: '1122334455',
      deliveryMode: 'pickup',
      address: 'Retiro en el local',
      notes: '',
      items: [{ key: 'menu-muzzarella-Grande', name: 'Pizza de Muzzarella', formatLabel: 'Grande', price: 20, qty: 1 }],
      itemCount: 1,
      totalPrice: 20,
      status: 'confirmed',
      createdAt: 'SERVER_TIMESTAMP',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Reading another user checkout order (PII isolation)',
    collectionPath: 'orders/ord_victim_1',
    operation: 'get',
    expectedResult: 'PERMISSION_DENIED',
  },
];
