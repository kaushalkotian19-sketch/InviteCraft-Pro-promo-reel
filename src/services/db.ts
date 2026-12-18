import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getDatabase,
  Database,
  ref,
  set,
  get,
  update,
  push,
  onValue,
  remove,
} from 'firebase/database';
import { APP_CONFIG, isFirebaseConfigured } from '../config';
import {
  BlessingDiya,
  ComboParentsDetails,
  ComboWeddingEvent,
  CustomerOrder,
  ExpressCardData,
  GuestRsvp,
  InvitationData,
  PaymentRequest,
  PricingTierId,
} from '../types';
import {
  STOREFRONT_TEMPLATES,
  createInviteFromPreset,
  createInviteFromTemplate,
} from '../data/presets';
import {
  buildExpressCardInviteData,
  getExpressCardTemplate,
} from '../data/expressCards';
import {
  buildComboWebsiteInviteData,
  formatComboParentsNames,
  mapComboEventsToCeremonies,
  resolvePlatinumThemeId,
} from '../utils/comboInviteMapper';

const LOCAL_STORAGE_KEY = 'invitecraft_pro_rtdb_v1';
const BROADCAST_CHANNEL_NAME = 'invitecraft_pro_sync';

interface LocalDatabaseState {
  invites: Record<string, InvitationData>;
  invite_requests: Record<string, PaymentRequest>;
  orders: Record<string, CustomerOrder>;
}

let firebaseApp: FirebaseApp | null = null;
let firebaseDb: Database | null = null;
let broadcastChannel: BroadcastChannel | null = null;

// Live Firebase RTDB writes and UPI/Admin mutations are intentionally disabled
// in this InviteCraft Pro 9:16 Reel Promo edition.
function getRtdb(): Database | null {
  return null;
}

function getChannel(): BroadcastChannel | null {
  return null;
}

function seedDefaultLocalState(): LocalDatabaseState {
  const sampleInvite = createInviteFromPreset('wedding-vivah');
  sampleInvite.rsvps = {
    'rsvp-seed-1': {
      id: 'rsvp-seed-1',
      guestName: 'Meera & Vikram Deshmukh',
      status: 'attending',
      guestCount: 2,
      message: 'Wishing Rahul and Ananya a lifetime filled with laughter, grace, and endless warmth.',
      createdAt: Date.now() - 86400000 * 2,
    },
    'rsvp-seed-2': {
      id: 'rsvp-seed-2',
      guestName: 'Dr. Anand Kulkarni',
      status: 'attending',
      guestCount: 3,
      message: 'Delighted to join for the Muhurtham and Reception. Blessings to both families!',
      createdAt: Date.now() - 86400000,
    },
    'rsvp-seed-3': {
      id: 'rsvp-seed-3',
      guestName: 'Nisha & Rohan Kapoor',
      status: 'unable',
      guestCount: 1,
      message: 'Sending our heartfelt blessings from London. May your journey together be magical.',
      createdAt: Date.now() - 3600000 * 6,
    },
  };

  return {
    invites: {
      [sampleInvite.slug]: sampleInvite,
    },
    invite_requests: {},
    orders: {},
  };
}

function readLocalState(): LocalDatabaseState {
  if (typeof window === 'undefined') {
    return seedDefaultLocalState();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const seeded = seedDefaultLocalState();
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<LocalDatabaseState>;
    return {
      invites: parsed.invites ?? {},
      invite_requests: parsed.invite_requests ?? {},
      orders: parsed.orders ?? {},
    };
  } catch {
    return seedDefaultLocalState();
  }
}

function writeLocalState(next: LocalDatabaseState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('invitecraft:db-change'));
    getChannel()?.postMessage({ type: 'db-change', ts: Date.now() });
  } catch (err) {
    console.error('Local storage write failed (likely quota exceeded by large images):', err);
  }
}

function subscribeLocalState(callback: (state: LocalDatabaseState) => void): () => void {
  callback(readLocalState());

  const handleUpdate = () => callback(readLocalState());

  window.addEventListener('invitecraft:db-change', handleUpdate);
  window.addEventListener('storage', handleUpdate);

  const channel = getChannel();
  const onMsg = () => handleUpdate();
  channel?.addEventListener('message', onMsg);

  return () => {
    window.removeEventListener('invitecraft:db-change', handleUpdate);
    window.removeEventListener('storage', handleUpdate);
    channel?.removeEventListener('message', onMsg);
  };
}

