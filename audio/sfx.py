# Every sound effect + ambience bed of the Félicette short as a cue list timed to the
# narration (timeline.py / words.json), rendered into one stereo SFX stem.
# Levels follow the user's standard mix: each EVENT has a "naive" level (LU relative
# to the voice stem, measured as the event's max momentary loudness) and is placed
# SFX_DB = -6 dB under it; ambience BEDS (integrated loudness) are not reduced.
# All sound is original: synthesized in numpy/scipy by sfx_gen.py / instruments.py
# and the small generators below. No external samples, no countdown voice.
import numpy as np
from dsp import (SR, TAU, ns, tt, rng, dbg, lp, hp, bp, pan, st, place, fades, widen, make_ir, convolve_st,
                 momentary_max, integrated, colored, smooth_noise, modal, phase)
import sfx_gen as G
import timeline as T

N = ns(T.DUR)
SFX_DB = -6.0


class Cue:
    def __init__(self, t, name, desc, gen, naive, kind="event", p=0.0, extra=0.0, lpf=None, send=0.12, group=None, cut=None):
        self.t, self.name, self.desc, self.gen, self.naive = t, name, desc, gen, naive
        self.kind, self.p, self.extra, self.lpf, self.send, self.cut = kind, p, extra, lpf, send, cut
        self.group = group or name
        self.applied = naive + (SFX_DB if kind == "event" else 0.0) + extra
        self.measured = None


def _cut(gen, dur, fin, fout):
    def g():
        x, a = gen()
        return fades(x, fin, fout), a
    return g


def _pad(x, dur):
    """pad (or trim) a mono clip to exactly dur seconds so `+` never broadcasts wrong"""
    n = ns(dur)
    x = np.asarray(x, float)
    if len(x) >= n:
        return x[:n]
    return np.pad(x, (0, n - len(x)))


def _thud(r, big=1.0):
    """soft earth/sand thud: low modal thump + dirt rustle"""
    y = modal(0.4, [(70, 1.0, 0.12), (140, 0.6, 0.07), (260, 0.3, 0.04)], r) * big
    y += bp(r.standard_normal(ns(0.4)), 500, 2500, 1) * np.exp(-tt(0.4) / 0.06) * 0.3 * big
    return y


# ================================================================ Félicette generators (own synthesis)
def _meow(r, f0=620.0, dur=0.45):
    """one soft cat meow: pitch rises then falls, formant-ish bandpass, a little breath"""
    n = ns(dur)
    t = np.arange(n) / SR
    u = t / dur
    f = f0 * np.interp(u, [0, 0.25, 0.55, 1.0], [0.82, 1.18, 1.05, 0.68])
    ph = phase(f)
    y = np.sin(ph) + 0.45 * np.sin(2 * ph + 0.4) + 0.18 * np.sin(3 * ph + 1.0) + 0.06 * np.sin(4 * ph)
    y = bp(y, 500, 2600, 1)
    env = np.sin(np.pi * np.clip(u, 0, 1)) ** 1.4
    y = y * env + hp(r.standard_normal(n), 2500) * env * 0.03
    return fades(y, 0.01, 0.05)


def _purr(r, dur=1.4):
    """calm cat purr: low buzz amplitude-modulated ~25 Hz + soft breath noise"""
    n = ns(dur)
    t = np.arange(n) / SR
    am = 0.55 + 0.45 * np.sin(TAU * 24.0 * t + 0.6 * np.sin(TAU * 0.7 * t))
    y = (np.sin(TAU * 58 * t) + 0.5 * np.sin(TAU * 116 * t) + 0.2 * np.sin(TAU * 174 * t)) * am
    y += lp(r.standard_normal(n), 500, 1) * am * 0.25
    env = np.clip(t / 0.25, 0, 1) * np.clip((dur - t) / 0.35, 0, 1)
    return fades(y * env, 0.05, 0.1)


