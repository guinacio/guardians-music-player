import { useEffect, useRef } from 'react';
import { usePlayerStore } from '../../store/usePlayerStore';

export function AudioController() {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const { currentTrack, isPlaying, volume, seekRequest } = usePlayerStore();

    useEffect(() => {
        const audio = new Audio();
        audio.preload = 'metadata';
        audioRef.current = audio;
        const state = usePlayerStore.getState;
        const current = () => state().currentTrack?.url === audio.getAttribute('src');
        const update = () => {
            if (current()) state().setProgress(audio.currentTime, audio.duration);
        };
        const ended = () => { if (current()) state().finishTrack(); };
        const error = () => { if (current()) state().failPlayback('This file could not be played. Try another audio format.'); };
        audio.addEventListener('timeupdate', update);
        audio.addEventListener('loadedmetadata', update);
        audio.addEventListener('durationchange', update);
        audio.addEventListener('ended', ended);
        audio.addEventListener('error', error);
        return () => {
            audio.removeEventListener('timeupdate', update);
            audio.removeEventListener('loadedmetadata', update);
            audio.removeEventListener('durationchange', update);
            audio.removeEventListener('ended', ended);
            audio.removeEventListener('error', error);
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
            audioRef.current = null;
        };
    }, []);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (!currentTrack) {
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        } else if (audio.getAttribute('src') !== currentTrack.url) {
            audio.pause();
            audio.src = currentTrack.url;
        }
    }, [currentTrack]);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio || !currentTrack) return;
        let cancelled = false;
        if (isPlaying) {
            audio.play().catch(() => {
                // Rapid eject, pause or tape change can reject an obsolete play request.
                if (!cancelled && usePlayerStore.getState().currentTrack?.id === currentTrack.id)
                    usePlayerStore.getState().failPlayback('Playback did not start. Press PLAY to try again.');
            });
        } else audio.pause();
        return () => { cancelled = true; };
    }, [isPlaying, currentTrack]);

    useEffect(() => {
        const audio = audioRef.current;
        if (audio) audio.volume = volume;
    }, [volume]);

    useEffect(() => {
        const audio = audioRef.current;
        if (audio && currentTrack && seekRequest !== null) {
            try {
                if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(audio.duration, seekRequest);
            } finally {
                usePlayerStore.getState().clearSeekRequest();
            }
        }
    }, [seekRequest, currentTrack]);
    return null;
}
