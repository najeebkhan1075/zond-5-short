# Original light march score for the Félicette short, composed and synthesized here (Bb major, 120 bpm:
# one quarter note = 0.5 s). Same theme/instruments as the earlier shorts (shared band sound), retimed to the
# Félicette picture: hook tutti (rocket flash-forward) | light lab march (fourteen cats) | electrodes/desert prep
# building to a snare-roll countdown | launch tutti + climb | sparse weightless wonder (vibes/music-box, no band) |
# warm parachute descent | Luckily/Unluckily DEADPAN DROPOUT (two dry notes only) | golden swing analogy |
# SAD near-silence (low pad only, respectful) | golden statue swell + final Bb chord and chime.
import numpy as np
from dsp import SR, ns, rng, pan, place, fades, dbg, make_ir, convolve_st, integrated, lp, hp
import instruments as I
import timeline as T

N = ns(T.DUR)
Q = 0.5  # quarter note (s)

# theme A: (bar, beat, length in quarters, midi)  - whistle / fife register
THEME = [
    (1, 0, 1, 82), (1, 1, .75, 82), (1, 1.75, .25, 84), (1, 2, 1, 86), (1, 3, 1, 82),
    (2, 0, 1, 77), (2, 1, .5, 79), (2, 1.5, .5, 81), (2, 2, 1, 82), (2, 3.5, .5, 77),
    (3, 0, .75, 79), (3, .75, .25, 81), (3, 1, .5, 82), (3, 1.5, .5, 79), (3, 2, 1, 87), (3, 3, .5, 86), (3, 3.5, .5, 84),
    (4, 0, 2, 84), (4, 3.5, .5, 77),
    (5, 0, 1, 82), (5, 1, .75, 82), (5, 1.75, .25, 84), (5, 2, 1, 86), (5, 3, 1, 89),
    (6, 0, .5, 87), (6, .5, .5, 86), (6, 1, .5, 84), (6, 1.5, .5, 82), (6, 2, 1, 81), (6, 3, .5, 82), (6, 3.5, .5, 84),
    (7, 0, .75, 86), (7, .75, .25, 84), (7, 1, .5, 82), (7, 1.5, .5, 81), (7, 2, 1, 79), (7, 3, 1, 84),
    (8, 0, 1, 82), (8, 1, .5, 77), (8, 1.5, .5, 74), (8, 2, 1, 70),
]
PICKUP3 = [(0, 2.5, .5, 74), (0, 3, .5, 75), (0, 3.5, .5, 77)]
CHB = {1: ["Bb"] * 4, 2: ["F", "F", "Bb", "Bb"], 3: ["Cm", "Cm", "Eb", "Eb"], 4: ["F7"] * 4, 5: ["Bb"] * 4,
       6: ["Eb", "Eb", "F", "F"], 7: ["Gm", "Gm", "Cm", "F7"], 8: ["Bb"] * 4}
CH = {
    "Bb": dict(oom=(34, 41), pah=[53, 58, 62], hi=[58, 62, 65]),
    "F": dict(oom=(41, 36), pah=[53, 57, 60], hi=[57, 60, 65]),
    "F7": dict(oom=(41, 36), pah=[51, 57, 60], hi=[57, 60, 63]),
    "Cm": dict(oom=(36, 43), pah=[55, 60, 63], hi=[60, 63, 67]),
    "Eb": dict(oom=(39, 46), pah=[55, 58, 63], hi=[58, 63, 67]),
    "Gm": dict(oom=(43, 38), pah=[55, 58, 62], hi=[58, 62, 67]),
    "F#o7": dict(oom=(42, 42), pah=[54, 57, 60, 63], hi=[57, 60, 63]),
    "G#o7": dict(oom=(44, 44), pah=[56, 59, 62, 65], hi=[59, 62, 65]),
}
F = I.m2f



def swingb(b):
    fl = np.floor(b)
    fr_ = b - fl
    return fl + (2 / 3 if fr_ in (0.5, 0.75) else (1 / 3 if fr_ == 0.25 else fr_))


