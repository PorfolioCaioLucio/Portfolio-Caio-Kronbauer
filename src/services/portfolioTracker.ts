import {
  Timestamp,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface PortfolioStatsData {
  totalClicks: number;
  lastClickHour: number;
  lastClickDay: number;
  lastClickMonth: number;
  lastClickYear: number;
  lastClickedAt: Date | null;
}

export interface PortfolioClickRecord {
  id: string;
  hour: number;
  minute: number;
  day: number;
  month: number;
  year: number;
  formattedDate: string;
  source: 'portfolio-button';
  clickedAt: Date | null;
}

const STATS_COLLECTION = 'portfolioStats';
const STATS_DOC_ID = 'porfolio';
const CLICKS_COLLECTION = 'portfolioClicks';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildClickTimeParts(date = new Date()) {
  const hour = Math.min(23, Math.max(0, date.getHours()));
  const minute = Math.min(59, Math.max(0, date.getMinutes()));
  const day = Math.min(31, Math.max(1, date.getDate()));
  const month = Math.min(12, Math.max(1, date.getMonth() + 1));
  const year = Math.min(2100, Math.max(2026, date.getFullYear()));
  const formattedDate = `${pad2(day)}/${pad2(month)}/${year} ${pad2(hour)}:${pad2(minute)}`;

  return {
    hour,
    minute,
    day,
    month,
    year,
    formattedDate,
  };
}

function createValidClickId(): string {
  const randomSuffix = Math.random().toString(36).slice(2, 10).replace(/[^a-zA-Z0-9]/g, 'x');
  return `click_${Date.now()}_${randomSuffix}`;
}

export async function recordPortfolioClick(): Promise<void> {
  const clickId = createValidClickId();
  const timeParts = buildClickTimeParts();
  const statsRef = doc(db, STATS_COLLECTION, STATS_DOC_ID);
  const clickRef = doc(db, CLICKS_COLLECTION, clickId);
  const path = `${STATS_COLLECTION}/${STATS_DOC_ID}`;

  try {
    await runTransaction(db, async (tx) => {
      const statsSnap = await tx.get(statsRef);

      if (!statsSnap.exists()) {
        tx.set(statsRef, {
          totalClicks: 1,
          lastClickedAt: serverTimestamp(),
          lastClickHour: timeParts.hour,
          lastClickDay: timeParts.day,
          lastClickMonth: timeParts.month,
          lastClickYear: timeParts.year,
        });
      } else {
        const existingData = statsSnap.data();
        const prevTotal =
          typeof existingData?.totalClicks === 'number' &&
          Number.isInteger(existingData.totalClicks) &&
          existingData.totalClicks >= 0
            ? existingData.totalClicks
            : 0;

        tx.update(statsRef, {
          totalClicks: prevTotal + 1,
          lastClickedAt: serverTimestamp(),
          lastClickHour: timeParts.hour,
          lastClickDay: timeParts.day,
          lastClickMonth: timeParts.month,
          lastClickYear: timeParts.year,
        });
      }

      tx.set(clickRef, {
        clickedAt: serverTimestamp(),
        hour: timeParts.hour,
        minute: timeParts.minute,
        day: timeParts.day,
        month: timeParts.month,
        year: timeParts.year,
        formattedDate: timeParts.formattedDate,
        source: 'portfolio-button',
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribePortfolioStats(
  onUpdate: (stats: PortfolioStatsData) => void
): () => void {
  const path = `${STATS_COLLECTION}/${STATS_DOC_ID}`;
  const statsRef = doc(db, STATS_COLLECTION, STATS_DOC_ID);

  return onSnapshot(
    statsRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onUpdate({
          totalClicks: 0,
          lastClickHour: 0,
          lastClickDay: 0,
          lastClickMonth: 0,
          lastClickYear: 0,
          lastClickedAt: null,
        });
        return;
      }

      const data = snapshot.data();
      const rawTs = data.lastClickedAt;
      onUpdate({
        totalClicks: typeof data.totalClicks === 'number' ? data.totalClicks : 0,
        lastClickHour: typeof data.lastClickHour === 'number' ? data.lastClickHour : 0,
        lastClickDay: typeof data.lastClickDay === 'number' ? data.lastClickDay : 0,
        lastClickMonth: typeof data.lastClickMonth === 'number' ? data.lastClickMonth : 0,
        lastClickYear: typeof data.lastClickYear === 'number' ? data.lastClickYear : 0,
        lastClickedAt: rawTs instanceof Timestamp ? rawTs.toDate() : null,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeRecentPortfolioClicks(
  onUpdate: (clicks: PortfolioClickRecord[]) => void,
  maxItems = 25
): () => void {
  const path = CLICKS_COLLECTION;
  const minTimestamp = Timestamp.fromDate(new Date(Date.UTC(2026, 0, 1, 0, 0, 0)));
  const clicksQuery = query(
    collection(db, CLICKS_COLLECTION),
    where('clickedAt', '>=', minTimestamp),
    orderBy('clickedAt', 'desc'),
    limit(maxItems)
  );

  return onSnapshot(
    clicksQuery,
    (snapshot) => {
      const items: PortfolioClickRecord[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const rawTs = data.clickedAt;
        return {
          id: docSnap.id,
          hour: typeof data.hour === 'number' ? data.hour : 0,
          minute: typeof data.minute === 'number' ? data.minute : 0,
          day: typeof data.day === 'number' ? data.day : 0,
          month: typeof data.month === 'number' ? data.month : 0,
          year: typeof data.year === 'number' ? data.year : 2026,
          formattedDate:
            typeof data.formattedDate === 'string' ? data.formattedDate : '',
          source: 'portfolio-button',
          clickedAt: rawTs instanceof Timestamp ? rawTs.toDate() : null,
        };
      });
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

const FRONTEND_CLEAR_STORAGE_KEY = 'corrientes-fe-clicks-clear';

export interface FrontendClearState {
  clearedAtMs: number;
  baseTotalOffset: number;
}

export function getFrontendClearState(): FrontendClearState {
  try {
    const raw = window.localStorage.getItem(FRONTEND_CLEAR_STORAGE_KEY);
    if (!raw) return { clearedAtMs: 0, baseTotalOffset: 0 };
    const parsed = JSON.parse(raw) as Partial<FrontendClearState>;
    return {
      clearedAtMs:
        typeof parsed.clearedAtMs === 'number' && parsed.clearedAtMs > 0
          ? parsed.clearedAtMs
          : 0,
      baseTotalOffset:
        typeof parsed.baseTotalOffset === 'number' && parsed.baseTotalOffset >= 0
          ? parsed.baseTotalOffset
          : 0,
    };
  } catch {
    return { clearedAtMs: 0, baseTotalOffset: 0 };
  }
}

export function clearFrontendClicksView(
  currentRawTotal: number
): FrontendClearState {
  const nextState: FrontendClearState = {
    clearedAtMs: Date.now(),
    baseTotalOffset: Math.max(0, currentRawTotal),
  };
  try {
    window.localStorage.setItem(
      FRONTEND_CLEAR_STORAGE_KEY,
      JSON.stringify(nextState)
    );
  } catch {
    // ignore storage errors
  }
  return nextState;
}

export function getVisibleClickCount(
  rawTotal: number,
  clearState: FrontendClearState
): number {
  return Math.max(0, rawTotal - clearState.baseTotalOffset);
}

export function filterVisibleClickRecords(
  clicks: PortfolioClickRecord[],
  clearState: FrontendClearState
): PortfolioClickRecord[] {
  if (!clearState.clearedAtMs) return clicks;
  return clicks.filter((click) => {
    if (!click.clickedAt) return false;
    return click.clickedAt.getTime() > clearState.clearedAtMs;
  });
}

