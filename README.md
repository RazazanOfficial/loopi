<div align="center">
  <img src="./public/assets/tape.svg" width="116" alt="Loopi, a cassette wearing headphones">
  <h1>Loopi</h1>
  <p><strong>Listen. Type. Repeat.</strong></p>
  <p>
    <a href="./LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-15805c?style=flat-square"></a>
    <a href="https://github.com/RazazanOfficial/loopi/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/RazazanOfficial/loopi?style=flat-square&amp;color=ffb833"></a>
    <img alt="Last commit" src="https://img.shields.io/github/last-commit/RazazanOfficial/loopi?style=flat-square&amp;color=7355d6">
    <img alt="README badge loads" src="https://hits.sh/github.com/RazazanOfficial/loopi.svg?label=README%20hits&amp;color=2871d9&amp;style=flat-square">
  </p>
  <a href="https://razazanofficial.github.io/loopi/"><img alt="Loopi demo on GitHub Pages" src="https://img.shields.io/badge/▶_Open_demo-ff612b?style=for-the-badge"></a>
  <br>
  <sub>The demo link goes live after the first Pages deployment.</sub>
</div>

<br>

Ever dragged a video back five seconds, only to land halfway through the word you missed?

Loopi lets you replay a single line with a little breathing room before it starts. Listen again, type what you heard, then let the video carry on. You can also follow along without typing a thing.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/dark.png">
  <img src="./docs/light.png" alt="Loopi home screen with the YouTube link field, five practice modes and four sample videos" width="100%">
</picture>

## Pick a way to practice

| If you want to… | Try | What you see |
| --- | --- | --- |
| Warm up your fingers | **Type** | The whole line, with feedback on each keystroke |
| Test your ear | **Write** | Dots that give away the length of each word |
| Work on word order | **Arrange** | Shuffled words you can drag, tap or select with keys |
| Catch the bits you missed | **Fill** | A few gaps that lock as you get them right |
| Take a break | **Watch** | The current line between the previous and next ones |

**A good first round** · Pick a sample, start in Watch and switch to Write when you hear a tricky line. Set **Line end** to **Repeat** to hear it again while you type.

> [!TIP]
> If the words show up half a second before you hear them, try **+0.5 s** in the timing control. Live performances sometimes drift away from the studio recording.

## Run locally

Use Node.js 24 and npm. From the project folder, run

```sh
npm ci
npm run dev
```

Open the local address Vite prints. The app runs in the browser with no account or API key.

<details>
<summary><strong>Which videos work?</strong></summary>

YouTube playback needs an internet connection and a video that allows embedding. The embedded player doesn't give Loopi access to its caption text. Seeing a CC button alone doesn't guarantee a scored exercise.

Loopi checks for bundled captions, then compares timed versions from [LRCLIB](https://lrclib.net/) and [Lastwave Lyrics](https://clashgram.org/). Choose **Captions** to try another version at the current video time. Switching versions resets the score because the lines can differ. A live take or a remix can have different timing. You can also pair your own media with a timed SRT, VTT, LRC or TXT file under **Import files**.

To include a caption track you have permission to share, add `src/captions/VIDEO_ID.vtt` before building. Use the video's 11-character ID as the filename.

</details>

<details>
<summary><strong>Where does my progress go?</strong></summary>

Settings and completed guides live in local storage. Recent practice uses IndexedDB and keeps up to 20 entries in this browser. Clearing site data clears that history.

YouTube handles video playback. Link lookup can send the video URL to Noembed or YouTube and track details to LRCLIB and Lastwave Lyrics. Lastwave can also receive the video ID. The README counter records image requests, not users of the app.

</details>

<details>
<summary><strong>Build and test</strong></summary>

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Vitest covers the exercise logic. Playwright runs the built app in Chromium with a controlled video clock and sample responses so the tests don't depend on a particular video staying online.

Use `npm run preview` to check the static build in `dist/`.

</details>

<details>
<summary><strong>Sounds, fonts and credits</strong></summary>

The six effects in `src/audio/` come from [Kenney's Interface Sounds](https://opengameart.org/content/interface-sounds) (CC0). Vite embeds them in JavaScript so typing doesn't trigger separate audio downloads.

Optional WAV files in `local-audio/` override matching filenames at build time. Git ignores this folder. Build from a clean checkout before publishing to use only the CC0 sounds.

The eight typefaces ship through [Fontsource](https://fontsource.org/). The build includes their license texts in `dist/LICENSES.txt` and JavaScript package notices in `dist/DEPENDENCIES.md`. Icons by [Lucide](https://lucide.dev/).

</details>

## License

Loopi's code is available under the [MIT license](./LICENSE). Videos, lyrics and captions belong to their respective rights holders.
