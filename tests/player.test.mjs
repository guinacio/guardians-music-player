import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { usePlayerStore } from '../src/store/usePlayerStore.ts';
const state = () => usePlayerStore.getState();
const tracks = [
    { id: 'a', title: 'A', artist: '', duration: 0, url: '/a.wav' },
    { id: 'b', title: 'B', artist: '', duration: 0, url: '/b.wav' }
];
beforeEach(() => {
    state().eject();
    state().replaceTracks('1', []);
    state().replaceTracks('2', []);
    state().eject();
});
test('no tape or blank tape cannot play', () => {
    state().play();
    assert.equal(state().isPlaying, false);
    state().loadMixtape(state().mixtapes[0]);
    state().togglePlay();
    assert.equal(state().isPlaying, false);
});
test('loading a tape starts stopped and selecting the same tape preserves position', () => {
    state().replaceTracks('1', tracks);
    state().play();
    state().setProgress(14, 100);
    state().loadMixtape(state().mixtapes[0]);
    assert.equal(state().currentTime, 14);
    assert.equal(state().isPlaying, true);
    state().loadMixtape(state().mixtapes[1]);
    assert.equal(state().currentTrack, null);
    assert.equal(state().isPlaying, false);
    assert.equal(state().currentTime, 0);
});
test('end of a track advances but the final track stops and rewinds', () => {
    state().replaceTracks('1', tracks);
    state().play();
    state().finishTrack();
    assert.equal(state().currentTrack.id, 'b');
    assert.equal(state().isPlaying, true);
    state().setProgress(100, 100);
    state().finishTrack();
    assert.equal(state().isPlaying, false);
    assert.equal(state().seekRequest, 0);
});
test('seek and volume reject nonfinite values and clamp bounds', () => {
    state().replaceTracks('1', tracks);
    state().setProgress(NaN, Infinity);
    assert.equal(state().duration, 0);
    assert.equal(state().currentTime, 0);
    state().seekTo(4);
    assert.equal(state().seekRequest, null);
    state().setProgress(4, 10);
    state().seekTo(20);
    assert.equal(state().seekRequest, 10);
    state().seekTo(-1);
    assert.equal(state().seekRequest, 0);
    state().setVolume(8);
    assert.equal(state().volume, 1);
});
test('eject clears transport but preserves the collection', () => {
    state().replaceTracks('1', tracks);
    state().play();
    state().setProgress(5, 10);
    state().seekTo(2);
    state().eject();
    assert.equal(state().currentTrack, null);
    assert.equal(state().isPlaying, false);
    assert.equal(state().seekRequest, null);
    assert.deepEqual(state().mixtapes[0].tracks, tracks);
});
test('a playback failure stops the tape and permits retry', () => {
    state().replaceTracks('1', tracks);
    state().play();
    state().failPlayback('test error');
    assert.equal(state().isPlaying, false);
    assert.equal(state().error, 'test error');
    state().play();
    assert.equal(state().error, null);
});
test('a side stops at its last track; flipping selects the other side without autoplay', () => {
    state().replaceTracks('1', [tracks[0], { ...tracks[1], side: 'B' }]);
    state().play();
    state().nextTrack();
    assert.equal(state().currentTrack.id, 'a');
    state().setProgress(10, 10);
    state().finishTrack();
    assert.equal(state().isPlaying, false);
    assert.equal(state().seekRequest, 0);
    state().setSide('B');
    assert.equal(state().currentTrack.id, 'b');
    assert.equal(state().seekRequest, null);
    assert.equal(state().currentTime, 0);
    assert.equal(state().isPlaying, false);
    state().playTrack(tracks[0]);
    assert.equal(state().currentSide, 'A');
    assert.equal(state().isPlaying, true);
});
test('rename and append preserve live playback and timeline', () => {
    state().replaceTracks('1', [tracks[0]]);
    state().play(); state().setProgress(7, 14);
    state().updateTape({ ...state().mixtapes[0], title: 'After hours', tracks });
    assert.equal(state().currentMixtape.title, 'After hours');
    assert.equal(state().currentTrack.id, 'a');
    assert.equal(state().currentTime, 7);
    assert.equal(state().isPlaying, true);
});
test('deleting the active track selects a replacement stopped; erasing preserves the shell', () => {
    state().replaceTracks('1', tracks);
    state().play();
    state().updateTape({ ...state().mixtapes[0], tracks:[tracks[0]] });
    assert.equal(state().isPlaying, true);
    state().updateTape({ ...state().mixtapes[0], tracks:[tracks[1]] });
    assert.equal(state().isPlaying, false);
    assert.equal(state().currentTrack.id, 'b');
    state().updateTape({ ...state().mixtapes[0], tracks:[] });
    assert.equal(state().currentTrack, null);
    assert.equal(state().currentMixtape.id, '1');
    assert.equal(state().mixtapes.length, 2);
});
test('hydration never autoloads; first import seats the correct side without autoplay', () => {
    const tape = { ...state().mixtapes[1], tracks:[{ ...tracks[0], side:'B' }] };
    state().updateTape(tape);
    assert.equal(state().currentMixtape, null);
    state().updateTape(tape,true);
    assert.equal(state().currentSide, 'B');
    assert.equal(state().isPlaying, false);
    state().setSide('A');
    assert.equal(state().currentTrack, null);
});

