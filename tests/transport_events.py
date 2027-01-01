"""Browser contract for OS-driven audio events and keyboard focus.

Uses the same optional Playwright setup as browser_smoke.py:
    python tests/transport_events.py --dist dist [--chromium /path/to/chromium]
No audio leaves the browser; fixture WAVs are generated silence.
"""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright, expect

from browser_smoke import QuietHandler, silent_audio


def check(page, url, files):
    # Observe the real HTMLAudioElement without altering its implementation.
    page.add_init_script("""window.Audio = class extends window.Audio {
        constructor(...args) { super(...args); window.__deckAudio = this; }
    };""")
    page.goto(url, wait_until="domcontentloaded")
    button = lambda name: page.get_by_role("button", name=name, exact=True)
    button("Open tape box").click()
    with page.expect_file_chooser() as picker:
        button("Add tracks to side A").click()
    picker.value.set_files([str(path) for path in files])
    expect(button("Play Signal two")).to_be_visible(timeout=20000)
    page.keyboard.press("Escape")
    expect(button("Open tape box")).to_be_focused()

    # Letter shortcuts work with returned button focus; Space remains native.
    page.keyboard.press("b")
    expect(page.get_by_role("dialog")).to_be_visible()
    page.keyboard.press("Escape")
    button("Open tape box").press("Space")
    expect(page.get_by_role("dialog")).to_be_visible()
    page.keyboard.press("Escape")
    button("Open tape box").press("f")
    expect(button("Flip to side A")).to_be_visible()
    button("Open tape box").press("f")
    expect(button("Flip to side B")).to_be_visible()
    volume = page.get_by_role("slider", name="Volume", exact=True)
    volume.focus()
    page.keyboard.press("b")
    expect(page.get_by_role("dialog")).not_to_be_visible()

    button("Play").click()
    page.wait_for_function("window.__deckAudio.currentTime > 0.08")
    # These simulate a system headset/media UI operating on the native element.
    page.evaluate("window.__deckAudio.pause()")
    expect(button("Play")).to_be_enabled()
    page.evaluate("window.__deckAudio.play()")
    expect(button("Pause")).to_be_enabled()
    button("Next track").click()
    expect(page.get_by_role("heading", name="Signal two")).to_be_visible()
    page.wait_for_function("window.__deckAudio.currentTime > 0.08 && !window.__deckAudio.paused")
    # A delayed queued event is not proof the new source is physically paused.
    page.evaluate("window.__deckAudio.dispatchEvent(new Event('pause'))")
    expect(button("Pause")).to_be_enabled()
    page.evaluate("window.__deckAudio.pause()")
    expect(button("Play")).to_be_enabled()
    button("Eject tape").click()
    expect(button("Play")).to_be_disabled()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dist", type=Path, default=Path("dist"))
    parser.add_argument("--chromium", type=Path)
    args = parser.parse_args()
    if not (args.dist / "index.html").exists():
        parser.error("Build the player first.")
    handler = partial(QuietHandler, directory=str(args.dist.resolve()))
    with TemporaryDirectory() as temp, ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        files = [Path(temp) / "Signal one.wav", Path(temp) / "Signal two.wav"]
        for path in files:
            silent_audio(path)
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=str(args.chromium) if args.chromium else None,
                args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader",
                      "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"])
            try:
                check(browser.new_page(viewport={"width": 640, "height": 660}),
                      f"http://127.0.0.1:{server.server_port}/", files)
                print("PASS: focused shortcuts, native control activation, system pause/resume, stale-event guard.")
            finally:
                browser.close()
                server.shutdown()


if __name__ == "__main__":
    main()