def theme(t_bar1, bars=range(1, 9), transpose=0, pickup=False, swing=False, late=0.0):
    ev = []
    for (b, beat, d, m) in THEME + (PICKUP3 if pickup else []):
        if b == 0 and not pickup:
            continue
        if b != 0 and b not in bars:
            continue
        bb = swingb(beat) if swing else beat
        ev.append((t_bar1 + (b - 1) * 4 * Q + bb * Q + late, d * Q, m + transpose))
    return sorted(ev)


class Band:
    def __init__(self):
        self.tr = {}
        self.send = {}
        self.cues = []

    def track(self, name, send):
        if name not in self.tr:
            self.tr[name] = np.zeros((2, N))
            self.send[name] = send
        return self.tr[name]

    def add(self, name, x, t, p=0.0, g=1.0, send=0.15):
        buf = self.track(name, send)
        place(buf, pan(x, p) if np.ndim(x) == 1 else x, t, g)


R = rng(1812)


def _r():
    return rng(int(R.integers(1 << 30)))


def oompah(b, t_bar, chords, vel=0.6, every=True, pah_vel=0.4, bounce=False, pah=True):
    """tuba on the beats (root/fifth alternating) + after-beat horns on the &s; bounce = octave eighths"""
    for beat in range(4):
        c = CH[chords[beat]]
        t = t_bar + beat * Q
        if bounce:
            lo = c["oom"][0] if c["oom"][0] >= 36 else c["oom"][0] + 12
            b.add("tuba", I.brass(F(lo), 0.2, vel, _r(), "tuba", scoop=-30), t, -0.1)
            b.add("tuba", I.brass(F(lo + 12), 0.16, vel * 0.85, _r(), "tuba", scoop=-45), t + Q / 2, -0.1)
        elif every or beat in (0, 2):
            m = c["oom"][beat % 2] if every else c["oom"][0 if beat == 0 else 1]
            b.add("tuba", I.brass(F(m), 0.3, vel * (1.0 if beat in (0, 2) else 0.88), _r(), "tuba"), t, -0.1)
        if pah:
            if every:
                for k, m in enumerate(c["pah"]):
                    b.add("pah", I.brass(F(m), 0.15, pah_vel, _r(), "horn", scoop=-12), t + Q / 2 + 0.004 * k, 0.32 - 0.12 * k)
            elif beat in (1, 3):
                for k, m in enumerate(c["pah"]):
                    b.add("pah", I.brass(F(m), 0.17, pah_vel, _r(), "horn", scoop=-12), t + 0.004 * k, 0.32 - 0.12 * k)


SN = {
    "light": [1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 1, 1],
    "march": [3, 0, 1, 1, 2, 0, 1, 0, 3, 0, 1, 1, 2, 0, 1, 0],
    "drive": [2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1],
}


def snare_bar(b, t_bar, pat, vel, steps=range(16), cres=0.0):
    for s in steps:
        v = SN[pat][s]
        if not v:
            continue
        t = t_bar + s * Q / 4
        vv = vel * (1 + cres * s / 16) * {1: 0.5, 2: 0.9, 3: 0.95}[v] * R.uniform(0.93, 1.05)
        if v == 3:
            b.add("snare", I.snare(vv * 0.4, _r()), t - 0.026, 0.05)
        b.add("snare", I.snare(vv, _r()), t + R.normal(0, 0.002), 0.05)


def roll(b, t0, t1, v0, v1, accent=None, at=None):
    for t, v in I.snare_roll(t0, t1, v0, v1, _r()):
        b.add("snare", I.snare(v, _r(), dur=0.14, buzz=True), t, 0.05)
    if accent:
        at = t1 if at is None else at
        b.add("snare", I.snare(accent * 0.4, _r()), at - 0.026, 0.05)
        b.add("snare", I.snare(accent, _r()), at, 0.05)