// ---------------------------------------------------------------------------
// Public Real-Time Data Operations (Firebase RTDB + Live Local Fallback)
// ---------------------------------------------------------------------------

export async function saveInvitation(_invite: InvitationData): Promise<void> {
  // Disabled in Promo Reel edition
}

export function subscribeInvitation(
  slug: string,
  onData: (invite: InvitationData | null) => void,
  onError?: (err: Error) => void
): () => void {
  const cleanSlug = slug.trim().toLowerCase();
  const db = getRtdb();

  if (db) {
    const inviteRef = ref(db, `invites/${cleanSlug}`);
    return onValue(
      inviteRef,
      (snapshot) => {
        onData(snapshot.exists() ? (snapshot.val() as InvitationData) : null);
      },
      (err) => {
        if (onError) onError(err);
      }
    );
  }

  return subscribeLocalState((state) => {
    onData(state.invites[cleanSlug] ?? null);
  });
}

export function subscribeAllInvitations(
  onData: (invites: InvitationData[]) => void
): () => void {
  const db = getRtdb();

  if (db) {
    const invitesRef = ref(db, 'invites');
    return onValue(invitesRef, (snapshot) => {
      if (!snapshot.exists()) {
        onData([]);
        return;
      }
      const val = snapshot.val() as Record<string, InvitationData>;
      const list = Object.values(val).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
      onData(list);
    });
  }

  return subscribeLocalState((state) => {
    const list = Object.values(state.invites).sort(
      (a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
    );
    onData(list);
  });
}

export async function submitGuestRsvp(
  _slug: string,
  rsvp: Omit<GuestRsvp, 'id' | 'createdAt'>
): Promise<GuestRsvp> {
  return { ...rsvp, id: `rsvp-demo-${Date.now()}`, createdAt: Date.now() };
}

export async function submitBlessingDiya(
  _slug: string,
  blessing: Omit<BlessingDiya, 'id' | 'createdAt'>
): Promise<BlessingDiya> {
  return { ...blessing, id: `diya-demo-${Date.now()}`, createdAt: Date.now() };
}

export async function submitUtrPaymentRequest(
  request: Omit<PaymentRequest, 'status' | 'createdAt'>
): Promise<PaymentRequest> {
  return {
    ...request,
    utr: request.utr.trim(),
    slug: request.slug.trim().toLowerCase(),
    status: 'pending',
    createdAt: Date.now(),
  };
}

export function subscribePaymentRequest(
  _utr: string,
  onData: (req: PaymentRequest | null) => void
): () => void {
  onData(null);
  return () => {};
}

export function subscribeAllPaymentRequests(
  onData: (requests: PaymentRequest[]) => void
): () => void {
  onData([]);
  return () => {};
}

export async function approvePaymentRequest(_request: PaymentRequest): Promise<void> {
  // Disabled in Promo Reel edition
}

export async function rejectPaymentRequest(_utr: string): Promise<void> {
  // Disabled in Promo Reel edition
}

export async function setInviteUnlockStatus(
  _slug: string,
  _isUnlocked: boolean,
  _tier?: PricingTierId
): Promise<void> {
  // Disabled in Promo Reel edition
}

export async function deleteInvitation(_slug: string): Promise<void> {
  // Disabled in Promo Reel edition
}

export async function deletePaymentRequest(_utr: string): Promise<void> {
  // Disabled in Promo Reel edition
}

export async function fetchInvitationBySlug(slug: string): Promise<InvitationData | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;
  const db = getRtdb();
  if (db) {
    const snap = await get(ref(db, `invites/${cleanSlug}`));
    return snap.exists() ? (snap.val() as InvitationData) : null;
  }
  const state = readLocalState();
  return state.invites[cleanSlug] ?? null;
}

export async function fetchPaymentRequestByUtr(utr: string): Promise<PaymentRequest | null> {
  const cleanUtr = utr.trim();
  if (!cleanUtr) return null;
  const db = getRtdb();
  if (db) {
    const snap = await get(ref(db, `invite_requests/${cleanUtr}`));
    return snap.exists() ? (snap.val() as PaymentRequest) : null;
  }
  const state = readLocalState();
  return state.invite_requests[cleanUtr] ?? null;
}

