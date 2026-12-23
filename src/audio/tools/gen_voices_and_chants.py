#!/usr/bin/env python3
"""
Battle of Eldoret: No Turning Back — Voiceover & Zulu War Chant Production Pipeline
1. Generates 24 cinematic & combat voice lines:
   - NARRATOR: Warm, velvety, unhurried Morgan Freeman-style storyteller baritone
   - KING KAUNDA: Booming, regal, thunderous James Earl Jones-style deep bass-baritone
   - ZAMBAWI: Commanding, brave East African warlord hero
2. Generates harmonized multi-voice isiZulu warrior chants & songs (Shaka Zulu style)
   using real South African isiZulu neural voices (zu-ZA-ThembaNeural & zu-ZA-ThandoNeural)
   layered into a 5-voice Impi war chorus (bass, baritone, lead, tenor, alto) both as
   WAV stems for the War Drum soundtrack composer and as live combat SFX MP3s.
"""

import asyncio
import json
import os
import re
import subprocess
from pathlib import Path

import edge_tts

ROOT = Path(r"C:\Users\SUBI\.gemini\antigravity\scratch\Battle-of-Eldoret")
SCRATCH = ROOT / "scratch"
RAW_VO = SCRATCH / "vo_raw"
RAW_CHANTS = SCRATCH / "chants_raw"
OUT_VO = ROOT / "public" / "audio" / "voice"
OUT_SFX = ROOT / "public" / "audio" / "sfx"
LINES_JS = ROOT / "src" / "audio" / "lines.js"

for d in (RAW_VO, RAW_CHANTS, OUT_VO, OUT_SFX):
    d.mkdir(parents=True, exist_ok=True)