def melody(b, name, notes, vel, transpose=0, fn="glock", p=0.0, gate=0.9):
    for (t, d, m) in notes:
        m = m + transpose
        if fn == "glock":
            x = I.glock(F(m), vel * R.uniform(0.92, 1.05), _r())
        elif fn == "fife":
            x = I.fife(F(m), d * gate, vel * R.uniform(0.94, 1.04), _r())
        elif fn == "vibes":
            x = I.vibes(F(m), vel * R.uniform(0.92, 1.05), _r(), dur=max(1.2, d + 0.8), damp=d + 0.35)
        elif fn == "musicbox":
            x = I.musicbox(F(m), vel * R.uniform(0.92, 1.05), _r())
        b.add(name, x, t, p)


def chorus(b, name, notes, voices, seed, joins=None, falters=None, spread=0.75, vel=1.0, solo_gain=1.0):
    """several soldiers whistling the same tune: own detune, timing, vibrato, breath and place in the column"""
    rr = rng(seed)
    for v in range(voices):
        rv = rng(seed * 101 + v)
        nv = [(t, d, m, vel * rv.uniform(0.85, 1.0)) for (t, d, m) in notes if joins is None or t >= joins[v] - 1e-6]
        if not nv:
            continue
        fal = (falters[v], -rv.uniform(1.2, 3.2)) if falters else None
        t0, y = I.whistle(nv, rv, detune=rv.uniform(-11, 11) if v else 0.0, jit=0.010, lag=rv.uniform(0, 0.022) if v else 0.0,
                          vib_rate=rv.uniform(5.0, 6.6), vib_depth=rv.uniform(10, 22), breath=rv.uniform(0.04, 0.07), falter=fal)
        g = (solo_gain if v == 0 else rv.uniform(0.45, 0.8))
        p = 0.0 if v == 0 else spread * rr.uniform(-1, 1)
        if v:  # the rest of the column is further away: a little duller
            y = lp(y, rv.uniform(5000, 9000), 1)
        b.add(name, y, t0, p, g)



SECTIONS = T.SECTIONS


