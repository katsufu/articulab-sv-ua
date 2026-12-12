"""
ArticuLab Unified-Speaker Neural TTS Batch Generator (Official APIs only).
Supports:
  1. Microsoft Azure AI Speech (Official REST API + SSML <phoneme alphabet="ipa">)
     - Swedish:   sv-SE-SofieNeural / sv-SE-MattiasNeural
     - Ukrainian: uk-UA-PolinaNeural / uk-UA-OstapNeural
  2. ElevenLabs (Official REST API, eleven_multilingual_v2)

Usage:
  # Preview all targets & generated SSML without spending API credits:
  python scripts/generate_tts_batch.py --provider azure --dry-run

  # Generate unified-speaker 24kHz WAVs with Azure AI Speech:
  $env:AZURE_SPEECH_KEY="..."
  $env:AZURE_SPEECH_REGION="westeurope"
  python scripts/generate_tts_batch.py --provider azure --lang all

  # Generate unified-speaker audio with ElevenLabs:
  $env:ELEVENLABS_API_KEY="..."
  python scripts/generate_tts_batch.py --provider elevenlabs --voice-sv <VOICE_ID> --voice-uk <VOICE_ID>

After generation, run:
  python scripts/process_audio_local.py
to peak-normalize, export 16kHz WAVs (for MFA/SPARC), and update public/audio/manifest.json.
"""
import argparse
import json
import os
import re
import time
import urllib.request
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
INVENTORY_TS = ROOT / "src" / "data" / "phonemeInventory.ts"
OUT_DIR = ROOT / "assets" / "audio_tts"


def load_targets_from_inventory() -> list[dict]:
    """Parse all phoneme example words and complex cluster presets from phonemeInventory.ts."""
    src = INVENTORY_TS.read_text(encoding="utf-8")
    targets: list[dict] = []

    # Match FullPhonemeSpec entries
    spec_pat = re.compile(
        r"id:\s*'([^']+)'[\s\S]*?lang:\s*'(sv|uk)'[\s\S]*?ipa:\s*'([^']+)'[\s\S]*?"
        r"exampleWord:\s*'([^']+)'[\s\S]*?exampleIpa:\s*'([^']+)'",
        re.MULTILINE,
    )
    for m in spec_pat.finditer(src):
        pid, lang, ipa, word, word_ipa = m.groups()
        # Clean slash alternatives like 'дім/дам' -> 'дам'
        clean_word = word.split("/")[-1].strip()
        clean_ipa = word_ipa.strip("[]/ ").strip()
        targets.append({
            "id": pid,
            "lang": lang,
            "word": clean_word,
            "ipa": clean_ipa,
            "kind": "phoneme_word",
        })

    # Match ComplexSequencePreset entries with single words (skip arrow comparisons)
    seq_pat = re.compile(
        r"id:\s*'(seq_[^']+)'[\s\S]*?lang:\s*'(sv|uk)'[\s\S]*?word:\s*[\"']([^\"']+)[\"'][\s\S]*?ipaLabel:\s*'([^']+)'",
        re.MULTILINE,
    )
    for m in seq_pat.finditer(src):
        pid, lang, word, ipa_label = m.groups()
        if "→" in word:
            continue
        targets.append({
            "id": pid,
            "lang": lang,
            "word": word.strip(),
            "ipa": ipa_label.strip("[]/ ").strip(),
            "kind": "complex_cluster",
        })
    return targets


def build_azure_ssml(word: str, ipa: str, lang: str, voice_name: str, rate: str = "-8%") -> str:
    locale = "sv-SE" if lang == "sv" else "uk-UA"
    safe_word = escape(word)
    safe_ipa = escape(ipa)
    # Use <phoneme alphabet="ipa"> so tricky spellings (sju, stjärna, ґанок, щастя) are pronounced strictly
    return (
        f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="{locale}">'
        f'<voice name="{voice_name}">'
        f'<prosody rate="{rate}">'
        f'<phoneme alphabet="ipa" ph="{safe_ipa}">{safe_word}</phoneme>'
        f"</prosody>"
        f"</voice>"
        f"</speak>"
    )