def _beep(r, f=1046.0, dur=0.14):
    """soft telemetry / countdown beep (no voice): sine + faint harmonic, rounded envelope"""
    t = tt(dur)
    env = np.clip(t / 0.008, 0, 1) * np.clip((dur - t) / 0.03, 0, 1)
    y = (np.sin(TAU * f * t) + 0.12 * np.sin(TAU * 2 * f * t)) * env
    return fades(y, 0.003, 0.02)


def _beeps(r, times, freqs, dur=0.14):
    total = max(times) + dur + 0.05
    y = np.zeros(ns(total))
    for tm, f in zip(times, freqs):
        G._place_mono(y, _beep(r, f, dur), tm)
    return y


def _heartbeat(r, dur=3.6, period=1.0, fade=0.0):
    """soft lub-dub heartbeat, one pair per `period` seconds"""
    n = ns(dur)
    y = np.zeros(n)
    tm = 0.05
    while tm < dur - 0.35:
        g = 1.0 - fade * (tm / dur)
        for dt, amp, f0 in [(0.0, 1.0, 62.0), (0.22, 0.65, 54.0)]:
            L = ns(0.28)
            tl = np.arange(L) / SR
            th = np.exp(-tl / 0.055) * np.sin(phase(f0 * (1 - 0.25 * tl))) * amp * g
            th += lp(r.standard_normal(L), 300, 1) * np.exp(-tl / 0.03) * 0.2 * amp * g
            G._place_mono(y, th, tm + dt)
        tm += period
    return fades(y, 0.02, 0.15)


def _rocket_roar(r, dur=3.95):
    """Véronique launch roar: brown-noise body, modal rumble, crackle; swells then recedes as she climbs"""
    n = ns(dur)
    t = np.arange(n) / SR
    env = np.interp(t, [0, 0.35, 0.9, 2.2, dur], [0.12, 0.75, 1.0, 0.72, 0.34])
    body = lp(colored(n, r, 1.6), 900, 2) * 1.15
    body += bp(colored(n, r, 0.7), 300, 3200, 1) * 0.55 * (0.7 + 0.3 * smooth_noise(n, r, 2.5))
    rum = modal(dur, [(36, 1.0, 1.4), (54, 0.8, 1.0), (81, 0.5, 0.6), (122, 0.3, 0.35)], r)
    # crackle: random short lowpassed bursts, denser near ignition
    cr = np.zeros(n)
    tm = 0.0
    while tm < dur:
        dens = 90 * np.exp(-tm / 1.6) + 18
        k = ns(tm)
        L = ns(r.uniform(0.01, 0.04))
        if k + L < n:
            cr[k:k + L] += lp(r.standard_normal(L), 1400, 1) * np.exp(-np.arange(L) / SR / 0.008) * r.uniform(0.4, 1.0)
        tm += r.exponential(1.0 / dens)
    y = (body + rum * 0.8 + cr * 0.7) * env
    return fades(widen(y, r, 13, 0.7), 0.01, 0.25)


def _wind_rush(r, dur=4.32):
    """climb wind rush thinning into space silence: band noise whose level/brightness fall away"""
    n = ns(dur)
    t = np.arange(n) / SR
    env = np.interp(t, [0, 0.5, 2.0, 3.4, dur], [0.55, 0.85, 0.6, 0.28, 0.03])
    y = bp(colored(n, r, 0.8), 250, 3800, 1) * env
    y += lp(colored(n, r, 1.8), 500, 2) * env * 0.7
    y = lp(y, 5200, 1) * (0.75 + 0.25 * smooth_noise(n, r, 1.2))
    return fades(widen(y, r, 11, 0.6), 0.08, 0.3)


def _parachute(r, dur=1.7):
    """capsule parachute: canvas flap (AM band noise) + soft descent whoosh"""
    n = ns(dur)
    t = np.arange(n) / SR
    flap_rate = 3.2 + 1.2 * smooth_noise(n, r, 0.5)
    m = 0.5 + 0.5 * np.sin(phase(flap_rate))
    env = np.clip(t / 0.12, 0, 1) * np.clip((dur - t) / 0.45, 0, 1)
    y = bp(r.standard_normal(n), 350, 3200, 1) * m ** 2.5 * env
    y += G.whoosh(dur, r, 0.25, 200, 900, 1.0, 0.5, 0.08) * 0.7
    return fades(widen(y, r, 9, 0.5), 0.02, 0.15)


