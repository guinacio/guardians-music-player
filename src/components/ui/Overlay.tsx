import { useRef } from 'react';
import { usePlayerStore } from '../../store/usePlayerStore';
import '../../styles/overlay.css';

const formatTime = (time: number) => {
    const seconds = Math.floor(Number.isFinite(time) ? Math.max(0, time) : 0);
    return `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, '0')}`;
};

export function Overlay() {
    const player = usePlayerStore();
    const { currentTrack, currentMixtape, isPlaying, currentTime, duration, mixtapes } = player;
    const inputRef = useRef<HTMLInputElement>(null);
    const targetTape = useRef<string>('1');
    const chooseFiles = (tapeId: string) => {
        targetTape.current = tapeId;
        inputRef.current?.click();
    };
    return (
        <div className="overlay-container">
            <header className="overlay-header">
                <div className="eyebrow">STAR-LORD’S PERSONAL AUDIO EQUIPMENT</div>
                <h1 className="overlay-title">GUARDIANS PLAYER</h1>
                <div className="overlay-line" />
                <p className="overlay-subtitle">TPS-L2 · STEREO CASSETTE</p>
            </header>
            <section className="tape-library" aria-label="Mixtape collection">
                <input ref={inputRef} type="file" multiple accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" hidden
                    onChange={e => {
                        const files = Array.from(e.currentTarget.files ?? []);
                        if (files.length) player.replaceTracks(targetTape.current, files.map(file => ({
                            id: crypto.randomUUID(), title: file.name.replace(/\.[^.]+$/, ''),
                            artist: 'Personal collection', duration: 0, url: URL.createObjectURL(file)
                        })));
                        e.currentTarget.value = '';
                    }} />
                <div className="library-kicker">TAPE BOX <span> / 02</span></div>
                {mixtapes.map(tape => <div className="tape-slot" key={tape.id}>
                    <button type="button" className="tape-select" aria-pressed={currentMixtape?.id === tape.id}
                        onClick={() => player.loadMixtape(tape)}>
                        <i style={{background:tape.color}} aria-hidden="true" />
                        <span>{tape.title}<small>{tape.tracks.length ? `${tape.tracks.length} tracks` : 'Blank tape'}</small></span>
                    </button>
                    <button type="button" className="record-button" onClick={() => chooseFiles(tape.id)}
                        aria-label={`Load local audio into ${tape.title}`}>＋</button>
                </div>)}
                <p className="privacy-note">Load songs from your device. Nothing uploaded. Tapes last for this session.</p>
            </section>
            <section className="now-playing-card" aria-label="Tape transport">
                <div className="mixtape-label">{currentMixtape?.title ?? 'NO TAPE INSERTED'}</div>
                <h2 className="track-title">{currentTrack?.title ?? (currentMixtape ? 'Blank tape' : 'Ready to play')}</h2>
                {currentTrack && <p className="track-artist">{currentTrack.artist}</p>}
                <div className="status-indicator">
                    <span className={`status-dot ${isPlaying ? 'playing' : 'paused'}`} />
                    <span role="status">{isPlaying ? 'PLAYING' : currentTrack ? 'STOPPED' : 'STANDBY'}</span>
                </div>
                <div className="transport-buttons">
                    <button aria-label="Previous track" disabled={!currentTrack} onClick={player.prevTrack}>◀◀</button>
                    <button aria-label={isPlaying ? 'Pause' : 'Play'} disabled={!currentTrack} onClick={player.togglePlay}>{isPlaying ? 'II' : '▶'}</button>
                    <button aria-label="Next track" disabled={!currentTrack || currentMixtape?.tracks[currentMixtape.tracks.length - 1]?.id === currentTrack.id} onClick={player.nextTrack}>▶▶</button>
                    <button aria-label="Eject tape" disabled={!currentMixtape} onClick={player.eject}>⏏</button>
                </div>
                <input type="range" aria-label="Playback position" disabled={!duration} min={0}
                    max={duration || 1} step={0.1} value={currentTime} onChange={e => player.seekTo(+e.target.value)} />
                <div className="time-display"><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div>
                <label className="volume-control">VOL <input aria-label="Volume" type="range" min={0} max={1} step={0.01}
                    value={player.volume} onChange={e => player.setVolume(+e.target.value)} /></label>
                {currentMixtape && currentMixtape.tracks.length > 1 && <select aria-label="Track" value={currentTrack?.id ?? ''}
                    onChange={e => {
                        const track = currentMixtape.tracks.find(item => item.id === e.target.value);
                        if (track) player.playTrack(track);
                    }}>
                    {currentMixtape.tracks.map(track => <option key={track.id} value={track.id}>{track.title}</option>)}
                </select>}
                {currentMixtape && !currentTrack && <button onClick={() => chooseFiles(currentMixtape.id)}>Load your music</button>}
                {player.error && <p role="alert" className="audio-error">{player.error}</p>}
            </section>
        </div>
    );
}