# 24 voiced lines spanning Intro, 4 Acts, River Rout Victory, Defeat & Combat Barks
LINES_SPEC = [
    # --- INTRO CINEMATIC (~31 s) ---
    {
        "id": "intro_01", "scene": "intro", "speaker": "narrator", "displaySpeaker": "NARRATOR",
        "max_dur": 6.4, "rate": "-6%", "pitch": "-7Hz",
        "text": "In the year nineteen hundred, between two silver rivers of the highland savannah, lay the thriving Kingdom of Eldoret.",
    },
    {
        "id": "intro_02", "scene": "intro", "speaker": "narrator", "displaySpeaker": "NARRATOR",
        "max_dur": 5.8, "rate": "-5%", "pitch": "-7Hz",
        "text": "Huts smoked in the evening breeze, cattle filled the kraals, and ancient forests whispered along both riverbanks.",
    },
    {
        "id": "intro_03", "scene": "intro", "speaker": "narrator", "displaySpeaker": "NARRATOR",
        "max_dur": 5.2, "rate": "-4%", "pitch": "-8Hz",
        "text": "Yet one man's greed cast a long shadow over the valley. King Kaunda ruled every hearth with an iron scepter.",
    },
    {
        "id": "intro_04", "scene": "intro", "speaker": "king", "displaySpeaker": "KING KAUNDA",
        "max_dur": 5.4, "rate": "-7%", "pitch": "-14Hz",
        "text": "From the western waters to the eastern bank, every hut, every herd, and every soul belongs to King Kaunda!",
    },
    {
        "id": "intro_05", "scene": "intro", "speaker": "zambawi", "displaySpeaker": "ZAMBAWI",
        "max_dur": 4.8, "rate": "+4%", "pitch": "+2Hz",
        "text": "Brothers of the shield! Cross the western river! Today we take Eldoret — there is no turning back!",
    },

    # --- ACT II TRANSITION: HOMESTEADS & CATTLE KRAALS (~9.5 s) ---
    {
        "id": "act2_01", "scene": "act2", "speaker": "narrator", "displaySpeaker": "NARRATOR",
        "max_dur": 4.8, "rate": "-5%", "pitch": "-7Hz",
        "text": "The western ford is won. Now the war drums thunder into the bustling homesteads and cattle kraals of Eldoret.",
    },
    {
        "id": "act2_02", "scene": "act2", "speaker": "king", "displaySpeaker": "KING KAUNDA",
        "max_dur": 4.2, "rate": "-4%", "pitch": "-14Hz",
        "text": "Hold the village! Raise your cowhide shields and drive Zambawi's rabble back into the mud!",
    },

    # --- ACT III TRANSITION: THE ROYAL KRAAL (~10.5 s) ---
    {
        "id": "act3_01", "scene": "act3", "speaker": "narrator", "displaySpeaker": "NARRATOR",
        "max_dur": 4.8, "rate": "-5%", "pitch": "-8Hz",
        "text": "Through smoke and twilight, Zambawi's warriors breach the palisades of King Kaunda's Royal Kraal.",
    },
    {
        "id": "act3_02", "scene": "act3", "speaker": "king", "displaySpeaker": "KING KAUNDA",
        "max_dur": 4.4, "rate": "-6%", "pitch": "-15Hz",
        "text": "You dare step inside my royal compound, Zambawi? Royal Guard — crush them beneath my scepter!",
    },
    {
        "id": "act3_03", "scene": "act3", "speaker": "zambawi", "displaySpeaker": "ZAMBAWI",
        "max_dur": 3.4, "rate": "+6%", "pitch": "+3Hz",
        "text": "Your reign ends tonight, Kaunda! Impi — form the horns of the bull!",
    },

    # --- ACT IV TRANSITION: THE EASTERN RIVER BANK (~11.5 s) ---
    {
        "id": "act4_01", "scene": "act4", "speaker": "narrator", "displaySpeaker": "NARRATOR",
        "max_dur": 5.2, "rate": "-5%", "pitch": "-8Hz",
        "text": "The Royal Kraal falls. Pushed to the eastern riverbank, King Kaunda makes his final, desperate stand before the rushing waters.",
    },
    {
        "id": "act4_02", "scene": "act4", "speaker": "king", "displaySpeaker": "KING KAUNDA",
        "max_dur": 4.4, "rate": "-4%", "pitch": "-15Hz",
        "text": "I will never yield my crown! Stand by the riverbank, warriors — none shall pass!",
    },
    {
        "id": "act4_03", "scene": "act4", "speaker": "zambawi", "displaySpeaker": "ZAMBAWI",
        "max_dur": 3.4, "rate": "+6%", "pitch": "+3Hz",
        "text": "Drive him into the river! No turning back!",
    },

    # --- VICTORY CINEMATIC: DRIVEN ACROSS THE RIVER BANK (~21 s) ---
    {
        "id": "vic_01", "scene": "victory", "speaker": "king", "displaySpeaker": "KING KAUNDA",
        "max_dur": 4.2, "rate": "-2%", "pitch": "-13Hz",
        "text": "No! Retreat across the river! Fall back — my crown! Wait for your king!",
    },
    {
        "id": "vic_02", "scene": "victory", "speaker": "narrator", "displaySpeaker": "NARRATOR",
        "max_dur": 6.4, "rate": "-6%", "pitch": "-7Hz",
        "text": "Driven from the savannah, King Kaunda and his broken army stumble across the eastern riverbank into exile, leaving his golden crown in the shallows.",
    },
    {
        "id": "vic_03", "scene": "victory", "speaker": "zambawi", "displaySpeaker": "ZAMBAWI",
        "max_dur": 4.6, "rate": "+2%", "pitch": "+2Hz",
        "text": "Eldoret is free! The huts, the herds, and both rivers belong to the people once more!",
    },
    {
        "id": "vic_04", "scene": "victory", "speaker": "narrator", "displaySpeaker": "NARRATOR",
        "max_dur": 5.2, "rate": "-8%", "pitch": "-8Hz",
        "text": "As sunrise warms the valley, the drums of Eldoret sing one name across the plains. Zambawi.",
    },

    # --- DEFEAT (~6.8 s) ---
    {
        "id": "def_01", "scene": "defeat", "speaker": "king", "displaySpeaker": "KING KAUNDA",
        "max_dur": 3.8, "rate": "-6%", "pitch": "-14Hz",
        "text": "Ha ha ha! Did you think a handful of rebels could topple King Kaunda?",
    },
    {
        "id": "def_02", "scene": "defeat", "speaker": "narrator", "displaySpeaker": "NARRATOR",
        "max_dur": 3.4, "rate": "-6%", "pitch": "-7Hz",
        "text": "Even the fiercest lion stumbles. Rise again, warrior — there is no turning back.",
    },

    # --- LIVE COMBAT BARKS ---
    {
        "id": "cmd_charge", "scene": "combat", "speaker": "zambawi", "displaySpeaker": "ZAMBAWI",
        "max_dur": 2.4, "rate": "+10%", "pitch": "+3Hz",
        "text": "Warriors — charge the center! Phambili!",
    },
    {
        "id": "cmd_flank", "scene": "combat", "speaker": "zambawi", "displaySpeaker": "ZAMBAWI",
        "max_dur": 2.6, "rate": "+10%", "pitch": "+3Hz",
        "text": "Horns of the bull! Surround their flanks!",
    },
    {
        "id": "cmd_hold", "scene": "combat", "speaker": "zambawi", "displaySpeaker": "ZAMBAWI",
        "max_dur": 2.5, "rate": "+6%", "pitch": "+2Hz",
        "text": "Lock shields! Hold the line with me!",
    },
    {
        "id": "king_enrage", "scene": "combat", "speaker": "king", "displaySpeaker": "KING KAUNDA",
        "max_dur": 3.6, "rate": "-2%", "pitch": "-15Hz",
        "text": "Enough! Feel the wrath of the Lion of Eldoret!",
    },
    {
        "id": "zambawi_combo", "scene": "combat", "speaker": "zambawi", "displaySpeaker": "ZAMBAWI",
        "max_dur": 2.3, "rate": "+8%", "pitch": "+4Hz",
        "text": "Siyaya! Nothing can stop us now!",
    },
]

