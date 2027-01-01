// Printed locally; no web font, image request, or random texture on each frame.
import { CanvasTexture, SRGBColorSpace } from 'three';

export function tapePaper(title: string, side: 'A' | 'B', color: string) {
    const cv = document.createElement('canvas');
    cv.width = 768; cv.height = 242;
    const c = cv.getContext('2d')!;
    const stock = c.createLinearGradient(0, 0, cv.width, cv.height);
    stock.addColorStop(0, '#c3ad83'); stock.addColorStop(.17, '#f0dfb4');
    stock.addColorStop(.76, '#e9d5a8'); stock.addColorStop(1, '#c6ad86');
    c.fillStyle = stock; c.fillRect(0, 0, 768, 242);
    let seed = side === 'A' ? 481 : 881;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for(let i = 0; i < 5700; i++) {
        c.fillStyle = random() > .54 ? 'rgba(60,32,11,.085)' : 'rgba(255,248,217,.20)';
        c.fillRect(random()*768, random()*242, random()*3+1, 1);
    }
    c.fillStyle = color; c.fillRect(0, 0, 768, 33); c.fillRect(0, 214, 768, 9);
    c.fillStyle = '#382b24'; c.fillRect(0, 36, 768, 3); c.fillRect(0, 229, 768, 3);
    c.fillStyle = '#443a30'; c.font = 'bold 20px monospace'; c.fillText('PERSONAL RECORDING', 21, 68);
    c.textAlign = 'right'; c.fillText('NR  •  TYPE I', 743, 68);
    c.textAlign = 'left'; c.fillStyle = '#2e2b29'; c.fillRect(22, 94, 79, 89);
    c.fillStyle = '#efe6ca'; c.font = 'bold 70px sans-serif'; c.fillText(side, 35, 166);
    c.strokeStyle = '#a18b6e'; c.lineWidth = 1.8;
    for(const y of [124, 173, 194]) { c.beginPath(); c.moveTo(116,y); c.lineTo(744,y); c.stroke(); }
    c.save(); c.translate(127,166); c.rotate(-.026);
    c.fillStyle = side === 'A' ? '#613624' : '#233c4b';
    c.font = 'italic bold 57px Georgia, serif'; c.fillText(title, 0, 0, 610); c.restore();
    c.strokeStyle = '#a38961'; c.lineWidth = 2; c.strokeRect(3, 3, 762, 236);
    const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
    return tex;
}
