import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, type User } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export function isEmbeddedPreview(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getStandaloneSignInUrl(): string {
  if (typeof window === 'undefined') return '';
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
  }
  return standaloneUrl.toString();
}

function redirectIfLoopbackIpv4(): boolean {
  if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
    window.location.replace(getStandaloneSignInUrl());
    return true;
  }
  return false;
}

// Normalize 127.0.0.1 to localhost so Firebase Auth pre-authorized domain works cleanly
redirectIfLoopbackIpv4();

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatUserErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable')) {
    return 'Koneksi sedang terputus. Perubahan akan tersinkron setelah internet kembali stabil.';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Sesi penyimpanan ditolak atau kedaluwarsa. Coba muat ulang halaman atau masuk ulang dengan Google.';
  }
  if (lower.includes('index') || lower.includes('failed-precondition')) {
    return 'Indeks papan peringkat sedang disiapkan di server. Silakan coba lagi sebentar lagi.';
  }
  return 'Gagal menyinkronkan data ke cloud. Silakan coba lagi beberapa saat.';
}

export async function ensureSignedInWithGoogle(): Promise<{
  user: User | null;
  needsExternalTab: boolean;
  errorMessage?: string;
}> {
  if (auth.currentUser) {
    return { user: auth.currentUser, needsExternalTab: false };
  }

  if (redirectIfLoopbackIpv4()) {
    return { user: null, needsExternalTab: false };
  }

  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return { user: cred.user, needsExternalTab: false };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    const popupIssues = [
      'auth/popup-blocked',
      'auth/popup-closed-by-user',
      'auth/cancelled-popup-request',
      'auth/unauthorized-domain',
    ];
    return {
      user: null,
      needsExternalTab: isEmbeddedPreview() || popupIssues.includes(code),
      errorMessage:
        code === 'auth/unauthorized-domain'
          ? 'Domain sedang disinkronkan (~60 detik). Silakan muat ulang halaman atau buka di tab baru.'
          : 'Silakan masuk dengan Google untuk menyimpan dan menyinkronkan progres hafalanmu.',
    };
  }
}
