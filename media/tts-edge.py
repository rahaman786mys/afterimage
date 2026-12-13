"""Generate narration for the QNX-verified cut with edge-tts."""
import asyncio
import json
import re
import subprocess
import wave
from pathlib import Path

import numpy as np

import edge_tts

HERE = Path(__file__).resolve().parent
RATE = 24000
DURATION = 165.0
VOICE = "en-US-AriaNeural"


def spoken(line: str) -> str:
    for written, read in {
        "QNX": "Q N X",
        "MsgSend": "message send",
        "MsgReceive": "message receive",
        "SchedGet": "sched get",
        "NDJSON": "N D JSON",
        "AFTERIMAGE": "after image",
        "APIs": "A P Is",
    }.items():
        line = re.sub(rf"\b{re.escape(written)}\b", read, line)
    return line


def decode(path: Path, atempo: float | None = None) -> np.ndarray:
    filters = []
    if atempo and atempo > 1.001:
        filters = ["-filter:a", f"atempo={min(1.5, atempo):.3f}"]
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), *filters, "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-"],
        check=True, stdout=subprocess.PIPE,
    ).stdout
    return np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0


def trim(audio: np.ndarray) -> np.ndarray:
    active = np.flatnonzero(np.abs(audio) > 0.006)
    if len(active) == 0:
        return audio[:1]
    return audio[max(0, active[0] - 480): active[-1] + 640]


async def render(text: str, path: Path) -> None:
    communicate = edge_tts.Communicate(text, VOICE)
    await communicate.save(str(path))


async def main() -> None:
    cues = json.loads((HERE / "cues.json").read_text(encoding="utf-8"))
    mix = np.zeros(int(DURATION * RATE), dtype=np.float32)
    max_db = 0.16

    for index, cue in enumerate(cues):
        text = spoken(cue["text"])
        end = cues[index + 1]["start"] if index + 1 < len(cues) else DURATION
        span = end - cue["start"] - 0.25
        mp3 = HERE / f"tts-{index}.mp3"
        await render(text, mp3)
        audio = trim(decode(mp3))
        if len(audio) / RATE > span:
            audio = trim(decode(mp3, atempo=(len(audio) / RATE) / span))
        if len(audio) / RATE > span:
            raise SystemExit(f"cue {index} still too long: {len(audio)/RATE:.2f}s > {span:.2f}s")
        pos = int(cue["start"] * RATE)
        end_pos = pos + len(audio)
        ramp = np.linspace(0, 1, int(RATE * 0.012), dtype=np.float32)
        audio[: len(ramp)] *= ramp
        audio[-len(ramp):] *= ramp[::-1]
        rms = np.sqrt(np.mean(audio ** 2))
        mix[pos:end_pos] += audio * min(max_db / rms, 0.84 / max(np.abs(audio)))
        print(f"{cue['start']:6.2f} - {end_pos / RATE:6.2f}: {cue['text'][:64]}")
        mp3.unlink(missing_ok=True)

    wav = HERE / "narration-qnx.wav"
    with wave.open(str(wav), "wb") as handle:
        handle.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        handle.writeframes((mix.clip(-1, 1) * 32767).astype("<i2").tobytes())
    mp3 = HERE / "narration-qnx.mp3"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-map_metadata", "-1",
         "-c:a", "libmp3lame", "-b:a", "128k", str(mp3)],
        check=True,
    )
    print("wrote", mp3, mp3.stat().st_size)


if __name__ == "__main__":
    asyncio.run(main())
