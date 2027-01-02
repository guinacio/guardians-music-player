"""Rebuild poster assets from the actual idle WebGL scene, never from mockups.
Optional: Pillow and Playwright Chromium. Example after npm run build:
python tests/cabin_art.py --chromium /usr/bin/chromium --output /tmp/cabin
Copy the inspected cabin-*.webp into public/milano and rebuild to publish.
"""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from threading import Thread
from PIL import Image, ImageStat
from playwright.sync_api import sync_playwright
from browser_smoke import QuietHandler


def capture(browser, url, name, size, output):
    page = browser.new_page(viewport=size, device_scale_factor=1)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    # Count actual GPU submissions, not RAFs or internal app state.
    page.add_init_script("""window.mDraws=0;window.mDrawAt=0;
      for(const type of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
        if(!type)continue;
        for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
          const original=type.prototype[name];
          if(original)type.prototype[name]=function(...args){window.mDraws++;window.mDrawAt=performance.now();return original.apply(this,args);};
        }
      }""")
    try:
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_function("""Array.from(document.querySelectorAll('canvas')).some(c=>
            c.closest('div[style*="opacity: 1"]'))""", timeout=120000)
        page.wait_for_function("window.mDraws > 30 && performance.now()-window.mDrawAt > 1500", timeout=120000)
        start=page.evaluate("mDraws")
        page.wait_for_timeout(300)
        assert page.evaluate("mDraws") == start, f"{name}: scene drew while settled"
        page.screenshot(path=str(output/(name+"-empty.png")),timeout=90000)
        # Keep normal camera, renderer, assets, resolution and CSS. Hide UI siblings
        # to make a poster that will sit behind the very same accessible player UI.
        page.evaluate("""()=>{for(const n of document.querySelector('#root').children){
          if(!n.querySelector('canvas') && n.tagName!=='CANVAS')n.style.visibility='hidden';}}""")
        # The CSS vignette also covers the fallback. Bake only the scene here.
        page.add_style_tag(content="#root::after { visibility: hidden !important }")
        image=Image.open(BytesIO(page.screenshot(timeout=90000))).convert("RGB")
        assert min(ImageStat.Stat(image).stddev)>12, f"{name}: empty WebGL frame"
        image.save(output/("cabin-"+name+".webp"),quality=92,method=6)
        assert not errors, errors
        print(f"{name}: actual framebuffer {image.size}, reached idle with no additional draws; poster saved.",flush=True)
    finally:
        page.close()


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--dist",type=Path,default=Path("dist"))
    parser.add_argument("--chromium",type=Path)
    parser.add_argument("--output",type=Path,required=True)
    args=parser.parse_args()
    if not (args.dist/"index.html").is_file():parser.error("Build the player first.")
    args.output.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=str(args.dist.resolve()))) as srv, sync_playwright() as pw:
        Thread(target=srv.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=str(args.chromium) if args.chromium else None,
            args=["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
        try:
            for name,(w,h) in [("desktop",(1440,900)),("mobile",(390,844))]:
                capture(browser,f"http://127.0.0.1:{srv.server_port}/",name,dict(width=w,height=h),args.output)
        finally:
            browser.close()
            srv.shutdown()


if __name__=="__main__":
    main()