def synth_azure(ssml: str, key: str, region: str) -> bytes:
    url = f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1"
    req = urllib.request.Request(
        url,
        data=ssml.encode("utf-8"),
        headers={
            "Ocp-Apim-Subscription-Key": key,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm",
            "User-Agent": "ArticuLabTTSBatch/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def synth_elevenlabs(word: str, voice_id: str, api_key: str, model_id: str = "eleven_multilingual_v2") -> bytes:
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=pcm_24000"
    payload = json.dumps({
        "text": word,
        "model_id": model_id,
        "voice_settings": {
            "stability": 0.62,
            "similarity_boost": 0.80,
            "style": 0.0,
            "use_speaker_boost": True,
        },
    }).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "xi-api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read()


def main():
    parser = argparse.ArgumentParser(description="Generate unified-speaker Swedish & Ukrainian TTS assets.")
    parser.add_argument("--provider", choices=["azure", "elevenlabs"], default="azure")
    parser.add_argument("--lang", choices=["all", "sv", "uk"], default="all")
    parser.add_argument("--voice-sv", default="sv-SE-SofieNeural")
    parser.add_argument("--voice-uk", default="uk-UA-PolinaNeural")
    parser.add_argument("--rate", default="-8%", help="Azure SSML speaking rate (e.g. -8%% for clear articulation)")
    parser.add_argument("--dry-run", action="store_true", help="Print plan and sample SSML without calling APIs")
    args = parser.parse_args()

    targets = load_targets_from_inventory()
    if args.lang != "all":
        targets = [t for t in targets if t["lang"] == args.lang]

    print(f"Loaded {len(targets)} synthesis targets (provider={args.provider}, lang={args.lang})")
    if args.dry_run:
        for t in targets[:6]:
            voice = args.voice_sv if t["lang"] == "sv" else args.voice_uk
            print(f"  [{t['lang'].upper()}] {t['id']:18s} | {t['word']:12s} | [{t['ipa']}]")
            if args.provider == "azure":
                print("    SSML:", build_azure_ssml(t["word"], t["ipa"], t["lang"], voice, args.rate))
        print(f"  ... ({len(targets)} total items ready for synthesis)")
        return

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    raw_manifest_path = ROOT / "assets" / "audio_raw" / "raw_manifest.json"
    raw = json.loads(raw_manifest_path.read_text(encoding="utf-8")) if raw_manifest_path.exists() else {"words": {}, "phonemes": {}}

    if args.provider == "azure":
        key = os.environ.get("AZURE_SPEECH_KEY")
        region = os.environ.get("AZURE_SPEECH_REGION")
        if not key or not region:
            raise SystemExit("Set AZURE_SPEECH_KEY and AZURE_SPEECH_REGION environment variables first.")
        for t in targets:
            voice = args.voice_sv if t["lang"] == "sv" else args.voice_uk
            ssml = build_azure_ssml(t["word"], t["ipa"], t["lang"], voice, args.rate)
            wav_bytes = synth_azure(ssml, key, region)
            dest = OUT_DIR / f"azure_{t['id']}.wav"
            dest.write_bytes(wav_bytes)
            raw["words"][t["id"]] = {
                "word": t["word"],
                "lang": t["lang"],
                "rawFile": str(dest),
                "sourceTitle": f"Azure Neural TTS ({voice})",
                "sourcePage": "https://learn.microsoft.com/azure/ai-services/speech-service/",
                "artist": voice,
                "license": "Azure Neural TTS (Pre-generated)",
                "licenseUrl": "",
            }
            print(f"  [AZURE OK] {t['id']:18s} ({t['word']}) -> {len(wav_bytes)} bytes")
            time.sleep(0.25)

    elif args.provider == "elevenlabs":
        api_key = os.environ.get("ELEVENLABS_API_KEY")
        if not api_key:
            raise SystemExit("Set ELEVENLABS_API_KEY environment variable first.")
        for t in targets:
            voice_id = args.voice_sv if t["lang"] == "sv" else args.voice_uk
            pcm_bytes = synth_elevenlabs(t["word"], voice_id, api_key)
            # Wrap 24kHz 16-bit mono PCM into standard WAV container
            import wave
            dest = OUT_DIR / f"eleven_{t['id']}.wav"
            with wave.open(str(dest), "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(24000)
                wf.writeframes(pcm_bytes)
            raw["words"][t["id"]] = {
                "word": t["word"],
                "lang": t["lang"],
                "rawFile": str(dest),
                "sourceTitle": f"ElevenLabs Multilingual v2 ({voice_id})",
                "sourcePage": "https://elevenlabs.io/",
                "artist": voice_id,
                "license": "ElevenLabs (Pre-generated)",
                "licenseUrl": "",
            }
            print(f"  [ELEVEN OK] {t['id']:18s} ({t['word']}) -> {dest.name}")
            time.sleep(0.35)

    raw_manifest_path.parent.mkdir(parents=True, exist_ok=True)
    raw_manifest_path.write_text(json.dumps(raw, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nUpdated {raw_manifest_path}. Next run: python scripts/process_audio_local.py")


if __name__ == "__main__":
    main()
