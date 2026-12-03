import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db, firebaseConfigured } from './firebase';

const SESSION_KEY = 'cf_session_id';

function getSessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return 'anonymous';
  }
}

export function trackWebEvent(
  event: string,
  options?: { path?: string; marketId?: string | null },
): void {
  if (!firebaseConfigured) return;
  const path = (options?.path ?? window.location.pathname).slice(0, 120);
  addDoc(collection(db, 'analytics_events'), {
    event: event.slice(0, 50),
    platform: 'web',
    path,
    marketId: options?.marketId ?? null,
    sessionId: getSessionId(),
    createdAt: serverTimestamp(),
  }).catch(() => {
    // Telemetria nunca deve interromper o fluxo do usuário.
  });
}
