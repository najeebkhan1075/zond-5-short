# Zond 5 tortoises around the Moon - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,153,872 samples = 65.706 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.5 LU, max momentary -9.3 LUFS, max short-term -12.0 LUFS
- Stems: voice -13.9 LUFS, music -25.4 LUFS, sfx -32.4 LUFS (voice gain +7.10 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 3.70 dB, active (>0.1 dB) on 12.78 % of samples, >0.5 dB on 5.69 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.2 LUFS
  Loudness range:
    LRA:         2.5 LU
    Threshold: -34.3 LUFS
    LRA low:   -15.5 LUFS
    LRA high:  -12.9 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-5.19 | -12.9 | -22.7 | -32.6 | -22.4 | 9.5 | 10.0 | 5.5 |
| lab | 5.19-13.68 | -13.9 | -24.5 | -42.1 | -24.4 | 10.5 | 11.0 | 4.7 |
| prep | 13.68-22.98 | -15.0 | -25.5 | -35.3 | -25.1 | 10.1 | 10.1 | 7.4 |
| launch | 22.98-28.18 | -13.4 | -24.5 | -26.5 | -22.3 | 8.9 | 8.4 | 4.6 |
| weightless | 28.18-38.12 | -13.7 | -28.7 | -37.0 | -28.4 | 14.7 | 14.3 | 9.7 |
| deadpan | 38.12-45.36 | -14.4 | -34.4 | -35.6 | -33.1 | 18.7 | 25.2 | 11.2 |
| descent | 45.36-53.94 | -13.9 | -25.0 | -39.3 | -24.9 | 11.0 | 10.0 | 6.8 |
| swing | 53.94-59.16 | -13.6 | -24.1 | -38.2 | -24.0 | 10.3 | 10.4 | 4.5 |
| sad | 59.16-62.72 | -15.2 | -30.5 | -47.1 | -30.4 | 15.2 | 13.7 | 10.3 |
| statue | 62.72-65.71 | -15.1 | -25.1 | -34.6 | -24.7 | 9.6 | 7.5 | 1.5 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, lab -10.5, prep -10.5, launch -11.0, weightless -15.0, descent -11.0, deadpan -20.0, swing -10.5, sad -15.0, statue -10.0. Applied section gains (dB): hook -11.2, lab -6.3, prep -11.9, launch -11.3, weightless -17.1, deadpan -13.8, descent -10.7, swing -10.5, sad -10.5, statue -15.2.

Rides (music only, dB): 2.85-3.25 s -3.0, 12.30-12.87 s -3.0, 50.80-51.69 s -3.0, 61.70-62.09 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 5 whistlers, tuba/after-beats/snare, timpani on 'launched' |
| 5.40 | 162 | lab: theme A3-A6 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) - fourteen cats, calmest chosen |
| 13.80 | 414 | prep: music-box theme A7-A8 soft over the electrodes |
| 18.00 | 540 | desert prep: theme A1-A2 full-ish, drive snare, countdown roll 19.7-20.78 into the launch |
| 23.00 | 690 | launch: theme A5-A8 tutti, 6 whistlers, drive snare; cymbal on the 150 km climb, band stops at 28.9 |
| 28.18 | 845 | weightless: sparse wonder - soft Bb pad, spaced vibes/music-box notes, band silent |
| 33.80 | 1014 | descent: warm pad Bb-F, music-box theme A1, soft brushes; warm vibes + soft cymbal on 'recovered alive' |
| 38.12 | 1144 | deadpan DROPOUT: music silent for Luckily/Unluckily; dry pluck on 'Unluckily' and 'She was not.', warm vibes note on 'Félicette' |
| 54.00 | 1620 | swing (golden): music-box theme A1-A2, light oompah, warm pad; thins to music-box A3 over 'her heartbeat lasted five minutes' |
| 59.16 | 1775 | sad: music drops to near silence - low Gm/Eb pad only, one low music-box note on 'For decades' |
| 62.85 | 1886 | statue (golden swell): pad Bb-Eb/Bb-Bb, theme A1-A2 vibes + 4 soft whistlers, light oompah, cymbal on 'unveiled' |
| 64.35 | 1930 | final Bb chord + triangle chime on 'still looking up', rings out to the end |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.9 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_desert_hook (bed, integrated) | desert air under the hook flash-forward: dry breeze (hook) | -31 | -31.0 | -44.9 | +0.00 |
| 2 | 0.610 | 18.3 | hook_rocket | flash-forward rocket rising over the desert on 'launched': distant whoosh + rumble | -8 | -14.0 | -27.9 | +0.00 |
| 3 | 5.191 | 155.7 | amb_lab (bed, integrated) | Paris lab room tone: soft hum, faint air, distant cage ticks (lab + electrodes) | -33 | -33.0 | -46.9 | +0.00 |
| 4 | 7.920 | 237.6 | cage_clicks | cage latches clicking as the cats are trained/chosen | -16 | -22.0 | -35.9 | -0.30 |
| 5 | 9.900 | 297.0 | shell_taps | fourteen cats: two soft meows, left and right, on 'fourteen cats' | -14 | -20.0 | -33.9 | +0.00 |
| 6 | 14.600 | 438.0 | lettuce_rustle | the calmest cat purrs softly on 'calmest, a black and white Paris cat' | -16 | -22.0 | -35.9 | +0.15 |
| 7 | 16.500 | 495.0 | shell_tap_soft | one soft meow on 'Paris cat known only as C 341' | -16 | -22.0 | -35.9 | +0.35 |
| 8 | 17.804 | 534.1 | amb_desert_prep (bed, integrated) | Algerian desert wind around the Véronique on its pad (desert prep) | -29 | -29.0 | -42.9 | +0.00 |
| 9 | 18.500 | 555.0 | telemetry_beeps | tiny electrodes: soft telemetry beeps recording her brain | -15 | -21.0 | -34.9 | +0.20 |
| 10 | 20.400 | 612.0 | strap_clicks | strapped into the nose of the rocket: buckle clicks + strap creak | -12 | -18.0 | -31.9 | +0.00 |
| 11 | 21.610 | 648.3 | countdown_beeps | countdown beeps before launch (beeps only, no voice): three rising tones | -13 | -19.0 | -32.9 | +0.00 |
| 12 | 22.980 | 689.4 | rocket_roar | LAUNCH: the Véronique roars upward with one very confused passenger | -4 | -10.0 | -23.9 | +0.00 |
| 13 | 24.980 | 749.4 | wind_rush | climb wind rush thinning toward space as she passes 150 kilometres | -8 | -14.0 | -27.9 | +0.00 |
| 14 | 28.183 | 845.5 | amb_space (bed, integrated) | space near-silence: barely-there capsule hum only (weightless) | -37 | -37.0 | -50.9 | +0.00 |
| 15 | 28.600 | 858.0 | space_heartbeat | her soft heartbeat in the capsule while she floats weightless | -15 | -21.0 | -34.9 | +0.00 |
| 16 | 33.100 | 993.0 | space_beep | one soft telemetry beep on 'weightless' | -16 | -22.0 | -35.9 | +0.25 |
| 17 | 35.500 | 1065.0 | impulse_beeps | tiny impulses sent to her brain: two very soft beeps | -17 | -23.0 | -36.9 | -0.20 |
| 18 | 38.117 | 1143.5 | amb_desert_recovery (bed, integrated) | desert wind returns under the parachute descent and recovery | -31 | -31.0 | -44.9 | +0.00 |
| 19 | 42.500 | 1275.0 | parachute_flap | capsule falls back under a parachute: canvas flap + descent whoosh | -10 | -16.0 | -29.9 | +0.00 |
| 20 | 44.600 | 1338.0 | splashdown | capsule touches down in the desert: soft sand thud + rustle | -10 | -16.0 | -29.9 | +0.00 |
| 21 | 45.361 | 1360.8 | amb_ocean_apollo (bed, integrated) | quiet room tone under the Luckily/Unluckily deadpan | -34 | -34.0 | -47.9 | +0.00 |
| 22 | 45.700 | 1371.0 | alive_tap | recovered alive: one soft relieved meow | -14 | -20.0 | -33.9 | +0.20 |
| 23 | 49.677 | 1490.3 | newspaper_rustle | newspapers named her Felix: paper rustle | -12 | -18.0 | -31.9 | -0.25 |
| 24 | 51.500 | 1545.0 | newspaper_fold | a second, drier newspaper fold on 'Felix,' | -14 | -20.0 | -33.9 | +0.30 |
| 25 | 53.937 | 1618.1 | amb_park (bed, integrated) | golden playground air: soft breeze, distant birds (swing analogy) | -32 | -32.0 | -45.9 | +0.00 |
| 26 | 55.200 | 1656.0 | swing_creak_fwd | playground swing creaks forward at the top of the arc | -14 | -20.0 | -33.9 | -0.20 |
| 27 | 56.400 | 1692.0 | swing_creak_back | swing creaks back through the weightless heartbeat | -15 | -21.0 | -34.9 | +0.20 |
| 28 | 56.500 | 1695.0 | swing_heartbeat | that weightless heartbeat before you fall: soft lub-dub | -14 | -20.0 | -33.9 | +0.00 |
| 29 | 58.200 | 1746.0 | heartbeat_boomerang | except her heartbeat lasted five minutes: heartbeat slows and fades | -15 | -21.0 | -34.9 | +0.00 |
| 30 | 59.155 | 1774.7 | amb_quiet (bed, integrated) | near silence for the sad beat: faint room tone only, nothing else (put down, forgotten) | -38 | -38.0 | -51.9 | +0.00 |
| 31 | 62.722 | 1881.7 | amb_strasbourg (bed, integrated) | Strasbourg air for the statue: breeze and sparse birds (golden callback) | -32 | -32.0 | -45.9 | +0.00 |
| 32 | 63.500 | 1905.0 | unveil_cloth | statue unveiled in Strasbourg: soft cloth whoosh | -14 | -20.0 | -33.9 | +0.00 |
| 33 | 63.900 | 1917.0 | statue_steps | quiet footsteps by the statue on 'Strasbourg' | -17 | -23.0 | -36.9 | -0.15 |
| 34 | 64.400 | 1932.0 | statue_step2 | second quiet footstep by the statue | -17 | -23.0 | -36.9 | +0.15 |
| 35 | 65.100 | 1953.0 | final_chime | soft triangle chime on the final chord: still looking up | -12 | -18.0 | -31.9 | +0.30 |