# Authentic Morgan Freeman / James Earl Jones / Kenyan Hero base neural voices
VOICE_MAP = {
    "narrator": "en-US-ChristopherNeural",  # Velvet deep baritone -> sculpted to Morgan Freeman gravitas
    "king": "en-NG-AbeoNeural",             # Deep African royal baritone -> sculpted to James Earl Jones thunder
    "zambawi": "en-KE-ChilembaNeural",      # Crisp East African warrior commander
}

# Real isiZulu war chants & songs (synthesized via zu-ZA-ThembaNeural & zu-ZA-ThandoNeural)
# Layered into 5-part Shaka Zulu Impi warrior harmonies!
ZULU_CHANTS = [
    {
        "id": "chant_siyaya",
        "sfx_name": "zuluChantCharge",
        "lead_voice": "zu-ZA-ThembaNeural",
        "resp_voice": "zu-ZA-ThembaNeural",
        "alto_voice": "zu-ZA-ThandoNeural",
        "rate": "+8%", "pitch": "-6Hz",
        "text": "Siyaya! Siyaya! Asibuyeli emuva! Usuthu! Ji! Ji!",
    },
    {
        "id": "chant_bayete",
        "sfx_name": "zuluChantFlank",
        "lead_voice": "zu-ZA-ThembaNeural",
        "resp_voice": "en-ZA-LukeNeural",
        "alto_voice": "zu-ZA-ThandoNeural",
        "rate": "+10%", "pitch": "-4Hz",
        "text": "Bayete! Phambili maqhawe! Shaya! Shaya! Woza!",
    },
    {
        "id": "chant_shield",
        "sfx_name": "zuluChantHold",
        "lead_voice": "zu-ZA-ThembaNeural",
        "resp_voice": "zu-ZA-ThembaNeural",
        "alto_voice": "zu-ZA-ThandoNeural",
        "rate": "+2%", "pitch": "-8Hz",
        "text": "Bamba isihlangu! Yima! Yima! Ayikho into ezosimisa!",
    },
    {
        "id": "chant_victory",
        "sfx_name": "zuluVictorySong",
        "lead_voice": "zu-ZA-ThandoNeural",
        "resp_voice": "zu-ZA-ThembaNeural",
        "alto_voice": "zu-ZA-ThandoNeural",
        "rate": "-4%", "pitch": "-2Hz",
        "text": "Halala! Halala! Nangu uZambawi! Inkosi yempi! Halala Eldoret!",
    },
    {
        "id": "chant_march",
        "sfx_name": None,
        "lead_voice": "zu-ZA-ThembaNeural",
        "resp_voice": "zu-ZA-ThembaNeural",
        "alto_voice": "zu-ZA-ThandoNeural",
        "rate": "+4%", "pitch": "-7Hz",
        "text": "Hamba! Hamba! Siyaya empini! Asibuyeli emuva!",
    },
    {
        "id": "chant_war_cry",
        "sfx_name": None,
        "lead_voice": "zu-ZA-ThembaNeural",
        "resp_voice": "en-ZA-LukeNeural",
        "alto_voice": "zu-ZA-ThandoNeural",
        "rate": "+12%", "pitch": "-5Hz",
        "text": "Usuthu! Usuthu! Woza lapha! Ji! Ji! Ji!",
    },
]