export async function findLatestPaymentRequestBySlug(
  slug: string
): Promise<PaymentRequest | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;
  const db = getRtdb();
  if (db) {
    const snap = await get(ref(db, 'invite_requests'));
    if (!snap.exists()) return null;
    const all = Object.values(snap.val() as Record<string, PaymentRequest>);
    const matches = all
      .filter((r) => r.slug?.toLowerCase() === cleanSlug)
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    return matches[0] ?? null;
  }
  const state = readLocalState();
  const matches = Object.values(state.invite_requests)
    .filter((r) => r.slug?.toLowerCase() === cleanSlug)
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  return matches[0] ?? null;
}

// ---------------------------------------------------------------------------
// Unified Customer Orders (/orders/{orderId}) — Video, Website & Combo
// ---------------------------------------------------------------------------

export async function createCustomerOrder(order: CustomerOrder): Promise<CustomerOrder> {
  const cleanId = order.orderId.trim().toUpperCase();
  return {
    ...order,
    orderId: cleanId,
    status: 'pending',
    createdAt: order.createdAt || Date.now(),
  };
}

function normalizeCustomerOrder(
  raw: unknown,
  fallbackId?: string
): CustomerOrder | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<CustomerOrder>;
  const resolvedId =
    typeof obj.orderId === 'string' && obj.orderId.trim().length > 0
      ? obj.orderId.trim().toUpperCase()
      : fallbackId && fallbackId.trim().length > 0
        ? fallbackId.trim().toUpperCase()
        : '';

  if (!resolvedId) return null;

  const orderType =
    obj.orderType === 'video' ||
    obj.orderType === 'website' ||
    obj.orderType === 'combo' ||
    obj.orderType === 'express99'
      ? obj.orderType
      : obj.tier === 'express99'
        ? 'express99'
        : 'video';
  const status =
    obj.status === 'approved' || obj.status === 'rejected' || obj.status === 'pending'
      ? obj.status
      : 'pending';

  const normalizedEvents: ComboWeddingEvent[] | undefined = Array.isArray(obj.events)
    ? (obj.events as unknown[])
        .filter((ev): ev is Partial<ComboWeddingEvent> => Boolean(ev && typeof ev === 'object'))
        .map((ev, idx) => ({
          id: typeof ev.id === 'string' && ev.id.trim() ? ev.id : `combo-ev-${idx + 1}`,
          title: typeof ev.title === 'string' ? ev.title : `Event ${idx + 1}`,
          dateTime: typeof ev.dateTime === 'string' ? ev.dateTime : '',
          venue: typeof ev.venue === 'string' ? ev.venue : '',
          googleMapsUrl: typeof ev.googleMapsUrl === 'string' ? ev.googleMapsUrl : '',
          ...(ev.isMainWedding ? { isMainWedding: true } : {}),
        }))
    : undefined;

  const normalizedParents: ComboParentsDetails | undefined =
    obj.parents && typeof obj.parents === 'object'
      ? {
          ...(typeof obj.parents.brideParents === 'string' && obj.parents.brideParents.trim()
            ? { brideParents: obj.parents.brideParents.trim() }
            : {}),
          ...(typeof obj.parents.groomParents === 'string' && obj.parents.groomParents.trim()
            ? { groomParents: obj.parents.groomParents.trim() }
            : {}),
        }
      : undefined;

  const normalizedExpressCard: ExpressCardData | undefined =
    obj.expressCard && typeof obj.expressCard === 'object'
      ? {
          templateId: getExpressCardTemplate(obj.expressCard.templateId).id,
          brideName: typeof obj.expressCard.brideName === 'string' ? obj.expressCard.brideName : '',
          groomName: typeof obj.expressCard.groomName === 'string' ? obj.expressCard.groomName : '',
          parentsBlessing:
            typeof obj.expressCard.parentsBlessing === 'string'
              ? obj.expressCard.parentsBlessing
              : '',
          weddingDate:
            typeof obj.expressCard.weddingDate === 'string' ? obj.expressCard.weddingDate : '',
          weddingTime:
            typeof obj.expressCard.weddingTime === 'string' ? obj.expressCard.weddingTime : '',
          venueAddress:
            typeof obj.expressCard.venueAddress === 'string' ? obj.expressCard.venueAddress : '',
          languageCode:
            obj.expressCard.languageCode === 'kn' ||
            obj.expressCard.languageCode === 'hi' ||
            obj.expressCard.languageCode === 'ml' ||
            obj.expressCard.languageCode === 'ta' ||
            obj.expressCard.languageCode === 'te'
              ? obj.expressCard.languageCode
              : 'en',
        }
      : undefined;

  return {
    orderId: resolvedId,
    orderType,
    ...(obj.tier ? { tier: obj.tier } : orderType === 'express99' ? { tier: 'express99' } : {}),
    status,
    templateId: typeof obj.templateId === 'string' ? obj.templateId : 'video-temple-muhurat-ganesha',
    templateTitle: typeof obj.templateTitle === 'string' ? obj.templateTitle : 'InviteCraft Pro Order',
    tierLabel: typeof obj.tierLabel === 'string' ? obj.tierLabel : 'Hindu Wedding Invitation',
    amount: typeof obj.amount === 'number' && Number.isFinite(obj.amount) ? obj.amount : Number(obj.amount) || 0,
    customerMobile: typeof obj.customerMobile === 'string' ? obj.customerMobile : '',
    utr: typeof obj.utr === 'string' ? obj.utr : '',
    coupleNames: typeof obj.coupleNames === 'string' ? obj.coupleNames : 'Wedding Invitation',
    brideName: typeof obj.brideName === 'string' ? obj.brideName : '',
    groomName: typeof obj.groomName === 'string' ? obj.groomName : '',
    ceremonyType: typeof obj.ceremonyType === 'string' ? obj.ceremonyType : 'Wedding Invitation',
    weddingDate: typeof obj.weddingDate === 'string' ? obj.weddingDate : '',
    weddingTime: typeof obj.weddingTime === 'string' ? obj.weddingTime : '',
    venue: typeof obj.venue === 'string' ? obj.venue : '',
    city: typeof obj.city === 'string' ? obj.city : '',
    familyBlessing: typeof obj.familyBlessing === 'string' ? obj.familyBlessing : '',
    musicTrackId: obj.musicTrackId || 'track-2',
    musicTrackName: typeof obj.musicTrackName === 'string' ? obj.musicTrackName : 'Temple Nadaswaram & Bells',
    customSongRequest: typeof obj.customSongRequest === 'string' ? obj.customSongRequest : undefined,
    languageLabel: typeof obj.languageLabel === 'string' ? obj.languageLabel : 'English',
    websiteSlug: typeof obj.websiteSlug === 'string' ? obj.websiteSlug : undefined,
    websiteThemeId: typeof obj.websiteThemeId === 'string' ? obj.websiteThemeId : undefined,
    websiteThemeName: typeof obj.websiteThemeName === 'string' ? obj.websiteThemeName : undefined,
    ...(normalizedEvents && normalizedEvents.length > 0 ? { events: normalizedEvents } : {}),
    ...(normalizedParents && (normalizedParents.brideParents || normalizedParents.groomParents)
      ? { parents: normalizedParents }
      : {}),
    ...(normalizedExpressCard ? { expressCard: normalizedExpressCard } : {}),
    ...(typeof obj.bonusExpressCardId === 'string' && obj.bonusExpressCardId.trim()
      ? { bonusExpressCardId: getExpressCardTemplate(obj.bonusExpressCardId).id }
      : {}),
    ...(typeof obj.bonusExpressCardTitle === 'string' && obj.bonusExpressCardTitle.trim()
      ? { bonusExpressCardTitle: obj.bonusExpressCardTitle.trim() }
      : {}),
    downloadUrl: typeof obj.downloadUrl === 'string' ? obj.downloadUrl : undefined,
    createdAt: typeof obj.createdAt === 'number' ? obj.createdAt : Date.now(),
    approvedAt: typeof obj.approvedAt === 'number' ? obj.approvedAt : undefined,
  };
}

