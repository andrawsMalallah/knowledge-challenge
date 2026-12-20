import type { Session } from '../types/game';
import { requireGameControl } from './tabControl';
import { validateSession } from './sessionValidation';
import type { QuestionHistory } from './questionHistory.mjs';
import { emptyQuestionHistory, markQuestionUsed, parseQuestionHistory } from './questionHistory.mjs';

/** One database holds the authoritative checkpoint and immutable media snapshots. */
const DATABASE = 'arabic-trivia';
const VERSION = 2;
const SESSIONS = 'sessions';
const MEDIA = 'active-media';
const ACTIVE_KEY = 'active';
const PREPARATION_KEY = 'preparation';
const HISTORY_KEY = 'question-history';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(SESSIONS)) request.result.createObjectStore(SESSIONS);
      if (!request.result.objectStoreNames.contains(MEDIA)) request.result.createObjectStore(MEDIA);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Unable to open storage'));
    request.onblocked = () => reject(new Error('Close other game tabs before updating storage'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Transaction aborted'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Transaction failed'));
  });
}

function requestResult<T>(request: IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as T);
    request.onerror = () => reject(request.error);
  });
}

/** Serialize all save calls from the UI/timer; a rejected write must not stop future retries. */
let lastWrite: Promise<unknown> = Promise.resolve();

/**
 * Run `operation` after every earlier write, with an open database. Tab ownership is
 * checked again once the database is open, because another tab may have taken over meanwhile.
 */
function queueWrite<T>(operation: (database: IDBDatabase) => Promise<T>): Promise<T> {
  const write = lastWrite.catch(() => undefined).then(async () => {
    const database = await openDatabase();
    try {
      requireGameControl();
      return await operation(database);
    } finally {
      database.close();
    }
  });
  lastWrite = write;
  return write;
}

function readStoredHistory(store: IDBObjectStore): Promise<QuestionHistory> {
  return requestResult<unknown>(store.get(HISTORY_KEY))
    .then(stored => stored === undefined ? emptyQuestionHistory() : parseQuestionHistory(stored));
}

function saveCheckpoint(session: Session, key: string): Promise<void> {
  requireGameControl();
  validateSession(session);
  const immutable = structuredClone(session);
  return queueWrite(async database => {
    const transaction = database.transaction(SESSIONS, 'readwrite');
    const done = transactionDone(transaction);
    transaction.objectStore(SESSIONS).put(immutable, key);
    await done;
  });
}

export function saveSession(session: Session): Promise<void> { return saveCheckpoint(session, ACTIVE_KEY); }
export function readSession(): Promise<Session | undefined> { return readCheckpoint(ACTIVE_KEY); }
export function readPreparation(): Promise<Session | undefined> { return readCheckpoint(PREPARATION_KEY); }

/** Save a checkpoint and change the question history in the same transaction. */
function saveCheckpointAndHistory(
  session: Session, key: string, change: (history: QuestionHistory) => QuestionHistory
): Promise<QuestionHistory> {
  requireGameControl();
  validateSession(session);
  const immutable = structuredClone(session);
  return queueWrite(async database => {
    const transaction = database.transaction(SESSIONS, 'readwrite');
    const done = transactionDone(transaction);
    const store = transaction.objectStore(SESSIONS);
    const history = change(await readStoredHistory(store));
    store.put(immutable, key);
    store.put(history, HISTORY_KEY);
    await done;
    return history;
  });
}

export function savePreparationWithQuestionHistory(session: Session, history: QuestionHistory): Promise<QuestionHistory> {
  const validated = parseQuestionHistory(history);
  return saveCheckpointAndHistory(session, PREPARATION_KEY, () => validated);
}

export function saveSessionAndMarkQuestionUsed(session: Session, questionId: string): Promise<QuestionHistory> {
  return saveCheckpointAndHistory(session, ACTIVE_KEY, history => markQuestionUsed(history, questionId));
}

export async function readQuestionHistory(): Promise<QuestionHistory> {
  await lastWrite.catch(() => undefined);
  const database = await openDatabase();
  try {
    return await readStoredHistory(database.transaction(SESSIONS, 'readonly').objectStore(SESSIONS));
  } finally {
    database.close();
  }
}

export function clearQuestionHistory(): Promise<void> {
  requireGameControl();
  return queueWrite(async database => {
    const transaction = database.transaction(SESSIONS, 'readwrite');
    const done = transactionDone(transaction);
    transaction.objectStore(SESSIONS).delete(HISTORY_KEY);
    await done;
  });
}

/** Combine imported IDs with the current history in one transaction so neither side loses progress. */
export function mergeQuestionHistory(imported: QuestionHistory): Promise<QuestionHistory> {
  requireGameControl();
  const validated = parseQuestionHistory(imported);
  return queueWrite(async database => {
    const transaction = database.transaction(SESSIONS, 'readwrite');
    const done = transactionDone(transaction);
    const store = transaction.objectStore(SESSIONS);
    const existing = await readStoredHistory(store);
    const merged = parseQuestionHistory({ version: 1, used: [...new Set([...existing.used, ...validated.used])] });
    store.put(merged, HISTORY_KEY);
    await done;
    return merged;
  });
}