async def synth_tts(text: str, voice: str, rate: str, pitch: str, out_path: Path):
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    await comm.save(str(out_path))


def get_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", str(path)],
        text=True,
    ).strip()
    return float(out)


def build_vo_filter(speaker: str, tempo: float = 1.0) -> str:
    trim = (
        "aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono,"
        "silenceremove=start_periods=1:start_duration=0.015:start_threshold=-46dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_duration=0.015:start_threshold=-46dB,"
        "areverse"
    )
    if speaker == "narrator":
        # Morgan Freeman inspired: rich velvety baritone, warm 105 Hz chest, subtle smoky air, intimate cinema room
        return (
            f"[0:a]{trim},"
            f"highpass=f=60:poles=2,"
            f"rubberband=pitch=0.885:tempo={tempo:.4f}:formant=preserved:pitchq=quality:transients=crisp,"
            f"equalizer=f=105:t=q:w=1.0:g=4.0,"
            f"equalizer=f=280:t=q:w=1.4:g=-2.4,"
            f"equalizer=f=2500:t=q:w=1.2:g=2.5,"
            f"equalizer=f=5200:t=q:w=1.6:g=1.4,"
            f"deesser=i=0.25:m=0.4:f=0.5:s=o,"
            f"acompressor=threshold=-16dB:ratio=3.0:attack=10:release=120:makeup=3.2,"
            f"apad=pad_dur=0.26,"
            f"asplit[lsrc][rsrc];"
            f"[lsrc]aecho=0.89:0.86:24|54:0.12|0.06[lrev];"
            f"[rsrc]aecho=0.89:0.86:31|63:0.12|0.06[rrev];"
            f"[lrev][rrev]amerge=inputs=2,lowpass=f=11500[aout]"
        )
    if speaker == "king":
        # James Earl Jones inspired: thunderous commanding royal bass-baritone, deep 82 Hz sub-chest, regal resonance
        return (
            f"[0:a]{trim},"
            f"highpass=f=45:poles=2,"
            f"rubberband=pitch=0.775:tempo={tempo:.4f}:formant=shifted:pitchq=quality:transients=crisp,"
            f"asplit[dry][grit];"
            f"[grit]bandpass=f=360:t=q:w=0.9,volume=2.8,asoftclip=type=tanh:threshold=0.45,volume=0.20[grit_out];"
            f"[dry][grit_out]amix=inputs=2:normalize=0,"
            f"equalizer=f=82:t=q:w=1.0:g=5.8,"
            f"equalizer=f=215:t=q:w=1.3:g=-2.5,"
            f"equalizer=f=1700:t=q:w=1.1:g=3.6,"
            f"equalizer=f=3100:t=q:w=1.3:g=1.8,"
            f"lowpass=f=8600,"
            f"acompressor=threshold=-15dB:ratio=4.0:attack=6:release=95:makeup=4.0,"
            f"apad=pad_dur=0.35,"
            f"asplit[lsrc][rsrc];"
            f"[lsrc]aecho=0.85:0.81:36|78|128:0.22|0.12|0.07[lrev];"
            f"[rsrc]aecho=0.85:0.81:45|92|144:0.22|0.12|0.07[rrev];"
            f"[lrev][rrev]amerge=inputs=2[aout]"
        )
    # Zambawi: bold, athletic Kenyan warlord commander cutting cleanly over drums
    return (
        f"[0:a]{trim},"
        f"highpass=f=80:poles=2,"
        f"rubberband=pitch=1.03:tempo={tempo:.4f}:formant=preserved:pitchq=quality:transients=crisp,"
        f"equalizer=f=145:t=q:w=1.1:g=2.8,"
        f"equalizer=f=400:t=q:w=1.4:g=-1.8,"
        f"equalizer=f=2550:t=q:w=1.1:g=3.5,"
        f"equalizer=f=4900:t=q:w=1.4:g=2.0,"
        f"deesser=i=0.25:m=0.4:f=0.5:s=o,"
        f"acompressor=threshold=-16dB:ratio=3.5:attack=6:release=90:makeup=3.5,"
        f"apad=pad_dur=0.22,"
        f"asplit[lsrc][rsrc];"
        f"[lsrc]aecho=0.90:0.86:19|42:0.13|0.06[lrev];"
        f"[rsrc]aecho=0.90:0.86:26|52:0.13|0.06[rrev];"
        f"[lrev][rrev]amerge=inputs=2,lowpass=f=12500[aout]"
    )