def build():
    b = Band()
    for name, send in [("whistle", 0.0), ("fife", 0.16), ("glock", 0.22), ("tuba", 0.10), ("pah", 0.18), ("snare", 0.13),
                       ("cymbal", 0.16), ("stab", 0.16), ("timpani", 0.18), ("pad", 0.25), ("vibes", 0.26), ("musicbox", 0.26),
                       ("pluck", 0.18), ("brush", 0.12), ("triangle", 0.25)]:
        b.track(name, send)

    # ============ HOOK 0 - 3.25: tutti theme A1-A2, 5 whistlers (rocket flash-forward, cat in capsule)
    h = theme(0.0, bars=[1, 2])
    chorus(b, "whistle", h, 5, 11)
    melody(b, "glock", h, 0.5, 12, "glock", -0.35)
    for bar in (1, 2):
        tb = (bar - 1) * 2.0
        oompah(b, tb, CHB[bar], 0.68, True, 0.42)
        snare_bar(b, tb, "march", 0.62, steps=range(16) if bar == 1 else range(8))
    b.add("cymbal", I.cymbal(0.45, _r()), 0.0, 0.0)
    b.add("timpani", I.timpani(F(46), 0.5, _r()), 0.61, -0.1)   # "launched"
    b.cues.append((0.0, "hook: theme A1-A2 tutti, 5 whistlers, tuba/after-beats/snare, timpani on 'launched'"))

    # ============ LAB 3.25 - 12.87: light story march, theme A3-A6 (glock + fife) over the fourteen cats
    s0 = 5.4
    a36 = theme(s0, bars=range(3, 7))
    melody(b, "glock", a36, 0.36, 12, "glock", -0.35)
    melody(b, "fife", a36, 0.42, 0, "fife", 0.25)
    for i, bar in enumerate(range(3, 7)):
        tb = s0 + i * 2
        oompah(b, tb, CHB[bar], 0.5, False, 0.34)
        snare_bar(b, tb, "light", 0.36)
    b.cues.append((s0, "lab: theme A3-A6 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) - fourteen cats, calmest chosen"))

    # ============ PREP 12.87 - 20.82: electrodes (music-box A7-A8), desert build, countdown snare roll
    p0 = 13.8
    a78 = theme(p0, bars=[7, 8])
    melody(b, "musicbox", a78, 0.5, 12, "musicbox", 0.2)
    melody(b, "glock", a78, 0.3, 12, "glock", -0.35)
    for i, bar in enumerate((7, 8)):
        tb = p0 + i * 2
        oompah(b, tb, CHB[bar], 0.46, False, 0.3)
        snare_bar(b, tb, "light", 0.3)
    b.cues.append((p0, "prep: music-box theme A7-A8 soft over the electrodes"))
    d0 = 18.0
    a12 = theme(d0, bars=[1, 2])
    melody(b, "glock", a12, 0.46, 12, "glock", -0.35)
    melody(b, "fife", a12, 0.52, 0, "fife", 0.25)
    for i, bar in enumerate((1, 2)):
        tb = d0 + i * 2
        oompah(b, tb, CHB[bar], 0.6, True, 0.4)
        snare_bar(b, tb, "drive" if i == 0 else "march", 0.52, steps=range(16) if i == 0 else range(10))
    roll(b, 21.7, 22.9, 0.35, 0.95)
    for tm in (21.61, 22.10, 22.52):                            # countdown beeps (SFX) get soft timpani under them
        b.add("timpani", I.timpani(F(41), 0.32, _r()), tm, -0.1)
    b.cues.append((d0, "desert prep: theme A1-A2 full-ish, drive snare, countdown roll 19.7-20.78 into the launch"))

    # ============ LAUNCH 20.82 - 29.07: tutti theme A5-A8, 6 whistlers, drive snare (roar + 150 km climb)
    l0 = 23.0
    a58 = theme(l0, bars=range(5, 8))
    chorus(b, "whistle", a58, 6, 23)
    melody(b, "glock", a58, 0.5, 12, "glock", -0.35)
    melody(b, "fife", a58, 0.5, 0, "fife", 0.25)
    b.add("cymbal", I.cymbal(0.5, _r()), l0, 0.0)
    b.add("cymbal", I.cymbal(0.35, _r()), T.CLIMB + 0.15, 0.0)  # "climbed over one hundred and fifty kilometres"
    for i, bar in enumerate(range(5, 8)):
        tb = l0 + i * 2
        oompah(b, tb, CHB[bar], 0.66, True, 0.42)
        snare_bar(b, tb, "drive", 0.55)
    b.cues.append((l0, "launch: theme A5-A8 tutti, 6 whistlers, drive snare; cymbal on the 150 km climb, band stops at 28.9"))

    # ============ WEIGHTLESS 29.07 - 33.71: sparse wonder - soft pad, spaced vibes/music-box, no band
    b.add("pad", I.pad([F(m) for m in (46, 58, 62, 65, 72)], 9.8, 0.5, _r(), att=0.8, rel=0.9), T.WEIGHTLESS, 0.0)
    for tm, m in [(28.6, 86), (29.8, 82), (31.0, 89), (32.4, 84), (33.8, 86), (35.2, 82), (36.6, 89), (37.6, 84)]:
        b.add("vibes", I.vibes(F(m), 0.45, _r(), dur=1.6, damp=0.95, trem_depth=0.15), tm, -0.25)
    for tm, m in [(29.2, 94), (31.6, 91), (34.2, 94), (36.8, 91)]:
        b.add("musicbox", I.musicbox(F(m), 0.35, _r()), tm, 0.3)
    b.cues.append((T.WEIGHTLESS, "weightless: sparse wonder - soft Bb pad, spaced vibes/music-box notes, band silent"))

    # ============ DESCENT 33.71 - 37.46: warm pad + music-box A1, soft brushes, recovery swell
    b.add("pad", I.pad([F(m) for m in (46, 58, 62, 65)], 3.9, 0.55, _r(), att=0.4, rel=0.6), 45.5, 0.0)
    b.add("pad", I.pad([F(m) for m in (41, 57, 60, 65)], 4.2, 0.55, _r(), att=0.35, rel=0.7), 49.6, 0.0)
    bk = theme(45.7, bars=[1, 2])
    melody(b, "musicbox", bk, 0.55, 12, "musicbox", 0.2)
    melody(b, "glock", bk, 0.28, 12, "glock", -0.35)
    for tm in (46.2, 47.6, 49.0, 50.6, 52.0):
        b.add("brush", I.brush(0.4, _r(), dur=0.42, swish=True), tm, 0.1)
    b.add("vibes", I.vibes(F(86), 0.5, _r(), dur=1.4, damp=0.8, trem_depth=0.12), T.RECOVERED, -0.25)
    b.add("cymbal", I.cymbal(0.18, _r()), T.RECOVERED, 0.0)
    b.cues.append((33.8, "descent: warm pad Bb-F, music-box theme A1, soft brushes; warm vibes + soft cymbal on 'recovered alive'"))

    # ============ DEADPAN 37.46 - 44.89: Luckily/Unluckily dropout - two dry plucks, one warm note for Félicette
    b.add("pluck", I.pluck(F(41), 0.7, _r(), dur=0.7), T.UNLUCKY, -0.05)
    b.add("pluck", I.pluck(F(46), 0.7, _r(), dur=0.7), T.NOT, -0.05)
    b.add("vibes", I.vibes(F(82), 0.5, _r(), dur=1.6, damp=1.1, trem_depth=0.12), T.FELICETTE, -0.2)
    b.cues.append((T.LUCKILY, "deadpan DROPOUT: music silent for Luckily/Unluckily; dry pluck on 'Unluckily' and 'She was not.', warm vibes note on 'Félicette'"))

    # ============ SWING 44.89 - 51.69: golden music-box A1-A2 + light oompah, thinning over the heartbeat line
    g0 = 54.0
    b.add("pad", I.pad([F(m) for m in (46, 58, 62, 65)], 4.1, 0.45, _r(), att=0.5, rel=0.7), g0, 0.0)
    sw = theme(g0, bars=[1, 2])
    melody(b, "musicbox", sw, 0.55, 12, "musicbox", 0.2)
    melody(b, "glock", sw, 0.3, 12, "glock", -0.35)
    for i, bar in enumerate((1, 2)):
        tb = g0 + i * 2
        oompah(b, tb, CHB[bar], 0.48, False, 0.32)
        snare_bar(b, tb, "light", 0.3)
    b.add("pad", I.pad([F(m) for m in (39, 55, 58, 63)], 1.9, 0.42, _r(), att=0.4, rel=0.8), 57.4, 0.0)
    sw3 = [n for n in theme(57.4, bars=[3]) if n[0] < 59.1]
    melody(b, "musicbox", sw3, 0.45, 12, "musicbox", 0.2)
    b.cues.append((g0, "swing (golden): music-box theme A1-A2, light oompah, warm pad; thins to music-box A3 over 'her heartbeat lasted five minutes'"))

    # ============ SAD 51.69 - 57.31: near silence - low pad only (Gm -> Eb), one low music-box note, no jokes
    b.add("pad", I.pad([F(m) for m in (43, 55, 58, 62)], 1.8, 0.4, _r(), att=0.6, rel=0.9), T.SAD + 0.05, 0.0)
    b.add("pad", I.pad([F(m) for m in (39, 51, 55, 58)], 1.9, 0.4, _r(), att=0.5, rel=0.9), T.FORGOTTEN, 0.0)
    b.add("musicbox", I.musicbox(F(70), 0.3, _r()), T.FORGOTTEN, 0.15)
    b.cues.append((T.SAD, "sad: music drops to near silence - low Gm/Eb pad only, one low music-box note on 'For decades'"))

    # ============ STATUE 57.31 - 65.17: golden swell, theme A1-A2 vibes + soft whistlers, final Bb chord + chime
    st0 = 62.85
    for (ta, tb_, ms) in [(62.75, 64.0, [46, 58, 62, 65]), (64.0, 65.65, [46, 58, 62, 65])]:
        b.add("pad", I.pad([F(m) for m in ms], tb_ - ta, 0.55, _r(), att=0.5, rel=0.7), ta, 0.0)
    tn = [n for n in theme(st0, bars=[1, 2]) if n[0] < 64.95]
    chorus(b, "whistle", tn, 4, 67, spread=0.6, vel=0.75, solo_gain=0.75)
    melody(b, "vibes", tn, 0.55, 0, "vibes", -0.25)
    melody(b, "glock", tn, 0.3, 12, "glock", -0.35)
    for i, bar in enumerate((1,)):
        tb = st0 + i * 2
        oompah(b, tb, CHB[bar], 0.5, False, 0.34)
        snare_bar(b, tb, "light", 0.32)
    b.add("cymbal", I.cymbal(0.3, _r()), T.UNVEILED, 0.0)
    for tm, m in [(63.4, 82), (64.0, 77), (64.5, 74)]:
        b.add("vibes", I.vibes(F(m), 0.5, _r(), dur=1.2, damp=0.7, trem_depth=0.15), tm, -0.25)
    for mm in [58, 62, 65, 70, 82]:
        b.add("vibes", I.vibes(F(mm), 0.34, _r(), dur=0.65, damp=None, trem_depth=0.3), 65.0, 0.2)
    b.add("pluck", I.pluck(F(46), 0.8, _r(), dur=0.65), 65.0, -0.05)
    b.add("triangle", I.triangle(0.28, _r(), dur=0.6), 65.1, 0.3)
    b.cues.append((st0, "statue (golden swell): pad Bb-Eb/Bb-Bb, theme A1-A2 vibes + 4 soft whistlers, light oompah, cymbal on 'unveiled'"))
    b.cues.append((64.35, "final Bb chord + triangle chime on 'still looking up', rings out to the end"))
    end = np.ones(N)
    a = ns(T.DUR - 0.25)
    end[a:] = np.linspace(1, 0, N - a) ** 1.5
    for k in b.tr:
        b.tr[k] *= end[None, :]
    return b

