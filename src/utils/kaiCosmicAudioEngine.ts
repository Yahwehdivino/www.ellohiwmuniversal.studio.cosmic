import type {
  ConstellationId,
  CosmicViewMode,
  StellarModeId,
} from '../config/kaiConstellations';

export interface ConstellationAudioProfile {
  tuningHzLabel: string;
  droneFrequencies: number[];
  scaleFrequencies: number[];
  signatureMotifIndices: number[];
  waveform: OscillatorType;
  baseCutoffHz: number;
  windLevel: number;
}

export const CONSTELLATION_AUDIO_PROFILES: Record<ConstellationId, ConstellationAudioProfile> = {
  kai: {
    tuningHzLabel: '432 Hz',
    droneFrequencies: [108.0, 216.0, 324.0, 432.0],
    scaleFrequencies: [432.0, 486.0, 528.0, 648.0, 729.0, 864.0],
    signatureMotifIndices: [0, 2, 3, 5],
    waveform: 'sine',
    baseCutoffHz: 780,
    windLevel: 0.14,
  },
  orion: {
    tuningHzLabel: '256 Hz',
    droneFrequencies: [128.0, 192.0, 256.0, 384.0],
    scaleFrequencies: [256.0, 320.0, 384.0, 512.0, 576.0, 768.0],
    signatureMotifIndices: [2, 3, 4],
    waveform: 'triangle',
    baseCutoffHz: 620,
    windLevel: 0.2,
  },
  cassiopeia: {
    tuningHzLabel: '528 Hz',
    droneFrequencies: [132.0, 198.0, 330.0, 528.0],
    scaleFrequencies: [528.0, 594.0, 660.0, 792.0, 891.0, 990.0],
    signatureMotifIndices: [0, 2, 1, 3, 5],
    waveform: 'sine',
    baseCutoffHz: 940,
    windLevel: 0.13,
  },
  lyra: {
    tuningHzLabel: '639 Hz',
    droneFrequencies: [160.0, 240.0, 320.0, 480.0],
    scaleFrequencies: [480.0, 540.0, 639.0, 720.0, 960.0, 1080.0],
    signatureMotifIndices: [0, 2, 3, 4, 5],
    waveform: 'triangle',
    baseCutoffHz: 1080,
    windLevel: 0.11,
  },
  pleiades: {
    tuningHzLabel: '741 Hz',
    droneFrequencies: [185.25, 277.88, 370.5, 555.75],
    scaleFrequencies: [555.75, 660.0, 741.0, 888.0, 990.0, 1111.5],
    signatureMotifIndices: [0, 1, 2, 4, 5],
    waveform: 'sine',
    baseCutoffHz: 1120,
    windLevel: 0.16,
  },
};

export const KAI_COSMIC_AUDIO_STARTED_EVENT = 'ellohiwm:kai-cosmic-audio-started';
export const PORTAL_AMBIENT_AUDIO_STARTED_EVENT = 'ellohiwm:portal-ambient-audio-started';

interface DroneVoice {
  osc: OscillatorNode;
  shimmerOsc: OscillatorNode;
  gain: GainNode;
  panner: StereoPannerNode | null;
}

function createSolarWindBuffer(ctx: AudioContext, durationSec = 6): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const frames = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, frames, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const out = buffer.getChannelData(ch);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < frames; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }

    const fade = Math.floor(sampleRate * 0.2);
    for (let i = 0; i < fade; i += 1) {
      const r = i / fade;
      const tail = frames - fade + i;
      out[i] = out[i] * r + out[tail] * (1 - r);
    }
  }
  return buffer;
}

