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