TARGET = {  # relative balance inside the band (LU, measured on each track's own active span)
    "whistle": 0.0, "fife": -3.0, "glock": -6.0, "tuba": -2.5, "pah": -7.5, "snare": -5.5, "cymbal": -11.0,
    "stab": -3.0, "timpani": -5.0, "pad": -3.5, "vibes": -2.0, "musicbox": -1.5, "pluck": -4.0, "brush": -13.0, "triangle": -15.0,
}


def render(b, ref=-20.0):
    hall = make_ir(1.5, 7, pre=0.018, hf=1.4)
    yard = make_ir(0.9, 8, pre=0.008, hf=1.8, early=[(0.11, 0.5, -0.4), (0.19, 0.35, 0.5)])
    dry = np.zeros((2, N))
    wet_hall = np.zeros((2, N))
    wet_yard = np.zeros((2, N))
    levels = {}
    for k, x in b.tr.items():
        if not np.any(x):
            continue
        L = integrated(x)
        g = dbg(ref + TARGET.get(k, -6) - L)
        levels[k] = (round(L, 1), round(ref + TARGET.get(k, -6), 1))
        x = x * g
        b.tr[k] = x
        dry += x
        if k == "whistle":
            wet_yard += 0.16 * x
        else:
            wet_hall += b.send[k] * x
    out = dry + 0.7 * convolve_st(wet_hall.mean(0), hall) + 0.8 * convolve_st(wet_yard.mean(0), yard)
    out = hp(out, 30, 2)
    return out, levels
