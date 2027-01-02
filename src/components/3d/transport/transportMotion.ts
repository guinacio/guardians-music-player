// A little stage exaggeration, not a model of measured TPS-L2 vibration.
// The casing barely rocks at the feet. No displacement of the room or camera.
export function caseRock(phase: number, engagement: number): number {
    return engagement * (.0019 * Math.sin(phase) + .00038 * Math.sin(phase * 2.07));
}