/** Queue deletion with saves and remove checkpoints/media in one transaction. */
export function deleteSavedGames(): Promise<void> {
  requireGameControl();
  return queueWrite(async database => {
    const transaction = database.transaction([SESSIONS, MEDIA], 'readwrite');
    const done = transactionDone(transaction);
    transaction.objectStore(SESSIONS).delete(ACTIVE_KEY);
    transaction.objectStore(SESSIONS).delete(PREPARATION_KEY);
    transaction.objectStore(MEDIA).clear();
    await done;
  });
}

export async function clearPreparation(): Promise<void> {
  await lastWrite.catch(() => undefined);
  requireGameControl();
  const database = await openDatabase();
  try {
    requireGameControl();
    const transaction = database.transaction(SESSIONS, 'readwrite');
    const done = transactionDone(transaction);
    transaction.objectStore(SESSIONS).delete(PREPARATION_KEY);
    await done;
  } finally {
    database.close();
  }
}

async function readCheckpoint(key: string): Promise<Session | undefined> {
  await lastWrite.catch(() => undefined);
  const database = await openDatabase();
  try {
    const value = await requestResult<unknown>(database.transaction(SESSIONS, 'readonly').objectStore(SESSIONS).get(key));
    // Stored data is untrusted: an invalid checkpoint is reported, never silently used.
    if (value !== undefined) validateSession(value);
    return value as Session | undefined;
  } finally {
    database.close();
  }
}

/** Persist only verified image blobs, identified by their immutable source URLs. */
export async function storeMedia(url: string, data: Blob): Promise<void> {
  requireGameControl();
  const database = await openDatabase();
  try {
    requireGameControl();
    const transaction = database.transaction(MEDIA, 'readwrite');
    const done = transactionDone(transaction);
    transaction.objectStore(MEDIA).put(data, url);
    await done;
  } finally {
    database.close();
  }
}

export async function readMedia(url: string): Promise<Blob | undefined> {
  const database = await openDatabase();
  try {
    return await requestResult<Blob | undefined>(database.transaction(MEDIA, 'readonly').objectStore(MEDIA).get(url));
  } finally {
    database.close();
  }
}

/** Replace both session and dedicated media atomically. Failed imports keep the previous game intact. */
export function installImportedSession(
  session: Session, media: { source: string; blob: Blob }[], history?: QuestionHistory
): Promise<void> {
  requireGameControl();
  validateSession(session);
  const snapshot = structuredClone(session);
  const importedHistory = history === undefined ? undefined : parseQuestionHistory(history);
  return queueWrite(async database => {
    const transaction = database.transaction([SESSIONS, MEDIA], 'readwrite');
    const done = transactionDone(transaction);
    transaction.objectStore(SESSIONS).put(snapshot, ACTIVE_KEY);
    if (importedHistory) transaction.objectStore(SESSIONS).put(importedHistory, HISTORY_KEY);
    const images = transaction.objectStore(MEDIA);
    for (const item of media) images.put(item.blob, item.source);
    await done;
  });
}

/** Remove media no longer referenced by the authoritative session.
 * Run only AFTER a replacement has committed; never during preparation.
 * Failure to clean up is non-fatal and cannot roll back a saved game.
 */
export async function pruneUnusedMedia(): Promise<number> {
  await lastWrite.catch(() => undefined);
  requireGameControl();
  const database = await openDatabase();
  try {
    requireGameControl();
    // Read the authoritative checkpoint in the SAME readwrite transaction as cleanup.
    // Never trust a caller snapshot: a newer game could have replaced it already.
    const transaction = database.transaction([SESSIONS, MEDIA], 'readwrite');
    const done = transactionDone(transaction);
    const saved = await new Promise<Session | undefined>((resolve, reject) => {
      const request = transaction.objectStore(SESSIONS).get(ACTIVE_KEY);
      request.onsuccess = () => resolve(request.result as Session | undefined);
      request.onerror = () => reject(request.error ?? new Error('Cannot read current session'));
    });
    if (!saved) {
      await done;
      return 0;
    }
    validateSession(saved);
    const used = new Set<string>();
    for (const category of saved.categories) if (category.image) used.add(category.image);
    for (const tile of saved.tiles) if (tile.question.image) used.add(tile.question.image);
    for (const question of saved.tie?.questions ?? []) if (question.image) used.add(question.image);
    const store = transaction.objectStore(MEDIA);
    let deleted = 0;
    const cursorDone = new Promise<void>((resolve, reject) => {
      const request = store.openKeyCursor();
      request.onerror = () => reject(request.error ?? new Error('Media cleanup failed'));
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) {
          resolve();
          return;
        }
        if (typeof cursor.key === 'string' && !used.has(cursor.key)) {
          store.delete(cursor.key);
          deleted++;
        }
        cursor.continue();
      };
    });
    await Promise.all([cursorDone, done]);
    return deleted;
  } finally {
    database.close();
  }
}