export async function fetchOrderById(orderId: string): Promise<CustomerOrder | null> {
  const cleanId = (orderId || '').trim().toUpperCase();
  if (!cleanId) return null;

  const db = getRtdb();
  if (db) {
    try {
      const snap = await get(ref(db, `orders/${cleanId}`));
      if (snap.exists()) {
        const normalized = normalizeCustomerOrder(snap.val(), cleanId);
        if (normalized) return normalized;
      }
    } catch {
      // Fall through to localStorage
    }
  }

  const localState = readLocalState();
  return normalizeCustomerOrder(localState.orders[cleanId], cleanId);
}

export async function findOrdersByQuery(rawQuery: string): Promise<CustomerOrder[]> {
  const q = (rawQuery || '').trim();
  if (!q) return [];

  const qUpper = q.toUpperCase();
  const digits = q.replace(/\D/g, '');
  const mergedMap = new Map<string, CustomerOrder>();

  // Load local-only fallback orders first
  const localOrdersMap = readLocalState().orders || {};
  for (const [key, lo] of Object.entries(localOrdersMap)) {
    const norm = normalizeCustomerOrder(lo, key);
    if (norm) mergedMap.set(norm.orderId, norm);
  }

  const db = getRtdb();
  if (db) {
    try {
      const snap = await get(ref(db, 'orders'));
      if (snap.exists()) {
        const val = snap.val() as Record<string, unknown>;
        for (const [key, ro] of Object.entries(val)) {
          const norm = normalizeCustomerOrder(ro, key);
          if (norm) mergedMap.set(norm.orderId, norm);
        }
      }
    } catch {
      // Fall through to local cache
    }
  }

  const merged = Array.from(mergedMap.values());
  return merged
    .filter((o) => {
      if (o.orderId.toUpperCase() === qUpper) return true;
      if (digits.length === 10 && o.customerMobile.replace(/\D/g, '') === digits) return true;
      if (digits.length === 12 && o.utr.replace(/\D/g, '') === digits) return true;
      if (o.websiteSlug && o.websiteSlug.toLowerCase() === q.toLowerCase()) return true;
      return false;
    })
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export function subscribeOrderById(
  orderId: string,
  onData: (order: CustomerOrder | null) => void
): () => void {
  const cleanId = (orderId || '').trim().toUpperCase();
  if (!cleanId) {
    onData(null);
    return () => {};
  }
  const db = getRtdb();

  if (db) {
    return onValue(
      ref(db, `orders/${cleanId}`),
      (snapshot) => {
        if (snapshot.exists()) {
          onData(normalizeCustomerOrder(snapshot.val(), cleanId));
        } else {
          onData(normalizeCustomerOrder(readLocalState().orders[cleanId], cleanId));
        }
      },
      () => {
        onData(normalizeCustomerOrder(readLocalState().orders[cleanId], cleanId));
      }
    );
  }

  return subscribeLocalState((state) => {
    onData(normalizeCustomerOrder(state.orders[cleanId], cleanId));
  });
}

export function subscribeAllOrders(onData: (orders: CustomerOrder[]) => void): () => void {
  const db = getRtdb();

  if (db) {
    return onValue(
      ref(db, 'orders'),
      (snapshot) => {
        const merged = new Map<string, CustomerOrder>();
        for (const [key, lo] of Object.entries(readLocalState().orders || {})) {
          const norm = normalizeCustomerOrder(lo, key);
          if (norm) merged.set(norm.orderId, norm);
        }
        if (snapshot.exists()) {
          const val = snapshot.val() as Record<string, unknown>;
          for (const [key, ro] of Object.entries(val)) {
            const norm = normalizeCustomerOrder(ro, key);
            if (norm) merged.set(norm.orderId, norm);
          }
        }
        const list = Array.from(merged.values()).sort(
          (a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)
        );
        onData(list);
      },
      () => {
        const list = Object.entries(readLocalState().orders || {})
          .map(([key, lo]) => normalizeCustomerOrder(lo, key))
          .filter((o): o is CustomerOrder => Boolean(o))
          .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
        onData(list);
      }
    );
  }

  return subscribeLocalState((state) => {
    const list = Object.entries(state.orders || {})
      .map(([key, lo]) => normalizeCustomerOrder(lo, key))
      .filter((o): o is CustomerOrder => Boolean(o))
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    onData(list);
  });
}

function buildUnlockedInviteForOrder(
  order: CustomerOrder,
  existingInvite: InvitationData | null,
  approvedAt: number
): InvitationData {
  const orderSlug = order.orderId.trim().toLowerCase();

  // For ₹99 Express Wedding Cards, guarantee watermark-free expressCard record is published
  if (order.orderType === 'express99') {
    const expressCardData: ExpressCardData = order.expressCard ??
      existingInvite?.expressCard ?? {
        templateId: getExpressCardTemplate(order.templateId).id,
        brideName: order.brideName || order.coupleNames.split('&')[0]?.trim() || 'Bride',
        groomName: order.groomName || order.coupleNames.split('&')[1]?.trim() || 'Groom',
        parentsBlessing: order.familyBlessing || '',
        weddingDate: order.weddingDate || '',
        weddingTime: order.weddingTime || '',
        venueAddress: order.venue || '',
        languageCode: 'en',
      };

    const built = buildExpressCardInviteData({
      slug: orderSlug,
      expressCard: expressCardData,
      isUnlocked: true,
    });
    return {
      ...built,
      updatedAt: approvedAt,
    };
  }

  if (existingInvite) {
    const syncedCeremonies =
      order.events && order.events.length > 0
        ? mapComboEventsToCeremonies(order.events)
        : existingInvite.ceremonies;
    const syncedParents = order.parents
      ? formatComboParentsNames(order.parents)
      : existingInvite.parentsNames;

    return {
      ...existingInvite,
      slug: orderSlug,
      ceremonies: syncedCeremonies.length > 0 ? syncedCeremonies : existingInvite.ceremonies,
      parentsNames: syncedParents,
      includeAttendanceRsvp:
        order.orderType === 'combo' ? true : existingInvite.includeAttendanceRsvp,
      isUnlocked: true,
      updatedAt: approvedAt,
    };
  }

  // For Combo orders with custom multi-event schedule & parents, build full Platinum 3D website directly
  if (order.orderType === 'combo' && order.events && order.events.length > 0) {
    const built = buildComboWebsiteInviteData({
      slug: orderSlug,
      websiteThemeId: order.websiteThemeId,
      websiteThemeName: order.websiteThemeName,
      brideName: order.brideName || order.coupleNames.split('&')[0]?.trim() || 'Vaidehi',
      groomName: order.groomName || order.coupleNames.split('&')[1]?.trim() || 'Raghav',
      parents: order.parents,
      events: order.events,
      familyBlessing: order.familyBlessing,
      isUnlocked: true,
    });
    return {
      ...built,
      updatedAt: approvedAt,
    };
  }

  // Match template by websiteThemeId, websiteThemeName, or templateId
  const platinumFallbackId =
    order.orderType === 'combo'
      ? resolvePlatinumThemeId(order.websiteThemeId, order.websiteThemeName, order.templateId)
      : undefined;

  const matchedTemplate =
    STOREFRONT_TEMPLATES.find(
      (t) =>
        (platinumFallbackId && t.id === platinumFallbackId) ||
        t.id === order.websiteThemeId ||
        t.id === order.templateId ||
        t.title.toLowerCase() === (order.websiteThemeName || '').toLowerCase() ||
        t.title.toLowerCase() === order.templateTitle.toLowerCase()
    ) ?? STOREFRONT_TEMPLATES[0];

  const baseInvite = createInviteFromTemplate(matchedTemplate.id);
  const firstCeremony = baseInvite.ceremonies[0];

  return {
    ...baseInvite,
    slug: orderSlug,
    coupleNames: order.coupleNames || baseInvite.coupleNames,
    parentsNames: order.parents
      ? formatComboParentsNames(order.parents)
      : baseInvite.parentsNames,
    eventLabel: order.ceremonyType || baseInvite.eventLabel,
    tagline: order.familyBlessing || baseInvite.tagline,
    mainCity: order.city || baseInvite.mainCity,
    ceremonies: firstCeremony
      ? [
          {
            ...firstCeremony,
            title: order.ceremonyType || firstCeremony.title,
            venueName: order.venue || firstCeremony.venueName,
            venueAddress: order.city || firstCeremony.venueAddress,
            time: order.weddingTime || firstCeremony.time,
          },
          ...baseInvite.ceremonies.slice(1),
        ]
      : baseInvite.ceremonies,
    includeAttendanceRsvp:
      order.orderType === 'combo' ? true : baseInvite.includeAttendanceRsvp,
    isUnlocked: true,
    updatedAt: approvedAt,
  };
}

export async function approveCustomerOrder(
  _order: CustomerOrder,
  _downloadUrl?: string
): Promise<void> {
  // Disabled in Promo Reel edition
}

export async function deleteCustomerOrder(_orderId: string): Promise<void> {
  // Disabled in Promo Reel edition
}


