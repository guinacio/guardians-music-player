import { useEffect, useRef, useState, type RefObject } from 'react';
import { sideTracks,usePlayerStore,type TapeSide } from '../../store/usePlayerStore';
import { type useTapeLibrary } from './library/useTapeLibrary';
import { DeckGlyph } from './DeckGlyph';

type Props = {
    open:boolean; onClose:()=>void; opener:RefObject<HTMLButtonElement>;
    library:ReturnType<typeof useTapeLibrary>; selected:string; setSelected:(v:string)=>void;
    side:TapeSide;setSide:(v:TapeSide)=>void;choose:(id:string,side:TapeSide)=>void;
};
export function MixtapeShelf({open,onClose,opener,library,selected,setSelected,side,setSide,choose}:Props) {
    const dialog = useRef<HTMLDialogElement>(null);
    const player = usePlayerStore();
    const tape = player.mixtapes.find(t=>t.id===selected)??player.mixtapes[0];
    const [renaming,setRenaming] = useState(false);
    const [draft,setDraft] = useState('');
    const [organizing,setOrganizing] = useState(false);
    const [erase,setErase] = useState(false);
    const tracks = sideTracks(tape,side);
    const busy = library.busy||library.mode==='opening';
    useEffect(()=>{
        const el=dialog.current;
        if(open && el && !el.open)el.showModal();
        else if(!open && el?.open)el.close();
    },[open]);
    useEffect(()=>{setRenaming(false);setErase(false);setOrganizing(false);},[selected,open]);
    if(!tape)return null;
    const insert=()=>{ player.loadMixtape(tape);player.setSide(side);onClose(); };
    return <dialog ref={dialog} className="ml-box" aria-labelledby="ml-box-name"
        onCancel={e=>{e.preventDefault();onClose();}}
        onClose={()=>{if(!dialog.current?.open)opener.current?.focus({preventScroll:true});}}
        onClick={e=>{if(e.target===dialog.current){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onClose();}}}>
        <div className="ml-lid">
            <span className="ml-card-id">M / 02 &nbsp; • &nbsp; PERSONAL EFFECTS</span>
            <button aria-label="Close tape box" title="Close tape box" onClick={onClose}><DeckGlyph name="close"/></button>
            <h2 id="ml-box-name">Tape box<span>.</span></h2>
            <p>Your files, on two home-recorded cassettes.</p>
        </div>
        <div className="ml-paper">
            <div className="ml-slots" aria-label="Choose cassette">
                {player.mixtapes.map((t,i)=><button key={t.id} className={'ml-slot ml-stock-'+i} aria-pressed={selected===t.id} onClick={()=>{setSelected(t.id);setSide(t.id===player.currentMixtape?.id?player.currentSide:'A');library.setNotice('');}}>
                    <span className="ml-mini-shell" aria-hidden="true"><i/><i/></span><span className="ml-slot-label">TAPE 0{i+1}<b>{t.title}</b></span>
                </button>)}
            </div>
            <div className="ml-title-line">
                {renaming ? <form className="ml-rename" onSubmit={e=>{e.preventDefault();if(draft.trim()){void library.rename(tape.id,draft);setRenaming(false);}}}>
                    <input autoFocus aria-label="Tape name" maxLength={40} value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setRenaming(false);}}}/>
                    <button disabled={!draft.trim()||busy}>Save</button><button type="button" onClick={()=>setRenaming(false)}>Cancel</button>
                </form> : <><h3>{tape.title}</h3><button className="ml-text-button" disabled={busy} aria-label="Rename tape" onClick={()=>{setDraft(tape.title);setRenaming(true);}}>Rename</button></>}
            </div>
            <div className="ml-sides" aria-label="Tape side">
                {(['A','B'] as const).map(s=><button key={s} aria-label={'Side '+s} aria-pressed={side===s} onClick={()=>{setSide(s);setErase(false);library.setNotice('');}}>SIDE {s}<span>{String(sideTracks(tape,s).length).padStart(2,'0')}</span></button>)}
                {tracks.length>1 && <button className="ml-order-toggle" aria-pressed={organizing} onClick={()=>setOrganizing(!organizing)}>{organizing?'Done':'Reorder'}</button>}
            </div>
            {tracks.length ? <ol className="ml-songs">{tracks.map((t,i)=><li key={t.id}>
                <span>{String(i+1).padStart(2,'0')}</span>
                <button className="ml-song" aria-label={'Play '+t.title} onClick={()=>{player.loadMixtape(tape);player.playTrack(t);}}>{t.title}</button>
                {organizing && <div className="ml-order-keys"><button disabled={busy||i===0} aria-label={'Move '+t.title+' earlier'} onClick={()=>void library.move(tape.id,t.id,-1)}>↑</button><button disabled={busy||i===tracks.length-1} aria-label={'Move '+t.title+' later'} onClick={()=>void library.move(tape.id,t.id,1)}>↓</button></div>}
                <button className="ml-delete-track" disabled={busy} aria-label={'Remove '+t.title} title="Remove track" onClick={()=>void library.remove(tape.id,t.id)}><DeckGlyph name="remove" size={15}/></button>
            </li>)}</ol> : <div className="ml-empty"><DeckGlyph name="tape" size={34}/><div><b>Side {side} is blank.</b><p>Add a song to start this side.</p></div></div>}
            <div className="ml-box-actions"><button className="ml-add" disabled={busy} aria-label={'Add tracks to side '+side} onClick={()=>choose(tape.id,side)}>＋ Add tracks</button><button className="ml-insert" onClick={insert}><DeckGlyph name="tape" size={16}/> Insert tape</button></div>
            <div className="ml-storage"><span><i/>{library.mode==='saved'?'DEVICE STORAGE':library.mode==='opening'?'OPENING STORAGE':'SESSION ONLY'}</span><p>{library.mode==='saved'?'Saved in this browser. Nothing uploaded.':library.mode==='opening'?'Opening your tape box…':'Not saved after you leave. Nothing uploaded.'}</p></div>
            <p className="ml-message" role="status">{library.notice}</p>
            {tape.tracks.length>0 && (erase?<div className="ml-erase-confirm"><span>Remove all tracks from both sides?</span><button disabled={busy} onClick={()=>{void library.erase(tape.id);setErase(false);}}>Yes, erase</button><button onClick={()=>setErase(false)}>Cancel</button></div>:<button className="ml-erase" disabled={busy} onClick={()=>setErase(true)}>Erase cassette…</button>)}
        </div>
    </dialog>;
}
