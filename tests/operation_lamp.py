"""Real browser, silent local file, rendered Walkman: idle -> playing -> stopped.
Optional Pillow/Playwright test. Run after building. The red-light assertion uses
screenshots of the central deck, not store state, renderer internals, or DOM flags.
"""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from PIL import Image
from playwright.sync_api import expect, sync_playwright
from browser_smoke import QuietHandler, silent_audio


def lamp_mask(im):
    # Crop out both the player overlay and the decorative objects on the worktop.
    w, h = im.size
    box = (int(w * .51), int(h * .20), int(w * .70), int(h * .46))
    rgb = im.crop(box).convert('RGB')
    return {(x + box[0], y + box[1]) for y in range(rgb.height) for x in range(rgb.width)
            if (lambda c: c[0] > 155 and c[0] > c[1]*1.85 and c[0] > c[2]*1.65)(rgb.getpixel((x, y)))}


def check(browser, url, wav, label, options, shots):
    page=browser.new_page(**options)
    errors=[]
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.add_init_script("window.Audio=class extends window.Audio {constructor(...a){super(...a);window.deckAudio=this;}}")
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function("""Array.from(document.querySelectorAll('canvas')).some(c=>
        c.closest('div[style*="opacity: 1"]'))""", timeout=90000)
    button=lambda n:page.get_by_role('button',name=n,exact=True)
    button('Open tape box').click()
    with page.expect_file_chooser() as chosen:
        button('Add tracks to side A').click()
    chosen.value.set_files(str(wav))
    expect(button('Play Silent proof')).to_be_visible(timeout=25000)
    button('Close tape box').click()
    frames=lambda n:page.evaluate('(n)=>new Promise(r=>{const f=()=>--n?requestAnimationFrame(f):r();requestAnimationFrame(f)})',n)
    frames(19)
    def capture(name):
        img=page.screenshot(timeout=60000, path=str(shots/(label+'-'+name+'.png')) if shots else None)
        return Image.open(BytesIO(img)).convert('RGB')
    idle=capture('ready'); button('Play').click()
    page.wait_for_function("window.deckAudio.currentTime>.1 && !window.deckAudio.paused")
    frames(5)
    playing=capture('playing')
    page.evaluate('window.deckAudio.pause()'); expect(button('Play')).to_be_enabled()
    frames(5)
    stopped=capture('stopped')
    lit=lamp_mask(playing)-lamp_mask(idle)-lamp_mask(stopped)
    assert len(lit)>=2, f'{label}: no red lamp at play: {len(lit)} pixels'
    # A real lens is localized. Identify its densest neighbourhood rather than
    # unrelated tiny paint edges revealed when the mechanism shifts.
    peak=max(lit,key=lambda p: sum(abs(p[0]-q[0])<7 and abs(p[1]-q[1])<5 for q in lit))
    cluster=[q for q in lit if abs(peak[0]-q[0])<7 and abs(peak[1]-q[1])<5]
    assert len(cluster)>=2
    print(f'{label}: red operation light switched on/off at {peak}, {len(cluster)} new red pixels; native pause stopped audio.',flush=True)
    assert not errors,errors
    page.close()

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--dist',type=Path,default=Path('dist'));p.add_argument('--chromium',type=Path);p.add_argument('--screenshots',type=Path)
    a=p.parse_args()
    if a.screenshots:a.screenshots.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as t, ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=str(a.dist.resolve()))) as srv, sync_playwright() as pw:
        Thread(target=srv.serve_forever,daemon=True).start()
        wav=Path(t)/'Silent proof.wav';silent_audio(wav)
        b=pw.chromium.launch(executable_path=str(a.chromium) if a.chromium else None,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
        try:
            for name,opts in [('mobile',dict(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)),('desktop',dict(viewport=dict(width=1080,height=720)))]:
                check(b,f'http://127.0.0.1:{srv.server_port}/',wav,name,opts,a.screenshots)
        finally:b.close();srv.shutdown()
