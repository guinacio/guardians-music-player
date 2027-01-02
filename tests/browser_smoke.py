"""Optional end-to-end player smoke using silent, generated WAV test fixtures.
Run after npm run build: python tests/browser_smoke.py --dist dist
Requires Python Playwright and a Chromium installation. Pass --chromium for
a system/portable executable. No external songs or accounts are involved.
"""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.parse import urlparse
import wave

from playwright.sync_api import sync_playwright, expect


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def silent_audio(path: Path):
    with wave.open(str(path), "wb") as handle:
        handle.setparams((1, 2, 8000, 120 * 8000, "NONE", "not compressed"))
        handle.writeframes(bytes(2 * 120 * 8000))


def exercise(browser, url, files, label, device, screenshots, webgl=True):
    page = browser.new_page(**device)
    errors, remote = [], []
    page.on("pageerror", lambda event: errors.append(str(event)))
    local = urlparse(url).netloc
    page.on("request", lambda request: remote.append(request.url)
            if urlparse(request.url).scheme in ("http", "https")
            and urlparse(request.url).netloc != local else None)
    try:
        page.goto(url, wait_until="domcontentloaded")
        if webgl:
            page.locator("canvas").first.wait_for(timeout=30000)
            page.wait_for_function("""Array.from(document.querySelectorAll('canvas')).some(canvas =>
                canvas.closest('div[style*="opacity: 1"]'))""", timeout=90000)
        else:
            page.locator(".milano-stage-poster img").wait_for(timeout=30000)
        print(f"{label}: display ready", flush=True)
        play = page.get_by_role("button", name="Play", exact=True)
        expect(play).to_be_disabled()
        ambience = page.get_by_role("button", name="Cabin ambience and mechanical sound effects", exact=True)
        expect(ambience).to_have_attribute("aria-pressed", "false")
        ambience.click()
        expect(ambience).to_have_attribute("aria-pressed", "true", timeout=10000)
        ambience.click()
        expect(ambience).to_have_attribute("aria-pressed", "false")
        page.get_by_role("button", name="Open tape box", exact=True).click()
        with page.expect_file_chooser() as chosen:
            page.get_by_role("button", name="Add tracks to side A", exact=True).click()
        chosen.value.set_files([str(path) for path in files[:2]])
        expect(page.get_by_role("button", name="Play Distant Signal", exact=True)).to_be_visible(timeout=20000)
        insert = page.get_by_role("button", name="Insert tape", exact=True)
        if insert.count() and insert.first.is_visible():
            insert.first.click()
        close = page.get_by_role("button", name="Close tape box", exact=True)
        if close.count() and close.first.is_visible():
            close.first.click()
        expect(play).to_be_enabled(timeout=20000)
        play.click()
        progress = page.get_by_role("slider", name="Playback position", exact=True)
        page.wait_for_function(
            "document.querySelector('[aria-label=\"Playback position\"]').valueAsNumber > 0.2",
            timeout=30000,
        )
        expect(page.get_by_role("button", name="Pause", exact=True)).to_be_enabled()
        page.get_by_role("button", name="Pause", exact=True).click()
        page.get_by_role("button", name="Next track", exact=True).click()
        expect(page.get_by_text("Homeward Drift", exact=True).first).to_be_visible()
        expect(play).to_be_enabled()
        play.click()
        page.wait_for_function(
            "document.querySelector('[aria-label=\"Playback position\"]').valueAsNumber > 0.2",
            timeout=30000,
        )
        if screenshots:
            page.wait_for_timeout(1000)
            page.screenshot(path=str(screenshots / (label + ".png")), timeout=60000)
        expect(progress).to_be_enabled()
        pause = page.get_by_role("button", name="Pause", exact=True)
        if pause.count():
            pause.click()
        print(f"{label}: first-side playback tested", flush=True)
        page.get_by_role("button", name="Open tape box", exact=True).click()
        page.get_by_role("button", name="Side B", exact=True).click()
        with page.expect_file_chooser() as chosen:
            page.get_by_role("button", name="Add tracks to side B", exact=True).click()
        chosen.value.set_files(str(files[2]))
        expect(page.get_by_role("button", name="Play Signal Beyond", exact=True)).to_be_visible(timeout=20000)
        if screenshots:
            page.screenshot(path=str(screenshots / (label + "-tape-box.png")), timeout=60000)
        page.get_by_role("button", name="Close tape box", exact=True).click()
        page.get_by_role("button", name="Flip to side B", exact=True).click()
        expect(page.get_by_text("Signal Beyond", exact=True).first).to_be_visible()
        play.click()
        page.wait_for_function(
            "document.querySelector('[aria-label=\"Playback position\"]').valueAsNumber > 0.2",
            timeout=30000,
        )
        page.get_by_role("button", name="Eject tape", exact=True).click()
        expect(play).to_be_disabled()
        page.reload(wait_until="domcontentloaded")
        page.get_by_role("button", name="Open tape box", exact=True).click()
        page.get_by_role("button", name="Side B", exact=True).click()
        expect(page.get_by_role("button", name="Play Signal Beyond", exact=True)).to_be_visible(timeout=20000)
        page.get_by_role("button", name="Insert tape", exact=True).click()
        expect(play).to_be_enabled()
        play.click()
        page.wait_for_function(
            "document.querySelector('[aria-label=\"Playback position\"]').valueAsNumber > 0.2",
            timeout=30000,
        )
        assert not errors, errors
        assert not remote, f"Unexpected external requests: {remote}"
        print(f"{label}: local audio import, transport, track change, side flip, eject, persistent playback and no remote requests PASS", flush=True)
    finally:
        page.close()


def main():
    parser = ArgumentParser()
    parser.add_argument("--dist", type=Path, default=Path("dist"))
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--screenshots", type=Path)
    parser.add_argument("--no-webgl", action="store_true", help="Exercise the same player using the static cabin fallback.")
    args = parser.parse_args()
    if not (args.dist / "index.html").is_file():
        parser.error("Build the player before running this test.")
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    handler = partial(QuietHandler, directory=str(args.dist.resolve()))
    with TemporaryDirectory() as temp, ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        files = [Path(temp) / "Distant Signal.wav", Path(temp) / "Homeward Drift.wav", Path(temp) / "Signal Beyond.wav"]
        for path in files:
            silent_audio(path)
        url = f"http://127.0.0.1:{server.server_port}/"
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(
                    executable_path=str(args.chromium) if args.chromium else None,
                    args=["--disable-webgl"] if args.no_webgl else ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
                )
                try:
                    exercise(browser, url, files, "desktop", {"viewport": {"width": 1440, "height": 900}}, args.screenshots, not args.no_webgl)
                    exercise(browser, url, files, "mobile", {
                        "viewport": {"width": 390, "height": 844}, "is_mobile": True,
                        "has_touch": True, "device_scale_factor": 1,
                    }, args.screenshots, not args.no_webgl)
                finally:
                    browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
