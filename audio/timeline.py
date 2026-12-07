# Zond 5 tortoises — picture/sound timeline. DUR is the measured
# voice.wav duration; every beat is anchored to words.json (word timings) and
# sentences.json (exact sentence starts).
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 65.172 s (measured)
TOTAL = int(round(DUR * FPS))            # 1955 frames
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    """start time of the n-th occurrence of a word in words.json"""
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 3.012, 2: 5.191, 3: 9.451, 4: 13.683,
        5: 17.804, 6: 22.980, 7: 28.183, 8: 33.081, 9: 38.117,
        10: 41.018, 11: 45.361, 12: 49.677, 13: 53.937, 14: 55.866,
        15: 59.155, 16: 62.722}

# ---- anchors from the narration (words.json / sentences.json) ----
HOOK_END = SENT[2]                       # 5.191 setting begins
LAB_END = SENT[4]                        # 13.683 scientists chose passengers
PREP_END = SENT[6]                       # 22.980 launch sentence
LAUNCH = SENT[6]
ROARED = 24.2
CLIMB = SENT[7]                          # 28.183 deep space
WEIGHTLESS = SENT[7]                     # space / Moon swing
IMPULSES = 35.5                          # swinging past the Moon
DESCENT = SENT[9]                        # 38.117 Luckily / fiery return
PARACHUTE = 42.5
RECOVERED = SENT[11]                     # 45.361 sailors fished them out
LUCKILY = SENT[9]
UNLUCKY = SENT[10]                       # 41.018 guidance failed
NEWSPAPERS = SENT[12]                    # 49.677 Apollo Eight fame
FELIX = 51.5
NOT = 44.6                               # splashdown thud/pluck
FELICETTE = SENT[11]                     # warm recovery note
SWING = SENT[13]                         # 53.937 boomerang analogy
HEARTBEAT = 56.5
HEARTBEAT2 = SENT[15]
SAD = SENT[15]                           # 59.155 quiet tortoises
FORGOTTEN = 60.8
STATUE = SENT[16]                        # 62.722 slowest animals callback
UNVEILED = 63.5
CALLBACK = SENT[16]
LOOKING_UP = 64.8
END = DUR

# music sections (name, start, end) — also the mix level-automation sections.
# "deadpan" is the Luckily/Unluckily dropout (near-silent, two dry notes);
# "sad" drops to near silence (respectful, no jokes); "weightless" is sparse.
SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("lab", HOOK_END, LAB_END),
    ("prep", LAB_END, PREP_END),
    ("launch", PREP_END, WEIGHTLESS),
    ("weightless", WEIGHTLESS, DESCENT),
    ("deadpan", DESCENT, RECOVERED),
    ("descent", RECOVERED, SWING),
    ("swing", SWING, SAD),
    ("sad", SAD, STATUE),
    ("statue", STATUE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