export class KaiCosmicAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;
  private delayLeft: DelayNode | null = null;
  private delayRight: DelayNode | null = null;
  private feedbackLeft: GainNode | null = null;
  private feedbackRight: GainNode | null = null;
  private filterLfo: OscillatorNode | null = null;
  private filterLfoGain: GainNode | null = null;
  private spatialLfo: OscillatorNode | null = null;
  private spatialLfoGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  private droneVoices: DroneVoice[] = [];
  private chimeTimer: number | null = null;
  private suspendTimer: number | null = null;

  private active = false;
  private constellation: ConstellationId = 'kai';
  private stellarMode: StellarModeId = 'harmony';
  private viewMode: CosmicViewMode = 'zenith';
  private volume = 0.42;
  private chimeStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;

      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = 780;
      padFilter.Q.value = 0.9;

      // Cross-fed celestial hall delay
      const delayLeft = ctx.createDelay(1.5);
      const delayRight = ctx.createDelay(1.5);
      delayLeft.delayTime.value = 0.44;
      delayRight.delayTime.value = 0.63;

      const feedbackLeft = ctx.createGain();
      const feedbackRight = ctx.createGain();
      feedbackLeft.gain.value = 0.48;
      feedbackRight.gain.value = 0.48;

      const dampFilter = ctx.createBiquadFilter();
      dampFilter.type = 'lowpass';
      dampFilter.frequency.value = 2100;

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.42;

      delayLeft.connect(feedbackLeft);
      feedbackLeft.connect(dampFilter);
      dampFilter.connect(delayRight);
      delayRight.connect(feedbackRight);
      feedbackRight.connect(delayLeft);

      delayLeft.connect(wetGain);
      delayRight.connect(wetGain);

      // Slow breathing cosmic filter LFO
      const filterLfo = ctx.createOscillator();
      filterLfo.type = 'sine';
      filterLfo.frequency.value = 0.09;
      const filterLfoGain = ctx.createGain();
      filterLfoGain.gain.value = 180;
      filterLfo.connect(filterLfoGain);
      filterLfoGain.connect(padFilter.frequency);
      filterLfo.start();

      // Gentle 3D spatial orbit pan LFO (modulated up in 3D view, 0 in Zenithal)
      const spatialLfo = ctx.createOscillator();
      spatialLfo.type = 'sine';
      spatialLfo.frequency.value = 0.11;
      const spatialLfoGain = ctx.createGain();
      spatialLfoGain.gain.value = 0;
      spatialLfo.connect(spatialLfoGain);
      spatialLfo.start();

      // Ethereal solar wind bed
      const windBuffer = createSolarWindBuffer(ctx, 6);
      const windSource = ctx.createBufferSource();
      windSource.buffer = windBuffer;
      windSource.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 420;
      windFilter.Q.value = 1.4;

      const windGain = ctx.createGain();
      windGain.gain.value = 0.0001;

      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(masterGain);
      windGain.connect(delayLeft);
      windSource.start();

      padFilter.connect(masterGain);
      padFilter.connect(delayLeft);
      wetGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.masterGain = masterGain;
      this.padFilter = padFilter;
      this.delayLeft = delayLeft;
      this.delayRight = delayRight;
      this.feedbackLeft = feedbackLeft;
      this.feedbackRight = feedbackRight;
      this.filterLfo = filterLfo;
      this.filterLfoGain = filterLfoGain;
      this.spatialLfo = spatialLfo;
      this.spatialLfoGain = spatialLfoGain;
      this.windSource = windSource;
      this.windFilter = windFilter;
      this.windGain = windGain;
    }

    return this.ctx;
  }

  private getEffectiveGain(): number {
    const clamped = Math.max(0, Math.min(1, this.volume));
    return Math.max(0.0001, clamped * clamped * 0.44);
  }

  private clearDroneVoices(immediate = false): void {
    const ctx = this.ctx;
    const voices = this.droneVoices;
    this.droneVoices = [];
    if (!ctx) return;

    const now = ctx.currentTime;
    for (const v of voices) {
      try {
        v.gain.gain.cancelScheduledValues(now);
        v.gain.gain.setValueAtTime(Math.max(v.gain.gain.value, 0.0001), now);
        if (immediate) {
          v.osc.stop();
          v.shimmerOsc.stop();
          v.osc.disconnect();
          v.shimmerOsc.disconnect();
          v.gain.disconnect();
          v.panner?.disconnect();
        } else {
          v.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
          window.setTimeout(() => {
            try {
              v.osc.stop();
              v.shimmerOsc.stop();
              v.osc.disconnect();
              v.shimmerOsc.disconnect();
              v.gain.disconnect();
              v.panner?.disconnect();
            } catch {
              // Ignore already stopped oscillators
            }
          }, 820);
        }
      } catch {
        // Ignore teardown errors
      }
    }
  }

  private buildDroneForConstellation(id: ConstellationId): void {
    const ctx = this.ctx;
    const padFilter = this.padFilter;
    if (!ctx || !padFilter) return;

    const profile = CONSTELLATION_AUDIO_PROFILES[id];
    const now = ctx.currentTime;
    const perVoiceGain = 0.16 / Math.max(1, profile.droneFrequencies.length);

    profile.droneFrequencies.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.detune.value = idx % 2 === 0 ? -3.5 : 3.5;

      const shimmerOsc = ctx.createOscillator();
      shimmerOsc.type = profile.waveform;
      shimmerOsc.frequency.value = freq * (idx === 0 ? 1.002 : 2.0);
      shimmerOsc.detune.value = idx % 2 === 0 ? 4.5 : -4.5;

      const shimmerGain = ctx.createGain();
      shimmerGain.gain.value = idx === 0 ? 0.24 : 0.11;

      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.exponentialRampToValueAtTime(perVoiceGain, now + 1.35 + idx * 0.18);

      let panner: StereoPannerNode | null = null;
      if (typeof ctx.createStereoPanner === 'function') {
        panner = ctx.createStereoPanner();
        const basePan = ((idx % 2 === 0 ? -1 : 1) * (0.18 + idx * 0.08));
        panner.pan.value = this.viewMode === '3d' ? basePan * 1.45 : basePan * 0.45;
        if (this.spatialLfoGain) {
          this.spatialLfoGain.connect(panner.pan);
        }
      }

      osc.connect(voiceGain);
      shimmerOsc.connect(shimmerGain);
      shimmerGain.connect(voiceGain);

      if (panner) {
        voiceGain.connect(panner);
        panner.connect(padFilter);
      } else {
        voiceGain.connect(padFilter);
      }

      osc.start(now);
      shimmerOsc.start(now);

      this.droneVoices.push({ osc, shimmerOsc, gain: voiceGain, panner });
    });

    this.applyAtmosphereParams();
  }

  private applyAtmosphereParams(): void {
    const ctx = this.ctx;
    if (!ctx || !this.padFilter || !this.feedbackLeft || !this.feedbackRight) return;

    const profile = CONSTELLATION_AUDIO_PROFILES[this.constellation];
    const now = ctx.currentTime;

    const modeCutoffFactor =
      this.stellarMode === 'aurea'
        ? 1.24
        : this.stellarMode === 'cosmos'
          ? 0.72
          : this.stellarMode === 'flux'
            ? 1.48
            : 1.0;

    const modeFeedback =
      this.stellarMode === 'cosmos'
        ? 0.58
        : this.stellarMode === 'flux'
          ? 0.54
          : this.stellarMode === 'aurea'
            ? 0.5
            : 0.46;

    const lfoRate =
      this.stellarMode === 'flux'
        ? 0.22
        : this.stellarMode === 'aurea'
          ? 0.12
          : this.stellarMode === 'cosmos'
            ? 0.06
            : 0.09;

    const lfoDepth = this.stellarMode === 'flux' ? 320 : this.stellarMode === 'aurea' ? 230 : 170;

    this.padFilter.frequency.setTargetAtTime(profile.baseCutoffHz * modeCutoffFactor, now, 0.45);
    this.feedbackLeft.gain.setTargetAtTime(modeFeedback, now, 0.45);
    this.feedbackRight.gain.setTargetAtTime(modeFeedback, now, 0.45);

    if (this.filterLfo && this.filterLfoGain) {
      this.filterLfo.frequency.setTargetAtTime(lfoRate, now, 0.4);
      this.filterLfoGain.gain.setTargetAtTime(lfoDepth, now, 0.4);
    }

    if (this.windGain && this.windFilter) {
      const windScale =
        this.stellarMode === 'cosmos'
          ? 1.45
          : this.stellarMode === 'flux'
            ? 1.3
            : this.stellarMode === 'aurea'
              ? 0.85
              : 1.0;
      const windTarget = this.active ? profile.windLevel * windScale : 0.0001;
      this.windGain.gain.setTargetAtTime(Math.max(0.0001, windTarget), now, 0.5);
      this.windFilter.frequency.setTargetAtTime(
        this.viewMode === '3d' ? 540 : 390,
        now,
        0.45
      );
    }

    if (this.spatialLfoGain) {
      this.spatialLfoGain.gain.setTargetAtTime(this.viewMode === '3d' ? 0.36 : 0.06, now, 0.55);
    }
  }

  private playStarChime(freq: number, delaySec = 0, pan = 0, peakGain = 0.095, duration = 3.2): void {
    const ctx = this.ctx;
    const masterGain = this.masterGain;
    const delayLeft = this.delayLeft;
    if (!ctx || !masterGain || !delayLeft || !this.active) return;

    const start = ctx.currentTime + delaySec;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2.0, start);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.16;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, start);
    filter.frequency.exponentialRampToValueAtTime(720, start + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(peakGain, start + 0.045);
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, pan)), start);
      env.connect(panner);
      panner.connect(masterGain);
      panner.connect(delayLeft);
    } else {
      env.connect(masterGain);
      env.connect(delayLeft);
    }

    osc.start(start);
    overtone.start(start);
    osc.stop(start + duration + 0.15);
    overtone.stop(start + duration + 0.15);
  }

  private scheduleCosmicChimes(): void {
    if (this.chimeTimer !== null) {
      window.clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    if (!this.active) return;

    const intervalMs =
      this.stellarMode === 'flux'
        ? 2100
        : this.stellarMode === 'aurea'
          ? 2900
          : this.stellarMode === 'cosmos'
            ? 3800
            : 3300;

    this.chimeTimer = window.setInterval(() => {
      if (!this.active) return;
      const profile = CONSTELLATION_AUDIO_PROFILES[this.constellation];
      const freq = profile.scaleFrequencies[this.chimeStep % profile.scaleFrequencies.length];
      const pan =
        this.viewMode === '3d'
          ? Math.sin(this.chimeStep * 1.35) * 0.65
          : Math.sin(this.chimeStep * 1.1) * 0.28;
      this.chimeStep += 1;
      this.playStarChime(freq, 0, pan, 0.078, 3.4);
    }, intervalMs);
  }

  public playConstellationSignature(id: ConstellationId): void {
    if (!this.active) return;
    const profile = CONSTELLATION_AUDIO_PROFILES[id];
    const spacing = this.stellarMode === 'flux' ? 0.13 : 0.19;
    profile.signatureMotifIndices.forEach((scaleIdx, idx) => {
      const freq = profile.scaleFrequencies[scaleIdx % profile.scaleFrequencies.length];
      const pan =
        profile.signatureMotifIndices.length > 1
          ? -0.45 + (0.9 * idx) / (profile.signatureMotifIndices.length - 1)
          : 0;
      this.playStarChime(freq, idx * spacing, pan, 0.085, 3.0);
    });
  }

  public playPulseChime(normalizedX = 0): void {
    if (!this.active) return;
    const profile = CONSTELLATION_AUDIO_PROFILES[this.constellation];
    const idx = Math.floor(((normalizedX + 1) * 0.5) * profile.scaleFrequencies.length);
    const safeIdx = Math.max(0, Math.min(profile.scaleFrequencies.length - 1, idx));
    const freq = profile.scaleFrequencies[safeIdx];
    this.playStarChime(freq, 0, normalizedX * 0.55, 0.072, 2.5);
  }

  public playModeShiftSwell(): void {
    if (!this.active) return;
    const profile = CONSTELLATION_AUDIO_PROFILES[this.constellation];
    const f1 = profile.scaleFrequencies[0];
    const f2 = profile.scaleFrequencies[Math.min(2, profile.scaleFrequencies.length - 1)];
    this.playStarChime(f1, 0, -0.25, 0.06, 2.2);
    this.playStarChime(f2, 0.12, 0.25, 0.065, 2.6);
  }

  public async start(
    constellation: ConstellationId,
    stellarMode: StellarModeId,
    viewMode: CosmicViewMode
  ): Promise<boolean> {
    this.constellation = constellation;
    this.stellarMode = stellarMode;
    this.viewMode = viewMode;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    if (this.suspendTimer !== null) {
      window.clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    this.active = true;
    this.clearDroneVoices(false);
    this.buildDroneForConstellation(constellation);

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
    this.masterGain.gain.exponentialRampToValueAtTime(this.getEffectiveGain(), now + 0.8);

    this.playConstellationSignature(constellation);
    this.scheduleCosmicChimes();

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(KAI_COSMIC_AUDIO_STARTED_EVENT));
    }

    return true;
  }

  public stop(): void {
    if (!this.active) return;
    this.active = false;

    if (this.chimeTimer !== null) {
      window.clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }

    const ctx = this.ctx;
    const masterGain = this.masterGain;
    if (!ctx || !masterGain) return;

    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }

    this.clearDroneVoices(false);
    this.suspendTimer = window.setTimeout(() => {
      if (!this.active && this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    }, 620);
  }

  public setConstellation(id: ConstellationId): void {
    if (this.constellation === id) return;
    this.constellation = id;
    this.chimeStep = 0;
    if (!this.active) return;

    this.clearDroneVoices(false);
    this.buildDroneForConstellation(id);
    this.playConstellationSignature(id);
  }

  public setStellarMode(mode: StellarModeId): void {
    if (this.stellarMode === mode) return;
    this.stellarMode = mode;
    if (!this.active) return;

    this.applyAtmosphereParams();
    this.scheduleCosmicChimes();
    this.playModeShiftSwell();
  }

  public setViewMode(mode: CosmicViewMode): void {
    if (this.viewMode === mode) return;
    this.viewMode = mode;
    if (!this.active) return;

    this.applyAtmosphereParams();
    this.playModeShiftSwell();
  }

  public dispose(): void {
    this.active = false;
    if (this.chimeTimer !== null) {
      window.clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    if (this.suspendTimer !== null) {
      window.clearTimeout(this.suspendTimer);
      this.suspendTimer = null;
    }
    this.clearDroneVoices(true);
    try {
      this.filterLfo?.stop();
      this.spatialLfo?.stop();
      this.windSource?.stop();
    } catch {
      // Ignore already stopped sources
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
