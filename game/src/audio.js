// Emberwild — tiny original sounds, synthesized with WebAudio: no audio files, no
// network. The context only starts after a real gesture, and M mutes everything.
let audio = null;
let muted = false;

export function unlockAudio() {
  try {
    if (!audio) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      audio = new Ctor();
    }
    if (audio.state === 'suspended') void audio.resume();
  } catch {
    audio = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!audio || muted) return;
  try {
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Sound is garnish: a failure here never stops the game.
  }
}

function noise(dur, vol, low) {
  if (!audio || muted) return;
  try {
    const t = audio.currentTime;
    const len = Math.floor(audio.sampleRate * dur);
    const buffer = audio.createBuffer(1, len, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.createBufferSource();
    src.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(audio.destination);
    src.start(t);
  } catch {
    // Sound is garnish: a failure here never stops the game.
  }
}

export const sfx = {
  chop() { noise(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.12, 70); },
  pickup() { tone(660, 0.09, 'sine', 0.14, 990); },
  build() { noise(0.16, 0.2, 700); tone(220, 0.14, 'triangle', 0.12, 330); },
  hurt() { tone(220, 0.22, 'sawtooth', 0.16, 90); },
  eat() { tone(520, 0.07, 'sine', 0.12, 700); tone(780, 0.08, 'sine', 0.1, 900); },
  wolf() { tone(160, 0.5, 'sawtooth', 0.07, 320); },
  click() { tone(880, 0.05, 'sine', 0.08); },
  over() { tone(392, 0.5, 'triangle', 0.14, 196); tone(262, 0.8, 'triangle', 0.12, 131); },
};
