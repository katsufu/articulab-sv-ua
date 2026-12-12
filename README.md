# ArticuLab 🗣️

An interactive mouth cross-section guide for learning **Swedish** 🇸🇪 and **Ukrainian** 🇺🇦 pronunciation in the browser.

![ArticuLab showing the Swedish sj-sound compared with tj](docs/preview.png)

## Why I made this

Reading pronunciation guides for Swedish or Ukrainian usually leaves you guessing what is actually happening inside your mouth. Descriptions like "push your lips inward for `u`, outward for `y`" or "lift the middle of your tongue for `ть` while keeping the tip on your teeth" are hard to picture until you see them move—and static diagrams don't show how your tongue transitions between sounds in real words like *stjärna* or *щастя*.

I built ArticuLab as a small static web app (hosted on GitHub Pages, no backend required) to make those hidden movements obvious without drowning learners in linguistics terminology.

## What's inside

- **All 80 sounds, organized by spelling first** — Covers 41 Swedish sounds (long/short vowels, `sj`/`tj`, `ng`, rolled `r`, and `rt`/`rd`/`rn`/`rs`/`rl` blends) and 39 Ukrainian sounds (all 6 vowels, `г`/`ґ`/`х`, `в` allophones, affricates, and hard/soft palatalized pairs). IPA is shown alongside the spelling as a secondary reference.
- **Side-by-side comparison** — Toggle a blue dashed overlay to compare confusable sounds directly on top of each other (e.g. `sj` vs. `tj`, `y` vs. `u`, `г` vs. `ґ`, hard `т` vs. soft `ть`), paired with a front-view lip diagram.
- **Native recordings & waveform scrubbing** — Play CC-licensed native word recordings at normal or slow speed, or click anywhere on the waveform to freeze the mouth at that sound.
- **🎙️ Local voice recorder** — Record yourself in the browser and play **Model → Mine** back-to-back to compare. Audio stays completely local in your browser and is never uploaded.
- **Words & Flow** — Step through tricky consonant clusters (*västkustskt*, *sjuksköterska*, *щастя*, *бджола*, *здоров'я*) or chain your own letters together to watch coarticulation.
- **👂 Ear Quiz** — Audio-first minimal-pair quiz that hides the mouth diagram until you answer, then reveals the difference with the comparison overlay.
- **4 interface languages** — English (default), Japanese (`日本語`), Ukrainian (`Українська`), and Swedish (`Svenska`).

## How the diagram & audio work

Earlier prototypes using rough hand-drawn SVG polygons looked unnatural and didn't keep the tongue aligned with the palate. In this version:

1. **Anatomical base + constrained spline** — The fixed head, teeth, and upper vocal-tract boundary are extracted from a sagittal reference diagram (`scripts/extract_anatomy.py`). The tongue contour is solved with a centripetal Catmull-Rom spline clamped against the upper wall so it makes clean contact for stops/fricatives without ever clipping through the palate or teeth. `node scripts/verify_constraints.mjs` verifies zero penetration and correct nasal/oral velum state across all 80 sounds.
2. **Static audio & timing** — Native recordings from Wikimedia Commons and Lingua Libre are normalized into `public/audio/` with precomputed waveform envelopes and phoneme timing boundaries (`public/audio/alignments.json`), so playback and scrubbing work smoothly on static hosting.

## Running locally

```bash
npm install
npm run dev
```

Build for production and run the geometry check:

```bash
npm run build
node scripts/verify_constraints.mjs
```

### Optional offline data scripts

The repo also includes the scripts I used to prepare assets and experiment with higher-resolution alignment:

- `scripts/extract_anatomy.py` — Extracts Bezier geometry and the upper wall curve from the reference SVG.
- `scripts/fetch_all_inventory_audio.py` & `scripts/process_audio_local.py` — Fetches and normalizes CC-licensed native audio into `public/audio/`.
- `scripts/run_webmaus_align.py` & `scripts/refine_alignments_local.py` — Generates word-level phoneme timing for waveform sync.
- `scripts/generate_tts_batch.py` — Optional single-speaker neural TTS generator (Azure AI Speech SSML / ElevenLabs, requires your own API key).
- `notebooks/articulab_mfa_sparc_pipeline.ipynb` — Google Colab notebook for running Montreal Forced Aligner + SPARC 50Hz articulatory inversion if you want to drop in `public/audio/sparc_tracks.json`.

## Credits & Licenses

- **Vocal tract cross-section base**: Adapted from [Places_of_articulation.svg](https://commons.wikimedia.org/wiki/File:Places_of_articulation.svg) by Rohieb (after Minifie et al., 1973 / Catford, 1977), Wikimedia Commons, licensed under CC BY-SA 3.0.
- **Native pronunciation audio**: Contributors on Wikimedia Commons and Lingua Libre (CC BY / CC BY-SA / CC0). Individual speaker credits and source links are stored in `public/audio/manifest.json` and displayed beneath the audio player.
