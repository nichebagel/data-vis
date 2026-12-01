// All sound is synthesized with Web Audio: no files to load.
window.Sound = (() => {
  let ac = null, master = null, muted = false;
  try { muted = localStorage.getItem("shepherd-muted") === "1"; } catch {}

  const rand = (a, b) => a + Math.random() * (b - a);

  function noise(seconds, brown) {
    const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * seconds), ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }

  function lfo(freq, depth, target) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.value = freq; g.gain.value = depth;
    o.connect(g).connect(target); o.start();
    return o;
  }

  function out(pan) {
    const p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
    if (p.pan) p.pan.value = Math.max(-0.7, Math.min(0.7, pan || 0));
    p.connect(master);
    return p;
  }

  // ambient wind: brown-noise body plus a faint whistling band, both gusting slowly
  function wind() {
    const body = ac.createBufferSource();
    body.buffer = noise(8, true); body.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 420; bp.Q.value = 0.5;
    const g = ac.createGain(); g.gain.value = 0;
    body.connect(bp).connect(g).connect(master); body.start();
    g.gain.linearRampToValueAtTime(0.22, ac.currentTime + 4);
    lfo(0.06, 220, bp.frequency);
    lfo(0.09, 0.08, g.gain);

    const air = ac.createBufferSource();
    air.buffer = noise(6, false); air.loop = true;
    const hp = ac.createBiquadFilter(); hp.type = "bandpass"; hp.frequency.value = 1600; hp.Q.value = 6;
    const g2 = ac.createGain(); g2.gain.value = 0;
    air.connect(hp).connect(g2).connect(master); air.start();
    g2.gain.linearRampToValueAtTime(0.012, ac.currentTime + 6);
    lfo(0.04, 500, hp.frequency);
    lfo(0.13, 0.008, g2.gain);
  }

  function init() {
    if (ac) { if (ac.state === "suspended") ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ac.destination);
    wind();
  }

  function woof(pan) {
    if (!ac) return;
    const t = ac.currentTime, k = rand(0.9, 1.12), dest = out(pan);
    const o = ac.createOscillator(); o.type = "sawtooth";
    o.frequency.setValueAtTime(560 * k, t);
    o.frequency.exponentialRampToValueAtTime(270 * k, t + 0.15);
    const f = ac.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 2.2;
    f.frequency.setValueAtTime(1300, t);
    f.frequency.exponentialRampToValueAtTime(650, t + 0.16);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(f).connect(g).connect(dest);
    o.start(t); o.stop(t + 0.22);
    // breathy onset
    const n = ac.createBufferSource(); n.buffer = noise(0.1, false);
    const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1800;
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.12, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(hp).connect(ng).connect(dest); n.start(t);
  }

  function baa(pan, vol = 1) {
    if (!ac) return;
    const t = ac.currentTime, base = rand(190, 270), dur = rand(0.45, 0.75), dest = out(pan);
    const o = ac.createOscillator(); o.type = "sawtooth";
    o.frequency.setValueAtTime(base * 0.88, t);
    o.frequency.linearRampToValueAtTime(base, t + 0.08);
    o.frequency.linearRampToValueAtTime(base * 0.9, t + dur);
    const vib = rand(6, 8.5);
    const v1 = lfo(vib, base * 0.05, o.frequency);
    const mix = ac.createGain(); mix.gain.value = 1;
    for (const [fq, q] of [[760, 5], [1180, 7], [2500, 9]]) {
      const bp = ac.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = fq; bp.Q.value = q;
      o.connect(bp).connect(mix);
    }
    const trem = ac.createGain(); trem.gain.value = 0.6;
    const v2 = lfo(vib, 0.4, trem.gain);            // the wobbly "eh-eh-eh"
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 * vol, t + 0.05);
    g.gain.setValueAtTime(0.5 * vol, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    mix.connect(trem).connect(g).connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
    v1.stop(t + dur + 0.05); v2.stop(t + dur + 0.05);
  }

  function puff(pan) {
    if (!ac) return;
    const t = ac.currentTime, dest = out(pan);
    const n = ac.createBufferSource(); n.buffer = noise(0.4, false);
    const lp = ac.createBiquadFilter(); lp.type = "lowpass";
    lp.frequency.setValueAtTime(1400, t); lp.frequency.exponentialRampToValueAtTime(250, t + 0.35);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    n.connect(lp).connect(g).connect(dest); n.start(t);
  }

  function chime() {
    if (!ac) return;
    const t0 = ac.currentTime;
    const delay = ac.createDelay(); delay.delayTime.value = 0.23;
    const fb = ac.createGain(); fb.gain.value = 0.35;
    delay.connect(fb).connect(delay); delay.connect(master);
    [523.25, 659.25, 783.99, 987.77, 1046.5].forEach((f, i) => {
      const t = t0 + i * 0.11;
      const o = ac.createOscillator(); o.type = i % 2 ? "triangle" : "sine"; o.frequency.value = f;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.13, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.connect(g); g.connect(master); g.connect(delay);
      o.start(t); o.stop(t + 1.5);
    });
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem("shepherd-muted", m ? "1" : "0"); } catch {}
    if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.1);
  }

  return { init, woof, baa, puff, chime, setMuted, get muted() { return muted; } };
})();
