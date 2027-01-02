import { create } from 'zustand';

export type TapeSide = 'A' | 'B';

export interface Track {
    side?: TapeSide;
    id: string;
    title: string;
    artist: string;
    duration: number;
    url: string;
}

export interface Mixtape {
    id: string;
    title: string;
    color: string;
    tracks: Track[];
}

export const sideTracks = (tape: Mixtape | null, side: TapeSide) =>
    tape?.tracks.filter(track => (track.side ?? 'A') === side) ?? [];

interface PlayerState {
    currentSide: TapeSide;
    setSide: (side: TapeSide) => void;
    updateTape: (tape: Mixtape, insertIfEmpty?: boolean) => void;

    mixtapes: Mixtape[];
    isPlaying: boolean; // requested transport state
    motorRunning: boolean; // confirmed by the current HTMLMediaElement resource
    setMotorRunning: (source: string, running: boolean) => void;
    currentMixtape: Mixtape | null;
    currentTrack: Track | null;
    volume: number;
    currentTime: number;
    duration: number;
    seekRequest: number | null;
    error: string | null;
    play: () => void;
    pause: () => void;
    togglePlay: () => void;
    setVolume: (volume: number) => void;
    setProgress: (currentTime: number, duration: number) => void;
    seekTo: (time: number) => void;
    clearSeekRequest: () => void;
    loadMixtape: (mixtape: Mixtape) => void;
    replaceTracks: (tapeId: string, tracks: Track[]) => void;
    eject: () => void;
    playTrack: (track: Track) => void;
    nextTrack: () => void;
    prevTrack: () => void;
    finishTrack: () => void;
    failPlayback: (message: string) => void;
}

const resetTransport = { motorRunning: false, currentTime: 0, duration: 0, seekRequest: null, error: null };
const initialTapes: Mixtape[] = [
    { id: '1', title: 'Awesome Mix Vol. 1', color: '#e07a5f', tracks: [] },
    { id: '2', title: 'Awesome Mix Vol. 2', color: '#3d5a80', tracks: [] },
];

const finite = (value: number) => Number.isFinite(value) ? value : 0;

