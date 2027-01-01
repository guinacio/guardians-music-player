import { useEffect, useRef, useState } from 'react';
import { usePlayerStore, type Mixtape, type Track, type TapeSide } from '../../../store/usePlayerStore';
import { moveOnSide } from './track-order';
import { openVault, readVault, writeTape, VaultConflict, type SavedTrack } from './tape-vault';

export type StorageMode = 'opening' | 'saved' | 'session';

function freshId() {
    return globalThis.crypto?.randomUUID?.() ??
        Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('');
}

function playable(file: File) {
    return file.size > 0 && (file.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|opus|flac|aif|aiff|webm)$/i.test(file.name));
}

function runtimeTrack(track: SavedTrack): Track {
    return { id: track.id, title: track.title, side: track.side, artist: 'Personal collection',
        duration: 0, url: URL.createObjectURL(track.file) };
}

export function useTapeLibrary() {
    const db = useRef<IDBDatabase | null>(null);
    const revisions = useRef(new Map<string, number>());
    const lock = useRef(false);
    const [mode, setMode] = useState<StorageMode>('opening');
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    useEffect(() => {
        let cancelled = false;
        let handle: IDBDatabase | undefined;
        (async () => {
            try {
                handle = await openVault();
                if (cancelled) { handle.close(); return; }
                const snapshot = await readVault(handle);
                if (cancelled) return;
                const byId = new Map(snapshot.tracks.filter(t => t && typeof t.id === 'string' &&
                    typeof t.title === 'string' && t.file instanceof Blob).map(track => [track.id, track]));
                for (const record of snapshot.tapes) {
                    const tape = usePlayerStore.getState().mixtapes.find(t => t.id === record.id);
                    if (!tape || !Array.isArray(record.order) || typeof record.title !== 'string') continue;
                    const tracks = record.order.flatMap(id => {
                        const found = byId.get(id); return found ? [runtimeTrack(found)] : [];
                    });
                    usePlayerStore.getState().updateTape({ ...tape, title: record.title, tracks });
                    revisions.current.set(tape.id, record.revision);
                }
                db.current = handle;
                setMode('saved');
            } catch {
                handle?.close();
                if (!cancelled) { setMode('session'); setNotice('Browser storage is unavailable. New tapes will last for this visit only.'); }
            }
        })();
        return () => { cancelled = true; handle?.close(); db.current = null; };
    }, []);

    async function mutate(tapeId: string, edit: (old: Mixtape) => {
        title: string; retained: Track[]; added?: SavedTrack[]; message?: string; insert?: boolean
    }) {
        if (lock.current || mode === 'opening') return;
        const old = usePlayerStore.getState().mixtapes.find(t => t.id === tapeId);
        if (!old) return;
        lock.current = true; setBusy(true); setNotice('');
        try {
            const change = edit(old);
            const added = change.added ?? [];
            const kept = new Set(change.retained.map(t => t.id));
            const removed = old.tracks.filter(t => !kept.has(t.id)).map(t => t.id);
            if (db.current) {
                const revision = revisions.current.get(tapeId) ?? 0;
                await writeTape(db.current, revision, { id: tapeId, title: change.title,
                    order: [...change.retained.map(t => t.id), ...added.map(t => t.id)], revision: revision + 1
                }, added, removed);
                revisions.current.set(tapeId, revision + 1);
            }
            usePlayerStore.getState().updateTape({ ...old, title: change.title,
                tracks: [...change.retained, ...added.map(runtimeTrack)] }, change.insert);
            setNotice(change.message ?? (mode === 'saved' ? 'Tape saved on this device.' : 'Tape updated for this visit.'));
        } catch (err) {
            const quota = err instanceof DOMException && err.name === 'QuotaExceededError';
            setNotice(err instanceof VaultConflict ? err.message : quota ?
                'Storage is full. Your tape is unchanged. Remove tracks or choose smaller files.' :
                'Could not change this tape. Your saved copy is unchanged.');
        } finally { lock.current = false; setBusy(false); }
    }
    return { mode, busy, notice, setNotice,
        addFiles: (id: string, side: TapeSide, files: File[]) => {
            const valid = files.filter(playable);
            if (!valid.length) { setNotice('Choose one or more nonempty audio files.'); return; }
            const skipped = files.length - valid.length;
            return mutate(id, old => ({ title: old.title, retained: old.tracks, insert: true,
                added: valid.map(file => ({ id: freshId(), title: file.name.replace(/\.[^.]+$/, '') || file.name, side, file })),
                message: `Added ${valid.length} ${valid.length === 1 ? 'track' : 'tracks'} to side ${side}.${skipped ? ` ${skipped} unsupported or empty skipped.` : ''}`
            }));
        },
        rename: (id: string, title: string) => mutate(id, old => ({ title: title.trim().slice(0, 40) || old.title, retained: old.tracks })),
        move: (id: string, trackId: string, direction: -1 | 1) => mutate(id, old => ({
            title: old.title, retained: moveOnSide(old.tracks, trackId, direction), message: 'Track order updated.'
        })),
        remove: (id: string, trackId: string) => mutate(id, old => ({ title: old.title, retained: old.tracks.filter(t => t.id !== trackId) })),
        erase: (id: string) => mutate(id, old => ({ title: old.title, retained: [], message: 'Tape erased. Your original files were not changed.' }))
    };
}
