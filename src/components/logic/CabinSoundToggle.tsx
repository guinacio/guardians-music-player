import { useEffect, useRef, useState } from 'react';
import { usePlayerStore } from '../../store/usePlayerStore';

// Original procedural sound effects only: a quiet engine/fan bed and the
// transient clack of a mechanical transport. No song or soundtrack is used.
type CabinEngine = {
    context: AudioContext;
    ambient: GainNode;
    dispose: () => void;
};

function noise(context: AudioContext, seconds: number): AudioBuffer {
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * seconds), context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
    return buffer;
}

function clack(context: AudioContext, heavy: boolean) {
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise(context, heavy ? 0.14 : 0.07);
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = heavy ? 940 : 1850;
    filter.Q.value = 0.9;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0.001, now);
    envelope.gain.linearRampToValueAtTime(heavy ? 0.12 : 0.075, now + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.13 : 0.065));
    source.connect(filter).connect(envelope).connect(context.destination);
    source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
    source.start();
}

function startCabin(): CabinEngine {
    const context = new AudioContext();
    const ambient = context.createGain();
    ambient.gain.value = 0;
    ambient.connect(context.destination);
    // Low, non-musical rumble; filtered broadband noise provides the organic movement.
    const fan = context.createBufferSource();
    fan.buffer = noise(context, 4);
    fan.loop = true;
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 170;
    low.Q.value = 0.7;
    const fanGain = context.createGain();
    fanGain.gain.value = 0.7;
    fan.connect(low).connect(fanGain).connect(ambient);
    const engine = context.createOscillator();
    engine.type = 'sine';
    engine.frequency.value = 46;
    const hum = context.createGain();
    hum.gain.value = 0.1;
    engine.connect(hum).connect(ambient);

    const updateVolume = () => {
        const gain = document.hidden ? 0 : usePlayerStore.getState().isPlaying ? 0.028 : 0.13;
        ambient.gain.setTargetAtTime(gain, context.currentTime, 0.16);
    };
    const unsubscribe = usePlayerStore.subscribe((state, previous) => {
        if (state.isPlaying !== previous.isPlaying) updateVolume();
        if (document.hidden || context.state !== 'running') return;
        const tapeChanged = state.currentMixtape?.id !== previous.currentMixtape?.id;
        if (tapeChanged) clack(context, true);
        else if (state.isPlaying !== previous.isPlaying || state.currentTrack?.id !== previous.currentTrack?.id)
            clack(context, false);
    });
    document.addEventListener('visibilitychange', updateVolume);
    fan.start();
    engine.start();
    updateVolume();
    return {
        context,
        ambient,
        dispose: () => {
            unsubscribe();
            document.removeEventListener('visibilitychange', updateVolume);
            fan.stop();
            engine.stop();
            void context.close().catch(() => {});
        }
    };
}

/** Explicitly opt-in: does not request or start audio before a user click. */
export function CabinSoundToggle() {
    const engineRef = useRef<CabinEngine | null>(null);
    const [enabled, setEnabled] = useState(false);
    const [unavailable, setUnavailable] = useState(false);
    useEffect(() => () => {
        engineRef.current?.dispose();
        engineRef.current = null;
    }, []);

    const toggle = async () => {
        if (engineRef.current) {
            engineRef.current.dispose();
            engineRef.current = null;
            setEnabled(false);
            return;
        }
        let engine: CabinEngine | undefined;
        try {
            engine = startCabin();
            engineRef.current = engine;
            await engine.context.resume();
            if (engineRef.current === engine) setEnabled(true);
        } catch {
            // An earlier async resume can reject after the user has already
            // closed that engine or started another. Leave the new one alone.
            if (engine && engineRef.current !== engine) return;
            engineRef.current?.dispose();
            engineRef.current = null;
            setEnabled(false);
            setUnavailable(true);
        }
    };
    return <button type="button" className="cabin-sound-toggle" aria-pressed={enabled}
        disabled={unavailable} onClick={() => void toggle()}
        aria-label={unavailable ? 'Cabin sound unavailable' : 'Cabin ambience and mechanical sound effects'}>
        CABIN SOUND {enabled ? 'ON' : 'OFF'}
    </button>;
}