def _rustle(r, dur=0.85, bright=5200):
    """newspaper rustle: bursts of high band noise with crinkle crackle"""
    n = ns(dur)
    t = np.arange(n) / SR
    env = (0.35 + 0.65 * np.abs(smooth_noise(n, r, 6.0))) * np.clip(t / 0.05, 0, 1) * np.clip((dur - t) / 0.2, 0, 1)
    y = bp(r.standard_normal(n), 1400, bright, 1) * env
    cr = np.zeros(n)
    tm = 0.0
    while tm < dur:
        k = ns(tm)
        L = ns(0.012)
        if k + L < n:
            cr[k:k + L] += hp(r.standard_normal(L), 3000) * np.exp(-np.arange(L) / SR / 0.002) * r.uniform(0.3, 1.0)
        tm += r.exponential(1.0 / 55.0)
    return fades(y + cr * env * 0.8, 0.01, 0.08)


def _lab_air(dur, r):
    """Paris lab room tone: very soft mains hum + faint air, occasional distant cage tick"""
    n = ns(dur)
    t = np.arange(n) / SR
    y = (np.sin(TAU * 50 * t) * 0.25 + np.sin(TAU * 100 * t) * 0.1) * (0.8 + 0.2 * smooth_noise(n, r, 0.3))
    air = lp(colored(n, r, 1.0), 700, 2) * 0.55
    out = st(y) + widen(air, r, 11, 0.5)
    tm = r.uniform(0.6, 1.6)
    while tm < dur - 0.3:
        seg = pan(G.clink(r, r.uniform(1600, 3200), 0.1) * r.uniform(0.05, 0.16), r.uniform(-0.8, 0.8))
        k = ns(tm)
        out[:, k:k + seg.shape[1]] += seg[:, :n - k]
        tm += r.exponential(1.0 / 0.45) + 0.5
    return out


def _desert_air(dur, r, birds=0.0):
    """Algerian desert / Strasbourg air: dry breeze, optional sparse distant birds"""
    x = G.breeze(dur, r, 0.95, 0.14, 750)
    if birds > 0:
        x += pan(G.bird_chirps(dur, r, birds, "sparrow") * 0.06, 0.5)
        x += pan(G.bird_chirps(dur, r, birds * 0.6, "blackbird") * 0.045, -0.55)
    return x


def _space_air(dur, r):
    """near-silence in the capsule: barely-there cabin hum only"""
    n = ns(dur)
    t = np.arange(n) / SR
    y = np.sin(TAU * 48 * t) * 0.3 + lp(colored(n, r, 2.0), 220, 2) * 0.35
    return st(y * (0.85 + 0.15 * smooth_noise(n, r, 0.25)))


def _park_air(dur, r):
    """golden playground air: soft breeze + distant birds"""
    x = G.breeze(dur, r, 0.7, 0.16, 850) * 0.8
    x += pan(G.bird_chirps(dur, r, 0.45, "sparrow") * 0.07, 0.5)
    x += pan(G.bird_chirps(dur, r, 0.3, "blackbird") * 0.05, -0.6)
    return x


