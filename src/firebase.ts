import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { getAuth } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  CreateEventDraft,
  EventStatus,
  RegisterTeamDraft,
  SportEvent,
  TeamContact,
  TeamRegistration,
  TeamStatus,
  UserRegistrationIndex,
} from './types';
import { sanitizeCoverFraming, sanitizeEventPayload, sanitizeTeamPayload } from './utils/sports';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

function toMillis(val: unknown): number | undefined {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return undefined;
}

function mapEventDoc(id: string, data: DocumentData): SportEvent {
  return {
    id,
    title: String(data.title ?? ''),
    sport: data.sport ?? 'otros',
    customSport: String(data.customSport ?? ''),
    description: String(data.description ?? ''),
    location: String(data.location ?? ''),
    date: String(data.date ?? ''),
    time: String(data.time ?? ''),
    categories: Array.isArray(data.categories) ? data.categories.map(String) : [],
    entryFee: String(data.entryFee ?? 'A confirmar'),
    feeMode: data.feeMode === 'persona' ? 'persona' : 'equipo',
    categoryFees: Array.isArray(data.categoryFees)
      ? data.categoryFees
          .filter((item) => item && typeof item === 'object')
          .map((item) => ({
            name: String((item as Record<string, unknown>).name ?? ''),
            price: String((item as Record<string, unknown>).price ?? ''),
            billing:
              (item as Record<string, unknown>).billing === 'persona'
                ? ('persona' as const)
                : ('equipo' as const),
          }))
          .filter((item) => item.name.length > 0)
      : undefined,
    maxTeams: Number(data.maxTeams ?? 16),
    registeredCount: Number(data.registeredCount ?? 0),
    status: data.status ?? 'open',
    organizerName: String(data.organizerName ?? ''),
    ownerId: String(data.ownerId ?? ''),
    coverImage: typeof data.coverImage === 'string' ? data.coverImage : '',
    coverFraming:
      data.coverFraming && typeof data.coverFraming === 'object'
        ? sanitizeCoverFraming(data.coverFraming)
        : undefined,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapTeamDoc(id: string, data: DocumentData): TeamRegistration {
  return {
    id,
    eventId: String(data.eventId ?? ''),
    teamName: String(data.teamName ?? ''),
    category: String(data.category ?? ''),
    captainName: String(data.captainName ?? ''),
    city: String(data.city ?? ''),
    players: Array.isArray(data.players) ? data.players.map(String) : [],
    playerCount: Number(data.playerCount ?? 1),
    status: data.status ?? 'confirmed',
    registeredByUid: String(data.registeredByUid ?? ''),
    createdAtMs: toMillis(data.createdAt),
  };
}

function mapContactDoc(data: DocumentData): TeamContact {
  return {
    eventId: String(data.eventId ?? ''),
    teamId: String(data.teamId ?? ''),
    eventOwnerId: String(data.eventOwnerId ?? ''),
    registeredByUid: String(data.registeredByUid ?? ''),
    phone: String(data.phone ?? ''),
    email: String(data.email ?? ''),
    notes: String(data.notes ?? ''),
  };
}

function mapUserRegDoc(id: string, data: DocumentData): UserRegistrationIndex {
  return {
    id,
    userId: String(data.userId ?? ''),
    eventId: String(data.eventId ?? ''),
    eventTitle: String(data.eventTitle ?? ''),
    sport: data.sport ?? 'otros',
    customSport: String(data.customSport ?? ''),
    eventDate: String(data.eventDate ?? ''),
    teamName: String(data.teamName ?? ''),
    category: String(data.category ?? ''),
    status: data.status ?? 'confirmed',
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function fetchEvents(): Promise<SportEvent[]> {
  const path = 'events';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['open', 'closed', 'cancelled']),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapEventDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchEventById(eventId: string): Promise<SportEvent | null> {
  const path = `events/${eventId}`;
  try {
    const snap = await getDoc(doc(db, 'events', eventId));
    if (!snap.exists()) return null;
    return mapEventDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createEvent(draft: CreateEventDraft, user: User): Promise<SportEvent> {
  const cleaned = sanitizeEventPayload(draft);
  const eventRef = doc(collection(db, 'events'));
  const path = `events/${eventRef.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(eventRef, {
      ...cleaned,
      registeredCount: 0,
      status: 'open' as EventStatus,
      ownerId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      id: eventRef.id,
      ...cleaned,
      registeredCount: 0,
      status: 'open',
      ownerId: user.uid,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEventStatus(eventId: string, status: EventStatus): Promise<void> {
  const path = `events/${eventId}`;
  try {
    await updateDoc(doc(db, 'events', eventId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateEventByOwner(
  eventId: string,
  draft: CreateEventDraft
): Promise<ReturnType<typeof sanitizeEventPayload>> {
  const cleaned = sanitizeEventPayload(draft);
  const path = `events/${eventId}`;
  try {
    await updateDoc(doc(db, 'events', eventId), {
      ...cleaned,
      updatedAt: serverTimestamp(),
    });
    return cleaned;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEventByOwner(eventId: string): Promise<void> {
  const path = `events/${eventId}`;
  try {
    await deleteDoc(doc(db, 'events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchEventTeams(eventId: string): Promise<TeamRegistration[]> {
  const path = `events/${eventId}/teams`;
  try {
    const q = query(
      collection(db, 'events', eventId, 'teams'),
      where('eventId', '==', eventId),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapTeamDoc(d.id, d.data()))
      .sort((a, b) => (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAuthorizedTeamContacts(
  eventId: string,
  userUid: string,
  isOwner: boolean
): Promise<Record<string, TeamContact>> {
  const path = `events/${eventId}/teamContacts`;
  try {
    const filterField = isOwner ? 'eventOwnerId' : 'registeredByUid';
    const q = query(
      collection(db, 'events', eventId, 'teamContacts'),
      where(filterField, '==', userUid),
      limit(200)
    );
    const snap = await getDocs(q);
    const map: Record<string, TeamContact> = {};
    snap.docs.forEach((d) => {
      map[d.id] = mapContactDoc(d.data());
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function registerTeamAtomic(
  event: SportEvent,
  draft: RegisterTeamDraft,
  user: User | null
): Promise<{ team: TeamRegistration; contact: TeamContact; newRegisteredCount: number }> {
  const cleaned = sanitizeTeamPayload(draft);
  const registrantUid = user ? user.uid : 'guest';
  const teamRef = doc(collection(db, 'events', event.id, 'teams'));
  const contactRef = doc(db, 'events', event.id, 'teamContacts', teamRef.id);
  const eventRef = doc(db, 'events', event.id);
  const status: TeamStatus = event.registeredCount >= event.maxTeams ? 'waitlist' : 'confirmed';
  const path = `events/${event.id}/teams/${teamRef.id}`;

  try {
    const batch = writeBatch(db);

    batch.set(teamRef, {
      eventId: event.id,
      teamName: cleaned.teamName,
      category: cleaned.category,
      captainName: cleaned.captainName,
      city: cleaned.city,
      players: cleaned.players,
      playerCount: cleaned.playerCount,
      status,
      registeredByUid: registrantUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(contactRef, {
      eventId: event.id,
      teamId: teamRef.id,
      eventOwnerId: event.ownerId,
      registeredByUid: registrantUid,
      phone: cleaned.phone,
      email: cleaned.email,
      notes: cleaned.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (user) {
      const userIndexRef = doc(db, 'registrationsByUser', user.uid, 'items', teamRef.id);
      batch.set(userIndexRef, {
        userId: user.uid,
        eventId: event.id,
        eventTitle: event.title.slice(0, 100),
        sport: event.sport,
        customSport: event.customSport.slice(0, 40),
        eventDate: event.date,
        teamName: cleaned.teamName,
        category: cleaned.category,
        status,
        createdAt: serverTimestamp(),
      });
    }

    batch.update(eventRef, {
      registeredCount: increment(1),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      team: {
        id: teamRef.id,
        eventId: event.id,
        teamName: cleaned.teamName,
        category: cleaned.category,
        captainName: cleaned.captainName,
        city: cleaned.city,
        players: cleaned.players,
        playerCount: cleaned.playerCount,
        status,
        registeredByUid: registrantUid,
        createdAtMs: Date.now(),
      },
      contact: {
        eventId: event.id,
        teamId: teamRef.id,
        eventOwnerId: event.ownerId,
        registeredByUid: registrantUid,
        phone: cleaned.phone,
        email: cleaned.email,
        notes: cleaned.notes,
      },
      newRegisteredCount: event.registeredCount + 1,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateTeamStatusByOwner(
  eventId: string,
  teamId: string,
  status: TeamStatus
): Promise<void> {
  const path = `events/${eventId}/teams/${teamId}`;
  try {
    await updateDoc(doc(db, 'events', eventId, 'teams', teamId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function withdrawTeamAtomic(
  eventId: string,
  teamId: string,
  registrantUid: string,
  currentUid: string,
  currentCount: number
): Promise<void> {
  const path = `events/${eventId}/teams/${teamId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'events', eventId, 'teams', teamId));
    batch.delete(doc(db, 'events', eventId, 'teamContacts', teamId));
    if (currentUid === registrantUid) {
      batch.delete(doc(db, 'registrationsByUser', currentUid, 'items', teamId));
    }
    if (currentCount > 0) {
      batch.update(doc(db, 'events', eventId), {
        registeredCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMyRegistrations(uid: string): Promise<UserRegistrationIndex[]> {
  const path = `registrationsByUser/${uid}/items`;
  try {
    const q = query(collection(db, 'registrationsByUser', uid, 'items'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapUserRegDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
