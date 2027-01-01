type Shape = 'tape' | 'box' | 'prev' | 'next' | 'play' | 'pause' | 'eject' | 'flip' | 'close' | 'speaker' | 'remove' | 'ship';
const paths: Record<Shape, React.ReactNode> = {
    tape: <><rect x="2.5" y="5" width="19" height="14" rx="2"/><rect x="5.5" y="8" width="13" height="5" rx="2.5"/><path d="m6 19 2-3h8l2 3M8 10.5h.4m7.2 0h.4"/></>,
    box: <><path d="m3 9 3-5h12l3 5v10H3zM3 9h18m-12 3h6"/></>,
    prev: <><path fill="currentColor" stroke="none" d="M17.5 5.5 8 12l9.5 6.5z"/><path d="M6 5.5v13"/></>,
    next: <><path fill="currentColor" stroke="none" d="m6.5 5.5 9.5 6.5-9.5 6.5z"/><path d="M18 5.5v13"/></>,
    play: <path fill="currentColor" stroke="none" d="m6 3.5 14 8.5-14 8.5z"/>,
    pause: <path fill="currentColor" stroke="none" d="M6 4h4v16H6zm8 0h4v16h-4z"/>,
    eject: <><path fill="currentColor" stroke="none" d="m12 5 8 9H4z"/><path d="M4 18h16"/></>,
    flip: <><path d="M3.5 9a8.5 8.5 0 0 1 14.2-3l2.3 2m0-4v4h-4M20.5 15a8.5 8.5 0 0 1-14.2 3l-2.3-2m0 4v-4h4"/></>,
    close: <path d="m6 6 12 12m0-12L6 18"/>,
    speaker: <><path d="M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/></>,
    remove: <path d="M5 6h14M9 6V4h6v2m-8 3 1 11h8l1-11"/>,
    ship: <path d="m2 17 8-4 2-10 2 10 8 4-7-1-3 5-3-5z"/>
};
export function DeckGlyph({name, size=20}: {name:Shape;size?:number}) {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>;
}