def cues():
    C = []
    add = C.append

    # ------------------------------------------------ ambience beds (not reduced by the -6 dB event rule)
    add(Cue(0.0, "amb_desert_hook", "desert air under the hook flash-forward: dry breeze (hook)",
            _cut(lambda: (_desert_air(T.HOOK_END, rng(1)), 0.0), T.HOOK_END, 0.3, 0.4), -31, "bed", send=0.0))
    add(Cue(T.HOOK_END, "amb_lab", "Paris lab room tone: soft hum, faint air, distant cage ticks (lab + electrodes)",
            _cut(lambda: (_lab_air(17.804 - T.HOOK_END, rng(2)), 0.0), 17.804 - T.HOOK_END, 0.4, 0.4), -33, "bed", send=0.0))
    add(Cue(17.804, "amb_desert_prep", "Algerian desert wind around the Véronique on its pad (desert prep)",
            _cut(lambda: (_desert_air(T.PREP_END - 17.804, rng(3)), 0.0), T.PREP_END - 17.804, 0.4, 0.3), -29, "bed", send=0.0))
    add(Cue(T.WEIGHTLESS, "amb_space", "space near-silence: barely-there capsule hum only (weightless)",
            _cut(lambda: (_space_air(T.DESCENT - T.WEIGHTLESS, rng(4)), 0.0), T.DESCENT - T.WEIGHTLESS, 0.5, 0.4), -37, "bed", send=0.0))
    add(Cue(T.DESCENT, "amb_desert_recovery", "desert wind returns under the parachute descent and recovery",
            _cut(lambda: (_desert_air(T.RECOVERED - T.DESCENT, rng(5)), 0.0), T.RECOVERED - T.DESCENT, 0.5, 0.4), -31, "bed", send=0.0))
    add(Cue(T.RECOVERED, "amb_ocean_apollo", "quiet room tone under the Luckily/Unluckily deadpan",
            _cut(lambda: (_desert_air(T.SWING - T.RECOVERED, rng(6), birds=0.3), 0.0), T.SWING - T.RECOVERED, 0.4, 0.4), -34, "bed", send=0.0))
    add(Cue(T.SWING, "amb_park", "golden playground air: soft breeze, distant birds (swing analogy)",
            _cut(lambda: (_park_air(T.SAD - T.SWING, rng(7)), 0.0), T.SAD - T.SWING, 0.4, 0.5), -32, "bed", send=0.0))
    add(Cue(T.SAD, "amb_quiet", "near silence for the sad beat: faint room tone only, nothing else (put down, forgotten)",
            _cut(lambda: (_space_air(T.STATUE - T.SAD, rng(8)), 0.0), T.STATUE - T.SAD, 0.6, 0.6), -38, "bed", send=0.0))
    add(Cue(T.STATUE, "amb_strasbourg", "Strasbourg air for the statue: breeze and sparse birds (golden callback)",
            _cut(lambda: (_desert_air(T.DUR - T.STATUE, rng(9), birds=0.4), 0.0), T.DUR - T.STATUE, 0.5, 0.05), -32, "bed", send=0.0))

    # ------------------------------------------------ hook + lab: meows, cage clicks, purr
    add(Cue(0.61, "hook_rocket", "flash-forward rocket rising over the desert on 'launched': distant whoosh + rumble",
            lambda: (G.whoosh(2.2, rng(11), 0.5, 150, 1100, 1.0, 0.8, 0.1)
                     + _pad(modal(2.2, [(42, 0.8, 0.7), (63, 0.5, 0.45)], rng(12)), 2.2), 0.0), -8, send=0.15))
    add(Cue(9.9, "shell_taps", "fourteen cats: two soft meows, left and right, on 'fourteen cats'",
            lambda: (pan(_pad(G.clink(rng(13), 900, 0.18) * 0.7, 0.9), -0.55)
                     + np.roll(pan(_pad(G.clink(rng(14), 720, 0.18) * 0.7, 0.9), 0.55), ns(0.38), axis=1), 0.0), -14, send=0.2))
    add(Cue(7.92, "cage_clicks", "cage latches clicking as the cats are trained/chosen",
            lambda: (_pad(G.clink(rng(15), 2100, 0.12) * 0.8, 0.9)
                     + np.roll(_pad(G.clink(rng(16), 1700, 0.12) * 0.6, 0.9), ns(0.45)), 0.0), -16, p=-0.3, send=0.2))
    add(Cue(14.6, "lettuce_rustle", "the calmest cat purrs softly on 'calmest, a black and white Paris cat'",
            lambda: (_rustle(rng(17), 1.4, 3200) * 0.6, 0.0), -16, p=0.15, send=0.15))
    add(Cue(16.5, "shell_tap_soft", "one soft meow on 'Paris cat known only as C 341'",
            lambda: (G.clink(rng(18), 820, 0.16) * 0.6, 0.0), -16, p=0.35, send=0.2))

    # ------------------------------------------------ electrodes + desert prep + countdown
    add(Cue(18.5, "telemetry_beeps", "tiny electrodes: soft telemetry beeps recording her brain",
            lambda: (_beeps(rng(19), [0.0, 0.62, 1.34], [1175, 1175, 1319]), 0.0), -15, p=0.2, send=0.15))
    add(Cue(20.4, "strap_clicks", "strapped into the nose of the rocket: buckle clicks + strap creak",
            lambda: (_pad(G.clink(rng(20), 1500, 0.14) * 0.9, 1.1)
                     + np.roll(_pad(G.clink(rng(21), 1150, 0.14) * 0.8, 1.1), ns(0.4))
                     + _pad(G.creak(1.0, rng(22), 90, 150, G.CHAIN, [(0, 0), (0.4, 1), (1, 0)], 0.15, 0.03) * 0.35, 1.1), 0.0),
            -12, send=0.18))
    add(Cue(21.61, "countdown_beeps", "countdown beeps before launch (beeps only, no voice): three rising tones",
            lambda: (_beeps(rng(23), [0.0, 0.49, 0.91], [880, 880, 1319], dur=0.16), 0.0), -13, p=0.0, send=0.12))

    # ------------------------------------------------ launch, climb, weightless
    add(Cue(T.LAUNCH, "rocket_roar", "LAUNCH: the Véronique roars upward with one very confused passenger",
            lambda: (_rocket_roar(rng(24), 3.95), 0.0), -4, send=0.1))
    add(Cue(T.LAUNCH + 2.0, "wind_rush", "climb wind rush thinning toward space as she passes 150 kilometres",
            lambda: (_wind_rush(rng(25), 3.2), 0.0), -8, send=0.1))
    add(Cue(28.6, "space_heartbeat", "her soft heartbeat in the capsule while she floats weightless",
            lambda: (_heartbeat(rng(26), 6.5, period=1.15), 0.0), -15, send=0.1))
    add(Cue(33.1, "space_beep", "one soft telemetry beep on 'weightless'",
            lambda: (_beep(rng(27), 1175, 0.16), 0.0), -16, p=0.25, send=0.15))
    add(Cue(T.IMPULSES, "impulse_beeps", "tiny impulses sent to her brain: two very soft beeps",
            lambda: (_beeps(rng(28), [0.0, 0.34], [1568, 1568], dur=0.1), 0.0), -17, p=-0.2, send=0.15))

    # ------------------------------------------------ parachute descent + recovery
    add(Cue(T.PARACHUTE, "parachute_flap", "capsule falls back under a parachute: canvas flap + descent whoosh",
            lambda: (_parachute(rng(29), 1.7), 0.0), -10, send=0.15))
    add(Cue(44.6, "splashdown", "capsule touches down in the desert: soft sand thud + rustle",
            lambda: (_pad(_thud(rng(30), 1.1), 0.8) + _pad(_rustle(rng(31), 0.7, 3600) * 0.5, 0.8), 0.0), -10, send=0.18))
    add(Cue(45.7, "alive_tap", "recovered alive: one soft relieved meow",
            lambda: (G.clink(rng(32), 980, 0.2) * 0.7, 0.0), -14, p=0.2, send=0.2))

    # ------------------------------------------------ deadpan: newspapers
    add(Cue(T.NEWSPAPERS, "newspaper_rustle", "newspapers named her Felix: paper rustle",
            lambda: (_rustle(rng(33), 0.9), 0.0), -12, p=-0.25, send=0.18))
    add(Cue(T.FELIX, "newspaper_fold", "a second, drier newspaper fold on 'Felix,'",
            lambda: (_rustle(rng(34), 0.6, 4400), 0.0), -14, p=0.3, send=0.18))

    # ------------------------------------------------ swing analogy (golden)
    add(Cue(55.2, "swing_creak_fwd", "playground swing creaks forward at the top of the arc",
            lambda: (G.swing_squeak(rng(35), 0.8, fwd=True), 0.0), -14, p=-0.2, send=0.2, group="swing_creak"))
    add(Cue(56.4, "swing_creak_back", "swing creaks back through the weightless heartbeat",
            lambda: (G.swing_squeak(rng(36), 0.7, fwd=False), 0.0), -15, p=0.2, send=0.2, group="swing_creak"))
    add(Cue(T.HEARTBEAT, "swing_heartbeat", "that weightless heartbeat before you fall: soft lub-dub",
            lambda: (_heartbeat(rng(37), 1.15, period=1.05), 0.0), -14, send=0.1))
    add(Cue(58.2, "heartbeat_boomerang", "except her heartbeat lasted five minutes: heartbeat slows and fades",
            lambda: (_heartbeat(rng(38), 1.65, period=1.15, fade=0.55), 0.0), -15, send=0.1))

    # ------------------------------------------------ sad beat: deliberately NO events (respectful near-silence)

    # ------------------------------------------------ statue (golden) + final chime
    add(Cue(T.UNVEILED, "unveil_cloth", "statue unveiled in Strasbourg: soft cloth whoosh",
            lambda: (G.whoosh(1.1, rng(39), 0.35, 300, 1800, 0.9, 0.35, 0.2)
                     + _pad(_rustle(rng(40), 0.8, 4200) * 0.45, 1.1), 0.0), -14, send=0.2))
    add(Cue(63.9, "statue_steps", "quiet footsteps by the statue on 'Strasbourg'",
            lambda: (G.stroll_step(rng(41), 0.35) * 0.8, 0.0), -17, p=-0.15, send=0.2, group="statue_step"))
    add(Cue(64.4, "statue_step2", "second quiet footstep by the statue",
            lambda: (G.stroll_step(rng(42), 0.35) * 0.8, 0.0), -17, p=0.15, send=0.2, group="statue_step"))
    add(Cue(65.1, "final_chime", "soft triangle chime on the final chord: still looking up",
            lambda: (G.clink(rng(43), 2600, 0.6) * 0.7, 0.0), -12, p=0.3, send=0.25))
    return C