export const usePlayerStore = create<PlayerState>((set, get) => ({
    mixtapes: initialTapes,
    currentSide: 'A',
    setSide: (side) => {
        const state = get();
        if (!state.currentMixtape || state.currentSide === side) return;
        set({ currentSide: side, currentTrack: sideTracks(state.currentMixtape, side)[0] ?? null,
            isPlaying: false, ...resetTransport });
    },
    updateTape: (replacement, insertIfEmpty = false) => {
        const state = get();
        const old = state.mixtapes.find(tape => tape.id === replacement.id);
        if (!old) return;
        const mixtapes = state.mixtapes.map(tape => tape.id === replacement.id ? replacement : tape);
        const loaded = state.currentMixtape?.id === replacement.id;
        if (loaded || (insertIfEmpty && !state.currentMixtape)) {
            const retained = loaded && state.currentTrack && replacement.tracks.find(t => t.id === state.currentTrack?.id && t.url === state.currentTrack?.url);
            if (retained) set({ mixtapes, currentMixtape: replacement, currentTrack: retained });
            else {
                const currentSide = loaded ? state.currentSide : replacement.tracks[0]?.side ?? 'A';
                set({ mixtapes, currentMixtape: replacement, currentSide,
                    currentTrack: sideTracks(replacement, currentSide)[0] ?? null, isPlaying: false, ...resetTransport });
            }
        } else set({ mixtapes });
        const kept = new Set(mixtapes.flatMap(t => t.tracks.map(track => track.url)));
        for (const track of old.tracks) if (track.url.startsWith('blob:') && !kept.has(track.url))
            URL.revokeObjectURL(track.url);
    },
    isPlaying: false,
    currentMixtape: null,
    currentTrack: null,
    volume: 0.5,
    ...resetTransport,

    play: () => { if (get().currentTrack) set({ isPlaying: true, error: null }); },
    pause: () => set({ isPlaying: false, motorRunning: false }),
    setMotorRunning: (source, running) => {
        const s = get();
        if (s.currentTrack?.url !== source || (running && !s.isPlaying) || s.motorRunning === running) return;
        set({ motorRunning: running });
    },
    togglePlay: () => get().isPlaying ? get().pause() : get().play(),
    setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, finite(volume))) }),
    setProgress: (currentTime, duration) => {
        const end = Math.max(0, finite(duration));
        set({ duration: end, currentTime: Math.max(0, Math.min(end, finite(currentTime))) });
    },
    seekTo: (time) => {
        const { duration, currentTrack } = get();
        if (currentTrack && duration > 0 && Number.isFinite(time))
            set({ seekRequest: Math.max(0, Math.min(duration, time)) });
    },
    clearSeekRequest: () => set({ seekRequest: null }),

    loadMixtape: (mixtape) => {
        // The authoritative collection may have changed while a 3D click was queued.
        const fresh = get().mixtapes.find(tape => tape.id === mixtape.id);
        if (!fresh) return;
        if (get().currentMixtape?.id === fresh.id) return;
        const currentSide = sideTracks(fresh, 'A').length ? 'A' : fresh.tracks[0]?.side ?? 'A';
        set({ currentMixtape: fresh, currentSide, currentTrack: sideTracks(fresh, currentSide)[0] ?? null, isPlaying: false, ...resetTransport });
    },

    replaceTracks: (tapeId, tracks) => {
        const old = get().mixtapes.find(tape => tape.id === tapeId);
        if (!old) return;
        const replacement = { ...old, tracks };
        set({
            mixtapes: get().mixtapes.map(tape => tape.id === tapeId ? replacement : tape),
            currentMixtape: replacement,
            currentTrack: tracks[0] ?? null,
            currentSide: tracks[0]?.side ?? 'A',
            isPlaying: false,
            ...resetTransport
        });
        // Scope object URLs to tapes; never revoke a URL retained in the replacement.
        for (const track of old.tracks) {
            if (track.url.startsWith('blob:') && !tracks.some(next => next.url === track.url))
                URL.revokeObjectURL(track.url);
        }
    },

    eject: () => set({ currentSide: 'A', currentMixtape: null, currentTrack: null, isPlaying: false, ...resetTransport }),

    playTrack: (track) => {
        const fresh = get().currentMixtape?.tracks.find(t => t.id === track.id);
        if (!fresh) return;
        if (get().currentTrack?.id === track.id) { get().play(); return; }
        set({ currentTrack: fresh, currentSide: fresh.side ?? 'A', isPlaying: true, ...resetTransport });
    },

    nextTrack: () => {
        const { currentMixtape, currentTrack } = get();
        if (!currentMixtape || !currentTrack) return;
        const side = sideTracks(currentMixtape, get().currentSide);
        const index = side.findIndex(t => t.id === currentTrack.id);
        const next = side[index + 1];
        if (next && index >= 0) set({ currentTrack: next, ...resetTransport });
    },

    prevTrack: () => {
        const { currentMixtape, currentTrack, currentTime, duration } = get();
        if (!currentMixtape || !currentTrack) return;
        const side = sideTracks(currentMixtape, get().currentSide);
        const index = side.findIndex(t => t.id === currentTrack.id);
        if (currentTime > 3 || index === 0) {
            if (duration > 0) get().seekTo(0);
        } else if (index > 0) set({ currentTrack: side[index - 1], ...resetTransport });
    },

    finishTrack: () => {
        const { currentMixtape, currentTrack } = get();
        if (!currentMixtape || !currentTrack) return;
        const side = sideTracks(currentMixtape, get().currentSide);
        const index = side.findIndex(t => t.id === currentTrack.id);
        if (index >= 0 && index < side.length - 1) get().nextTrack();
        else {
            get().pause();
            get().seekTo(0);
        }
    },

    failPlayback: (error) => set({ isPlaying: false, motorRunning: false, error })
}));
