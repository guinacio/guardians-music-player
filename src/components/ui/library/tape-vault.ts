// Browser-local vault. File data and its ordered manifest commit in one transaction.
import type { TapeSide } from '../../../store/usePlayerStore';

export interface SavedTrack { id: string; title: string; side: TapeSide; file: Blob }
export interface TapeRecord { id: string; title: string; order: string[]; revision: number }
export interface VaultSnapshot { tapes: TapeRecord[]; tracks: SavedTrack[] }

const DB_NAME = 'milano.personal-tapes';
const META = 'tapes', BLOBS = 'tracks';

export function openVault(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        if (!globalThis.indexedDB) { reject(new Error('Storage unavailable')); return; }
        const request = indexedDB.open(DB_NAME, 1);
        let blocked = false;
        request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: 'id' });
            if (!db.objectStoreNames.contains(BLOBS)) db.createObjectStore(BLOBS, { keyPath: 'id' });
        };
        request.onblocked = () => { blocked = true; reject(new Error('Storage busy in another tab')); };
        request.onerror = () => reject(request.error ?? new Error('Storage unavailable'));
        request.onsuccess = () => {
            if (blocked) { request.result.close(); return; }
            const db = request.result;
            db.onversionchange = () => db.close();
            resolve(db);
        };
    });
}

export function readVault(db: IDBDatabase): Promise<VaultSnapshot> {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([META, BLOBS], 'readonly');
        const a = tx.objectStore(META).getAll();
        const b = tx.objectStore(BLOBS).getAll();
        tx.oncomplete = () => resolve({ tapes: a.result, tracks: b.result });
        tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Cannot read tape box'));
    });
}

export class VaultConflict extends Error {}

export function writeTape(db: IDBDatabase, before: number, record: TapeRecord,
                          additions: SavedTrack[], removals: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
        const tx = db.transaction([META, BLOBS], 'readwrite');
        const meta = tx.objectStore(META);
        const files = tx.objectStore(BLOBS);
        const check = meta.get(record.id);
        let reason: unknown;
        check.onsuccess = () => {
            if ((check.result?.revision ?? 0) !== before) {
                reason = new VaultConflict('Another tab changed this tape. Reload before editing.');
                tx.abort(); return;
            }
            try {
                for (const track of additions) files.add(track);
                for (const id of removals) files.delete(id);
                meta.put(record);
            } catch (err) { reason = err; tx.abort(); }
        };
        tx.oncomplete = () => resolve();
        // Request errors bubble before tx.error is set. Let the transaction abort
        // normally, retaining the first reason (especially QuotaExceededError).
        tx.onerror = event => {
            const request = event.target;
            if (!reason && request instanceof IDBRequest) reason = request.error;
        };
        tx.onabort = () => reject(reason ?? tx.error ?? new Error('Could not save tape'));
    });
}
