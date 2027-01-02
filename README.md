<div align="center">

<img src="public/mixtape-mark.svg" width="72" alt="Cassette icon">

# Milano Listening Room
**Guardians Music Player**

A little corner of the ship, a weathered Walkman, and two tapes waiting for your music.

</div>

<div align="center">

<img src="docs/screenshots/desktop.webp" width="960" alt="Milano listening room with the Walkman playing a personal cassette">

<em>Settle in at the desk. The tape is inside the deck and the cabin is rendered in real-time 3D.</em>

</div>

<table>
<tr>
<td width="35%"><img src="docs/screenshots/mobile.webp" width="320" alt="Mobile Walkman listening room"></td>
<td valign="middle"><strong>Same room, closer view.</strong><br><br>On a phone, the camera moves in on the Walkman and the physical controls stay within reach. Use the tape box to choose your music, even on devices where WebGL is unavailable.</td>
</tr>
</table>

## Your personal effects

- **The listening room.** A ringed planet through layered pressure glass, a scuffed enamel workbench, analog instruments, and Quill’s transit stub tucked beside the player.
- **A working cassette deck.** Press Play: the key latches, a small red **OPERATION** lamp comes on beside the headphone sockets, and the reels turn. Stop, and the deck settles.
- **The tape box.** Pick your own music, name your tapes, record Side A and Side B, and flip between them. Your collection stays in your browser.
- **A quiet cabin.** Optional original engine ambience and mechanical clicks, which duck under your music.
- **Made to be played.** Desktop and phone layouts, accessible playback controls, and keyboard shortcuts alongside the 3D scene.

<div align="center">

<img src="docs/screenshots/tape-box.webp" width="900" alt="Tape box opened with Side B selected and locally stored tracks">

<em>The tape box works in the static fallback too, with the same A/B sides and local files.</em>

</div>

## Come aboard

Use Node.js 22.18+ or 24.

```sh
npm ci
npm run dev
```

Open the local URL that Vite prints. Open **Tape box**, choose a cassette and side, then add audio files from your device. Insert the cassette and press play. Supported audio formats depend on the browser.

| Key | Action |
| --- | --- |
| Space | Play / pause |
| [ / ] | Previous / next track |
| F | Flip side |
| B | Open tape box |

The personal library uses IndexedDB; removing tracks or erasing a cassette leaves the original files untouched. Clearing the site's storage will remove its local collection. Browsers with unavailable storage can use session-only tapes. Music files are not uploaded, and the new distributable does not bundle recordings.

## Development

```sh
npm test
npm run build
```

For an optional browser smoke, install Python Playwright and its Chromium browser, then run `python tests/browser_smoke.py --dist dist`. It uses locally generated silent WAV fixtures to exercise the player without a music service. Use `--no-webgl` to exercise the fallback player, or `python tests/transport_events.py --dist dist` to verify keyboard focus and native audio events. Use `--screenshots path` to capture the desktop and mobile experience. With Pillow installed, `python tests/operation_lamp.py --dist dist` checks that the rendered lamp lights on playback and goes dark on native pause at both viewport sizes.

To regenerate the desktop and portrait fallback artwork, run `python tests/cabin_art.py --dist dist --output /tmp/milano-posters` with the same browser setup. This captures the actual WebGL scene without the HTML player on top and checks that a stopped deck stops issuing GPU draws.

Built with React, React Three Fiber, Three.js, Zustand and Vite. The cabin is real-time geometry with locally bundled material maps; the distant planetary view is an original static matte. On devices without WebGL, the room poster is a capture of that same geometry. The physical deck uses an adapted model; the virtual door, cassette carrier and button geometry are animated in the application.

## Credits

- [Walkman TPS-l2 (Sony)](https://sketchfab.com/3d-models/walkman-tps-l2-sony-f0d70216469940c697a5f36c2f6f4ffd) by [Ayrat282](https://sketchfab.com/Ayrat282), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Adapted for interactive transport and animation.
- [Venice Sunset](https://polyhaven.com/a/venice_sunset) HDRI by Greg Zaal, Poly Haven, CC0.
- Transport reference: [Sony TPS-L2 operating instructions](https://www.notice-facile.com/en/manual/2468716/sony%2Btps-l2) and [a photographed unit](https://www.butsuyoku.net/legend/tps-l2/en/). The barely visible motion of the case is a visual cue, not a measured hardware characteristic.
- Cabin geometry, markings, surface-response maps and non-musical audio effects created for this project. The planetary matte and enamel reference textures are original image-generated art, not film stills or external texture packs. The packed relief / roughness / exposed-metal maps can be regenerated with `python src/components/3d/cabin/make_plates.py` (Pillow and NumPy).

An unofficial fan project inspired by Guardians of the Galaxy. Not affiliated with Marvel, Disney or Sony. The collection is designed around audio files you supply and are authorized to use.