test('mixtape order edits move only within the selected side', async () => {
    const { moveOnSide } = await import('../src/components/ui/library/track-order.ts');
    const input = [tracks[0], { ...tracks[0], id:'b1', side:'B' }, tracks[1],
        { ...tracks[0], id:'b2', side:'B' }];
    assert.deepEqual(moveOnSide(input,'a',1).map(t=>t.id), ['b','b1','a','b2']);
    assert.deepEqual(moveOnSide(input,'b2',-1).map(t=>t.id), ['a','b2','b','b1']);
    assert.equal(moveOnSide(input,'a',-1), input);
    assert.equal(moveOnSide(input,'absent',1), input);
});
test('motor follows confirmed playback only; waiting, stop, source change, errors and eject clear it', () => {
    state().replaceTracks('1', tracks);
    state().play();
    assert.equal(state().motorRunning, false);
    state().setMotorRunning('/stale.wav', true);
    assert.equal(state().motorRunning, false);
    state().setMotorRunning('/a.wav', true);
    assert.equal(state().motorRunning, true);
    state().setMotorRunning('/a.wav', false); // buffering does not cancel requested play
    assert.equal(state().isPlaying, true);
    assert.equal(state().motorRunning, false);
    state().setMotorRunning('/a.wav', true);
    state().nextTrack();
    assert.equal(state().motorRunning, false);
    state().setMotorRunning('/a.wav', true);
    assert.equal(state().motorRunning, false);
    state().setMotorRunning('/b.wav', true);
    state().finishTrack();
    assert.equal(state().motorRunning, false);
    state().setMotorRunning('/b.wav', true); // stale notification when stopped
    assert.equal(state().motorRunning, false);
    state().play(); state().setMotorRunning('/b.wav', true);
    state().failPlayback('decoder error');
    assert.equal(state().motorRunning, false);
    state().play(); state().setMotorRunning('/b.wav', true);
    state().eject();
    assert.equal(state().motorRunning, false);
});
test('motor movement stays sub-degree and comes exactly to rest', async () => {
    const { caseRock } = await import('../src/components/3d/transport/transportMotion.ts');
    const phases = Array.from({length: 512}, (_, i) => i/16);
    const peak = Math.max(...phases.map(t => Math.abs(caseRock(t, 1))));
    assert.ok(peak > .001 && peak < .0024); // less than 0.14 degrees
    for (const t of phases) assert.ok(caseRock(t, 0) === 0);
});