def master_vo(spec: dict, raw_path: Path) -> dict:
    mid_wav = RAW_VO / f"{spec['id']}_mid.wav"
    out_mp3 = OUT_VO / f"{spec['id']}.mp3"
    target_i = -13.5 if spec["speaker"] == "king" else -14.0

    tempo = 1.0
    for attempt in range(2):
        fc = build_vo_filter(spec["speaker"], tempo=tempo)
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", str(raw_path),
             "-filter_complex", fc, "-map", "[aout]", "-ar", "44100", "-ac", "2", str(mid_wav)],
            check=True,
        )
        dur = get_duration(mid_wav)
        if attempt == 0 and dur > spec["max_dur"]:
            tempo = min(1.18, dur / (spec["max_dur"] - 0.12))
        else:
            break

    p1 = subprocess.run(
        ["ffmpeg", "-v", "info", "-i", str(mid_wav),
         "-af", f"loudnorm=I={target_i}:TP=-1.5:LRA=7:print_format=json", "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    )
    stats = json.loads(re.search(r"\{[\s\S]*?\}", p1.stderr).group(0))
    ln = (
        f"loudnorm=I={target_i}:TP=-1.5:LRA=7:linear=true:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-i", str(mid_wav),
         "-af", ln, "-ar", "44100", "-ac", "2", "-c:a", "libmp3lame", "-b:a", "128k", str(out_mp3)],
        check=True,
    )
    return {
        "id": spec["id"],
        "speaker": spec["speaker"],
        "duration": round(get_duration(out_mp3), 2),
        "size": out_mp3.stat().st_size,
    }


def build_zulu_choir(spec: dict, lead_mp3: Path, resp_mp3: Path, alto_mp3: Path) -> Path:
    """Layer 3 real isiZulu neural takes into a wide 5-part Shaka Zulu Impi warrior chorus WAV + optional SFX MP3."""
    out_wav = RAW_CHANTS / f"{spec['id']}.wav"
    trim = (
        "aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono,"
        "silenceremove=start_periods=1:start_duration=0.015:start_threshold=-46dB,"
        "areverse,silenceremove=start_periods=1:start_duration=0.015:start_threshold=-46dB,areverse"
    )
    # 5-part Zulu warrior choir:
    #  - Lead Induna (center)
    #  - Deep Bass Warriors (pitch 0.78, delayed 28ms, panned left)
    #  - Baritone Warriors (pitch 0.92, delayed 42ms, panned right)
    #  - Second Warrior Group (resp voice, pitch 0.86, delayed 55ms, panned center-left)
    #  - High Call / Savanna Women's Ululation Harmony (alto voice, pitch 1.06, delayed 35ms, panned center-right)
    fc = (
        f"[0:a]{trim}[v0];"
        f"[1:a]{trim}[v1];"
        f"[2:a]{trim}[v2];"
        f"[v0]asplit=3[lead_in][bass_in][bari_in];"
        f"[lead_in]highpass=f=90,equalizer=f=2400:t=q:w=1.2:g=3.0,volume=0.82,pan=stereo|c0=0.72*c0|c1=0.72*c0[lead];"
        f"[bass_in]rubberband=pitch=0.78:formant=shifted:pitchq=quality,adelay=28|28,lowpass=f=2800,equalizer=f=110:t=q:w=1.0:g=4.5,volume=0.78,pan=stereo|c0=0.90*c0|c1=0.45*c0[bass];"
        f"[bari_in]rubberband=pitch=0.92:formant=preserved:pitchq=quality,adelay=44|44,equalizer=f=220:t=q:w=1.1:g=2.5,volume=0.72,pan=stereo|c0=0.45*c0|c1=0.90*c0[bari];"
        f"[v1]rubberband=pitch=0.86:formant=preserved:pitchq=quality,adelay=58|58,volume=0.68,pan=stereo|c0=0.80*c0|c1=0.55*c0[resp];"
        f"[v2]rubberband=pitch=1.04:formant=preserved:pitchq=quality,adelay=36|36,highpass=f=180,equalizer=f=3000:t=q:w=1.3:g=2.0,volume=0.48,pan=stereo|c0=0.52*c0|c1=0.85*c0[alto];"
        f"[lead][bass][bari][resp][alto]amix=inputs=5:duration=longest:normalize=0,"
        f"highpass=f=55,lowpass=f=11000,"
        f"acompressor=threshold=-14dB:ratio=3.5:attack=6:release=100:makeup=3.0,"
        f"apad=pad_dur=0.35,"
        f"aecho=0.86:0.82:34|74|122:0.20|0.12|0.07,"
        f"alimiter=limit=0.88[aout]"
    )
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error",
         "-i", str(lead_mp3), "-i", str(resp_mp3), "-i", str(alto_mp3),
         "-filter_complex", fc, "-map", "[aout]", "-ar", "44100", "-ac", "2",
         "-c:a", "pcm_s16le", str(out_wav)],
        check=True,
    )
    if spec.get("sfx_name"):
        out_mp3 = OUT_SFX / f"{spec['sfx_name']}.mp3"
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", str(out_wav),
             "-af", "loudnorm=I=-14:TP=-1.5:LRA=7",
             "-ar", "44100", "-ac", "2", "-c:a", "libmp3lame", "-b:a", "128k", str(out_mp3)],
            check=True,
        )
    return out_wav


