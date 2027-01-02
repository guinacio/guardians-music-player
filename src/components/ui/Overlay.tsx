import { useEffect, useRef, useState } from 'react';
import { sideTracks, type TapeSide, usePlayerStore } from '../../store/usePlayerStore';
import { useTapeLibrary } from './library/useTapeLibrary';
import { MixtapeShelf } from './MixtapeShelf';
import { DeckGlyph } from './DeckGlyph';
import { CabinSoundToggle } from '../logic/CabinSoundToggle';
import '../../styles/overlay.css';

const time = (s:number) => {
    const n = Math.max(0, Math.floor(Number.isFinite(s) ? s : 0));
    return Math.floor(n / 60).toString().padStart(2,'0') + ':' + (n%60).toString().padStart(2,'0');
};

export function Overlay() {
    const player = usePlayerStore();
    const library = useTapeLibrary();
    const input = useRef<HTMLInputElement>(null);
    const target = useRef<{id:string;side:TapeSide}>({id:'1',side:'A'});
    const opener = useRef<HTMLButtonElement>(null);
    const [box,setBox] = useState(false);
    const [inspected,setInspected] = useState('1');
    const [face,setFace] = useState<TapeSide>('A');
    const {currentMixtape:tape,currentTrack:track,currentSide:side,isPlaying,currentTime,duration} = player;
    const songs = sideTracks(tape,side);
    const currentIndex = track ? songs.findIndex(t => t.id === track.id) : -1;
    const other = side === 'A' ? 'B' : 'A';
    function openBox() {
        if(tape) { setInspected(tape.id); setFace(side); }
        setBox(true);
    }
    function choose(id:string,side:TapeSide) {
        target.current={id,side};
        input.current?.click();
    }
    useEffect(() => {
        const key = (e:KeyboardEvent) => {
            if (box || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
            const target = e.target instanceof Element ? e.target : null;
            if ((target instanceof HTMLElement && target.isContentEditable) ||
                target?.closest('input,textarea,select,dialog,[role="textbox"],[role="slider"]')) return;
            // Returning focus to Tape box after Esc shouldn't disable transport shortcuts.
            // But Space/Enter on a focused control still belong to that control.
            if ((e.key === ' ' || e.key === 'Enter') &&
                target?.closest('button,a[href],summary,[role="button"]')) return;
            const s = usePlayerStore.getState();
            switch(e.key.toLowerCase()){
                case ' ': if(!s.currentTrack)return; s.togglePlay(); break;
                case '[': if(!s.currentTrack)return; s.prevTrack(); break;
                case ']': if(!s.currentTrack)return; s.nextTrack(); break;
                case 'f': if(!s.currentMixtape)return; s.setSide(s.currentSide==='A'?'B':'A'); break;
                case 'b': if(s.currentMixtape){setInspected(s.currentMixtape.id);setFace(s.currentSide);} setBox(true); break;
                default:return;
            }
            e.preventDefault();
        };
        window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
    },[box]);
    return <div className="ml-overlay">
        <input ref={input} hidden type="file" multiple aria-label="Local audio files" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.opus,.flac,.aif,.aiff,.webm"
            onChange={e=>{const f=Array.from(e.currentTarget.files??[]);e.currentTarget.value='';if(f.length)void library.addFiles(target.current.id,target.current.side,f);}}/>
        <header className="ml-head">
            <div className="ml-mast">
                <div className="ml-callsign"><i aria-hidden="true"/><span>MILANO</span><b>/</b> PERSONAL AUDIO</div>
                <h1 aria-label="Guardians Player: Listening Room">Listening Room<span>.</span></h1>
                <div className="ml-rule" aria-hidden="true"><i/><i/><i/></div>
            </div>
            <button ref={opener} className="ml-box-key" aria-label="Open tape box" aria-haspopup="dialog" title="Open tape box (B)" onClick={openBox}>
                <DeckGlyph name="box"/><span>Tape box</span><em>02</em>
            </button>
        </header>
        <section className="ml-deck" aria-label="Tape transport">
            <div className="ml-strip">
                <span className="ml-ident"><DeckGlyph name="tape" size={14}/> DECK 02 <i/> STEREO</span>
                <span className={'ml-lamp '+(isPlaying?'ml-live':'')}><i/>{isPlaying?'PLAYING':track?'STOPPED':tape?'BLANK SIDE':'STANDBY'}</span>
                <CabinSoundToggle/>
            </div>
            <div className="ml-chassis">
                <div className="ml-readout">
                    <div className="ml-readout-line">{tape ? tape.title : 'CASSETTE TRANSPORT'}{tape && <span> / SIDE {side}</span>}</div>
                    <h2>{track?.title ?? (tape ? 'Blank side' : 'No tape loaded')}</h2>
                    {!track && <button className="ml-open-hint" onClick={()=>{if(tape){setInspected(tape.id);setFace(side);}setBox(true);}}>{tape?'Add your music':'Choose a cassette'} <span aria-hidden="true">→</span></button>}
                    {track && <span className="ml-track-number">TRACK {String(currentIndex+1).padStart(2,'0')} / {String(songs.length).padStart(2,'0')}</span>}
                </div>
                <div className="ml-keys" aria-label="Playback controls">
                    <button aria-label="Previous track" title="Previous track ([)" disabled={!track} onClick={player.prevTrack}><DeckGlyph name="prev"/></button>
                    <button aria-label={isPlaying?'Pause':'Play'} title={isPlaying?'Pause (Space)':'Play (Space)'} className="ml-play-key" disabled={!track} onClick={player.togglePlay}><DeckGlyph name={isPlaying?'pause':'play'}/></button>
                    <button aria-label="Next track" title="Next track (])" disabled={currentIndex<0||currentIndex>=songs.length-1} onClick={player.nextTrack}><DeckGlyph name="next"/></button>
                    <button aria-label="Eject tape" title="Eject tape" disabled={!tape} onClick={player.eject}><DeckGlyph name="eject"/></button>
                </div>
                <div className="ml-adjust">
                    <button className="ml-flip" aria-label={'Flip to side '+other} title={'Flip to side '+other+' (F)'} disabled={!tape} onClick={()=>player.setSide(other)}><DeckGlyph name="flip" size={14}/> SIDE {side}</button>
                    <label className="ml-volume"><DeckGlyph name="speaker" size={14}/><input aria-label="Volume" type="range" min="0" max="1" step=".01" value={player.volume} onChange={e=>player.setVolume(+e.target.value)}/></label>
                </div>
                <div className="ml-timeline"><span>{time(currentTime)}</span><input aria-label="Playback position" type="range" min="0" max={duration||1} step=".1" disabled={!duration} value={currentTime} onChange={e=>player.seekTo(+e.target.value)}/><span>{time(duration)}</span></div>
            </div>
            {(player.error || (library.notice&&!box)) && <div className="ml-alert" role="status"><span>{player.error||library.notice}</span>{!player.error&&<button aria-label="Dismiss notice" onClick={()=>library.setNotice('')}><DeckGlyph name="close" size={14}/></button>}</div>}
        </section>
        <MixtapeShelf open={box} onClose={()=>{setBox(false);library.setNotice('');}} opener={opener} library={library} selected={inspected} setSelected={setInspected} side={face} setSide={setFace} choose={choose}/>
    </div>;
}
