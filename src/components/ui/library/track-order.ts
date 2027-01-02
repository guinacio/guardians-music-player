import type { Track } from '../../../store/usePlayerStore';

// Swap only with the adjacent track on this face: side B retains its own order.
export function moveOnSide(tracks: Track[], id: string, step: -1 | 1): Track[] {
    const index = tracks.findIndex(track => track.id === id);
    if (index === -1) return tracks;
    const side = tracks[index].side ?? 'A';
    let adjacent = index + step;
    while (adjacent >= 0 && adjacent < tracks.length && (tracks[adjacent].side ?? 'A') !== side) adjacent += step;
    if (adjacent < 0 || adjacent >= tracks.length) return tracks;
    const next = tracks.slice();
    [next[index], next[adjacent]] = [next[adjacent], next[index]];
    return next;
}