def write_lines_js(results: list[dict]) -> None:
    dur_map = {r["id"]: r["duration"] for r in results}
    entries = []
    for s in LINES_SPEC:
        d = dur_map[s["id"]]
        text_esc = s["text"].replace("\\", "\\\\").replace("'", "\\'")
        entries.append(
            f"  {s['id']}: {{\n"
            f"    id: '{s['id']}',\n"
            f"    scene: '{s['scene']}',\n"
            f"    speaker: '{s['speaker']}',\n"
            f"    displaySpeaker: '{s['displaySpeaker']}',\n"
            f"    text: '{text_esc}',\n"
            f"    url: './audio/voice/{s['id']}.mp3',\n"
            f"    duration: {d:.2f},\n"
            f"  }},"
        )
    content = (
        "// Battle of Eldoret: No Turning Back — Voice Line Manifest\n"
        "// Morgan Freeman-inspired Narrator, James Earl Jones-inspired King Kaunda, Heroic Zambawi.\n\n"
        "export const LINES = {\n"
        + "\n".join(entries)
        + "\n};\n\nexport default LINES;\n"
    )
    LINES_JS.write_text(content, encoding="utf-8")


async def main():
    print(f"1. Synthesizing {len(LINES_SPEC)} character voice lines...")
    vo_tasks = []
    raw_vo_paths = []
    for s in LINES_SPEC:
        p = RAW_VO / f"{s['id']}.mp3"
        raw_vo_paths.append(p)
        vo_tasks.append(synth_tts(s.get("tts_text", s["text"]), VOICE_MAP[s["speaker"]], s["rate"], s["pitch"], p))

    print(f"2. Synthesizing {len(ZULU_CHANTS)} multi-voice isiZulu war chants...")
    chant_tasks = []
    chant_paths = []
    for c in ZULU_CHANTS:
        p0 = RAW_CHANTS / f"{c['id']}_lead.mp3"
        p1 = RAW_CHANTS / f"{c['id']}_resp.mp3"
        p2 = RAW_CHANTS / f"{c['id']}_alto.mp3"
        chant_paths.append((p0, p1, p2))
        chant_tasks.append(synth_tts(c["text"], c["lead_voice"], c["rate"], c["pitch"], p0))
        chant_tasks.append(synth_tts(c["text"], c["resp_voice"], c["rate"], "-9Hz", p1))
        chant_tasks.append(synth_tts(c["text"], c["alto_voice"], c["rate"], "+2Hz", p2))

    await asyncio.gather(*(vo_tasks + chant_tasks))

    print("3. Mastering 24 voice lines with Morgan Freeman / James Earl Jones vocal chains...")
    results = []
    for s, rp in zip(LINES_SPEC, raw_vo_paths):
        r = master_vo(s, rp)
        results.append(r)
        print(f"  VO  {r['id']:15s} ({r['speaker']:8s})  {r['duration']:5.2f}s  {r['size']//1024:3d} KB")

    write_lines_js(results)

    print("4. Building 5-voice Shaka Zulu warrior choirs...")
    for c, (p0, p1, p2) in zip(ZULU_CHANTS, chant_paths):
        w = build_zulu_choir(c, p0, p1, p2)
        print(f"  ZULU {c['id']:15s}  {get_duration(w):5.2f}s  -> {w.name}" + (f" (+ sfx/{c['sfx_name']}.mp3)" if c['sfx_name'] else ""))

    print("Voiceovers & Zulu War Chants complete!")


if __name__ == "__main__":
    asyncio.run(main())
