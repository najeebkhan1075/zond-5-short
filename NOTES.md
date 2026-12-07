# Zond 5 Tortoises Around the Moon — build notes

Queue-2 story #5 in ~/workspace/story-queue-2.md (user chose ALL 20 on
2026-12-06). Target platform GitHub (Tybee completed there). Blanket ALWAYS
approval, $0 spent, no login asked. Other projects untouched.
NOTE: a separate ~/workspace/zond5-short/ folder also appeared during this
build (parallel work by someone else) — not touched; this project is
~/workspace/zond-5-short/ and repo najeebkhan1075/zond-5-short.

## Verified numbers
- Facts verified 2026-12-06 (Wikipedia Zond 5, Guinness, Astronomy,
  HowStuffWorks; full list in SCRIPT.md): launch 14 Sep 1968 21:42 UTC
  Baikonur, Proton; two steppe tortoises 0.34-0.4 kg each + fruit-fly eggs,
  plants/seeds, algae, bacteria; 18 Sep closest approach 1,950 km above
  Moon far side, circumlunar loop (no lunar orbit); 21 Sep Indian Ocean
  splashdown instead of Kazakhstan, recovered by Soviet ships; tortoises
  alive, ~10% lighter; Apollo 8 ~3 months later.
- Script: 222 words, 17 sentences (SCRIPT.md).
- Voice: avocado_v2:vdc_3756, speed 135, 65.706 s, 3.38 words/s;
  words.json 222 words (sentence scale 0.9362).
- Total frames: 1971 at 30 fps (65.7 s). Composition ZondShort, 1080x1920
  base, scale 1.3333 -> 1440x2560 2K. No captions/labels.
- Shots: 10 (shots.json; flash 156): hook rocket+tortoise window / lab /
  strapped+pad / launch / deep space+Moon / ocean splashdown+sailors /
  Apollo fame newspapers / boomerang swing analogy / quiet tortoises /
  bronze tortoise statue under Moon.
- Audio: audio/mix.wav 65.706 s exact, -14.0 LUFS, true peak -1.2 dBTP,
  LRA 2.5, music +3 dB / SFX -6 dB standard; deadpan dropout at
  Luckily/Unluckily, sparse space pad, golden swing/statue.
- TypeScript: tsc --noEmit clean.
- Stills: 11 frames at scale 0.5 (70/280/600/760/1000/1300/1450/1550/1700/
  1830/1930, out/stills/) visually inspected; fixes: second tortoise
  enlarged, desert set hidden in ocean shot (dunes/pad removed, capsule
  moved to root so it stays visible), recovery tortoise heads moved clear
  of canopy, statue head raised on neck. Re-checked 280/1450/1930.
- 5-frame 2K test PASS (out/test-2k/): 70/600/1000/1450/1930 all exactly
  1440x2560, non-blank, visually verified (hook rocket+tortoises, pad,
  space tortoises+Moon+Earth, ocean recovery, statue+Moon).
- World: Baikonur steppe pad + Proton-style rocket, lab vivarium with
  control tortoises, space capsule with Earth + large cratered Moon,
  Indian Ocean + recovery ship deck, newspaper street, swing park,
  quiet vivarium + capsule, bronze tortoise statue under Moon.
  Final look values unchanged from template.

## Render path (GitHub)
- Repo: https://github.com/najeebkhan1075/zond-5-short (public).
  Everything pushed EXCEPT .github/workflows (gh token lacks workflow scope).
- Workflow file for parent to add via GitHub web UI:
  ~/workspace/zond-5-workflow-render.yml — adapted from proven Tybee
  workflow: 20 ranges covering 0-1970 continuously (11x99 + 9x98),
  frames-XX backup artifacts before encode, image2 -framerate 30 before
  -i, per-range -start_number, frame-count verification, QA, no
  -shortest, final artifact zond-5-final (zond-5-video.mp4).
- When finished: verify exactly 1971 frames, 1440x2560, 30 fps, duration
  and ending; repair from frames-XX backups if stitch loses frames (never
  re-render); deliver numbered mp4 + GitHub Release link; Drive upload to
  "3D 2k shorts" (jibooooo1075@gmail.com) continuing number + name;
  title/hashtags same number; start next queue story on GitHub.
