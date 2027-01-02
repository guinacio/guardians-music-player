import { useEffect, useRef } from 'react';
import { usePlayerStore } from '../../store/usePlayerStore';

export function AudioController() {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const audibleSource = useRef('');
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
        // Android/iOS media controls and audio-focus changes operate on the element,
        // bypassing our buttons. Queue events carry no source of their own, so never
        // let a queued event from an outgoing source stop the next track.
        const sameResource = () => current() && audio.currentSrc === audio.src;
        const nativePlaying = () => {
            if (!sameResource() || audio.paused || audio.ended || audio.seeking || audio.readyState < 3) return;
            audibleSource.current = audio.currentSrc;
            if (!state().isPlaying) state().play();
            state().setMotorRunning(audio.currentSrc, true);
        };
        const transportWaiting = () => {
            if (sameResource()) state().setMotorRunning(audio.currentSrc, false);
        };
        const nativePaused = () => {
            if (sameResource() && audibleSource.current === audio.currentSrc &&
                audio.paused && !audio.ended && state().isPlaying) state().pause();
        };
        const ended = () => { if (current()) state().finishTrack(); };
        const error = () => { if (current()) state().failPlayback('This file could not be played. Try another audio format.'); };
        audio.addEventListener('timeupdate', update);
        audio.addEventListener('loadedmetadata', update);
        audio.addEventListener('durationchange', update);
        audio.addEventListener('waiting', transportWaiting);
        audio.addEventListener('seeking', transportWaiting);
        audio.addEventListener('seeked', nativePlaying);
        audio.addEventListener('playing', nativePlaying);
        audio.addEventListener('pause', nativePaused);
        audio.addEventListener('ended', ended);
        audio.addEventListener('error', error);
        return () => {
            audio.removeEventListener('timeupdate', update);
            audio.removeEventListener('loadedmetadata', update);
            audio.removeEventListener('durationchange', update);
            audio.removeEventListener('waiting', transportWaiting);
            audio.removeEventListener('seeking', transportWaiting);
            audio.removeEventListener('seeked', nativePlaying);
            audio.removeEventListener('playing', nativePlaying);
            audio.removeEventListener('pause', nativePaused);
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
            audibleSource.current = '';
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        } else if (audio.getAttribute('src') !== currentTrack.url) {
            audibleSource.current = '';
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