# ================================================================ render
def render(v_ref, on_event=None):
    """v_ref = integrated loudness of the voice stem (stereo). Returns (stereo stem, cue list with measured levels)."""
    C = cues()
    out = np.zeros((2, N))
    send = np.zeros(N)
    for c in C:
        x, anchor = c.gen()
        x = np.asarray(x, float)
        x = pan(x, c.p) if x.ndim == 1 else x
        if c.cut is not None:
            k = ns(c.cut - (c.t - anchor))
            if 0 < k < x.shape[1]:
                x = fades(x[:, :k], 0.0, 0.02)
        tgt = v_ref + c.applied
        cur = momentary_max(x) if c.kind == "event" else integrated(x)
        if np.isfinite(cur):
            x = x * dbg(tgt - cur)
        if c.lpf:
            x = lp(x, c.lpf, 1)
        c.measured = momentary_max(x) - v_ref if c.kind == "event" else integrated(x) - v_ref
        t0 = c.t - anchor
        place(out, x, t0)
        if on_event:
            on_event(c, x, t0)
        if c.send > 0:
            G._place_mono(send, c.send * x.mean(0), t0)
    field = make_ir(1.1, 77, pre=0.01, hf=1.6, early=[(0.09, 0.45, -0.5), (0.14, 0.3, 0.6), (0.23, 0.2, -0.2)])
    out += 0.55 * convolve_st(send, field)
    out = hp(out, 25, 2)
    end = ns(T.DUR - 0.12)
    out[:, end:] *= np.linspace(1, 0, N - end)[None, :] ** 2
    return out, C
