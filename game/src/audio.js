// Synthesized sound effects: no audio files, no network — every sound is a small
// WebAudio patch built at boot. Audio starts only after a user gesture (the browser
// demands it); screenshot mode never creates a context, so staged frames stay silent.

export function createSoundBank() {
  let context = null;
  let master = null;
  let enabled = true;

  function ensure() {
    if (context) return true;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, gainValue, slideTo) {
    if (!ensure() || !enabled) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, gainValue, lowpass) {
    if (!ensure() || !enabled) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() { ensure(); },
    setEnabled(value) { enabled = value; },
    punch(heavy) {
      noise(heavy ? 0.12 : 0.07, heavy ? 0.9 : 0.6, heavy ? 900 : 1600);
      tone(heavy ? 110 : 160, 0.12, 'sine', 0.8, 55);
    },
    block() {
      tone(620, 0.06, 'square', 0.25, 420);
      noise(0.04, 0.3, 3200);
    },
    whoosh() { noise(0.14, 0.35, 2400); },
    special() {
      tone(220, 0.22, 'sawtooth', 0.3, 880);
      noise(0.2, 0.25, 1800);
    },
    bell() {
      tone(880, 0.5, 'sine', 0.5);
      tone(1320, 0.4, 'sine', 0.25);
    },
    ko() {
      tone(70, 0.5, 'sine', 0.9, 38);
      noise(0.4, 0.7, 500);
    },
  };
}
