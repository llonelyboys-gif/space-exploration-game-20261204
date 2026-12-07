// audio.js — all sound is synthesized with WebAudio; no audio files.
// A low ambient pad, a thrust rumble, and short blips for scan, pickup,
// warning and discovery events.
export function createAudio() {
  let ctx = null;
  let master = null;
  let padNodes = null;
  let thrustGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function startPad() {
    if (!ctx || padNodes) return;
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const gain = ctx.createGain();
    oscA.type = 'sine';
    oscA.frequency.value = 55;
    oscB.type = 'sine';
    oscB.frequency.value = 82.5;
    gain.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    oscA.connect(gain);
    oscB.connect(gain);
    gain.connect(master);
    oscA.start();
    oscB.start();
    lfo.start();
    padNodes = { oscA, oscB, lfo, gain };
  }

  function startThrust() {
    if (!ctx || thrustGain) return;
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    thrustGain = ctx.createGain();
    thrustGain.gain.value = 0;
    src.connect(filter);
    filter.connect(thrustGain);
    thrustGain.connect(master);
    src.start();
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch {
      // Sound is garnish; never break the game loop.
    }
  }

  return {
    unlock() {
      if (ensure()) {
        if (ctx.state === 'suspended') ctx.resume();
        if (!started) {
          started = true;
          startPad();
          startThrust();
        }
      }
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    setThrust(on) {
      if (!ctx || !thrustGain) return;
      const target = on && !muted ? 0.12 : 0;
      thrustGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    },
    scan() {
      blip(660, 0.35, 'sine', 0.2, 990);
    },
    pickup() {
      blip(520, 0.12, 'triangle', 0.22);
      setTimeout(() => blip(780, 0.16, 'triangle', 0.22), 90);
    },
    discovery() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'sine', 0.2), i * 110));
    },
    warning() {
      blip(220, 0.25, 'square', 0.12, 160);
    },
    dock() {
      blip(440, 0.2, 'sine', 0.2, 660);
      setTimeout(() => blip(660, 0.3, 'sine', 0.2), 140);
    },
    land() {
      blip(300, 0.4, 'sine', 0.2, 120);
    },
  };
}
