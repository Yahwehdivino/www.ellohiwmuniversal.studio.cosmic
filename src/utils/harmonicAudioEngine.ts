export type NatureSoundType = 'none' | 'ocean' | 'river' | 'rain';
export type AmbientTrackCategory = 'nature' | 'audio';
export type AmbientTrackMode = 'ocean' | 'river' | 'rain' | 'breeze' | 'night' | 'meadow' | 'audio';

export type EqBandId = 'sub' | 'warmth' | 'mid' | 'presence' | 'air';

export interface EqBandConfig {
  id: EqBandId;
  freqHz: number;
  freqLabel: string;
  labelEs: string;
  labelEn: string;
  type: BiquadFilterType;
  q: number;
}

export type EqGains = Record<EqBandId, number>;

export interface EqPreset {
  id: string;
  labelEs: string;
  labelEn: string;
  gains: EqGains;
  toneCutoffHz: number;
  spatialDepth: number;
}

export const EQ_BANDS: EqBandConfig[] = [
  {
    id: 'sub',
    freqHz: 60,
    freqLabel: '60 Hz',
    labelEs: 'Subgraves',
    labelEn: 'Sub Bass',
    type: 'lowshelf',
    q: 0.7,
  },
  {
    id: 'warmth',
    freqHz: 220,
    freqLabel: '220 Hz',
    labelEs: 'Calidez',
    labelEn: 'Warmth',
    type: 'peaking',
    q: 0.9,
  },
  {
    id: 'mid',
    freqHz: 1000,
    freqLabel: '1 kHz',
    labelEs: 'Medios',
    labelEn: 'Midrange',
    type: 'peaking',
    q: 1.0,
  },
  {
    id: 'presence',
    freqHz: 3800,
    freqLabel: '3.8 kHz',
    labelEs: 'Presencia',
    labelEn: 'Presence',
    type: 'peaking',
    q: 1.1,
  },
  {
    id: 'air',
    freqHz: 9500,
    freqLabel: '9.5 kHz',
    labelEs: 'Aire',
    labelEn: 'Air',
    type: 'highshelf',
    q: 0.7,
  },
];

export const DEFAULT_EQ_GAINS: EqGains = {
  sub: 0,
  warmth: 0,
  mid: 0,
  presence: 0,
  air: 0,
};

export const EQ_PRESETS: EqPreset[] = [
  {
    id: 'natural',
    labelEs: 'Natural',
    labelEn: 'Natural',
    gains: { sub: 0, warmth: 0, mid: 0, presence: 0, air: 0 },
    toneCutoffHz: 12000,
    spatialDepth: 0.35,
  },
  {
    id: 'warm',
    labelEs: 'Cálido',
    labelEn: 'Warm',
    gains: { sub: 3, warmth: 3.5, mid: -1, presence: -2.5, air: -4 },
    toneCutoffHz: 5200,
    spatialDepth: 0.45,
  },
  {
    id: 'crisp',
    labelEs: 'Cristalino',
    labelEn: 'Crisp',
    gains: { sub: -1, warmth: -1, mid: 0, presence: 2.5, air: 4.5 },
    toneCutoffHz: 16000,
    spatialDepth: 0.3,
  },
  {
    id: 'sleep',
    labelEs: 'Descanso',
    labelEn: 'Deep Rest',
    gains: { sub: 4.5, warmth: 2.5, mid: -2.5, presence: -5, air: -7 },
    toneCutoffHz: 2800,
    spatialDepth: 0.55,
  },
  {
    id: 'focus',
    labelEs: 'Enfoque',
    labelEn: 'Focus',
    gains: { sub: 1, warmth: 0.5, mid: 1.5, presence: 2, air: 1 },
    toneCutoffHz: 9500,
    spatialDepth: 0.22,
  },
];

export interface AmbientMelodyTrack {
  id: string;
  index: string;
  category: AmbientTrackCategory;
  mode: AmbientTrackMode;
  audioUrl?: string;
  titleEs: string;
  titleEn: string;
  tuningLabel: string;
  moodEs: string;
  moodEn: string;
  divisionRef: string;
}

export const AMBIENT_MELODY_TRACKS: AmbientMelodyTrack[] = [
  {
    id: 'ocean-waves',
    index: '01',
    category: 'nature',
    mode: 'ocean',
    titleEs: 'Olas del Mar',
    titleEn: 'Ocean Waves',
    tuningLabel: 'Naturaleza',
    moodEs: 'Oleaje oceánico relajante',
    moodEn: 'Soothing coastal surf',
    divisionRef: 'Universal Wellness',
  },
  {
    id: 'serene-river',
    index: '02',
    category: 'nature',
    mode: 'river',
    titleEs: 'Río Sereno',
    titleEn: 'Serene River',
    tuningLabel: 'Naturaleza',
    moodEs: 'Corriente de agua cristalina',
    moodEn: 'Gentle flowing stream',
    divisionRef: 'Universal Wellness',
  },
  {
    id: 'forest-rain',
    index: '03',
    category: 'nature',
    mode: 'rain',
    titleEs: 'Lluvia en el Bosque',
    titleEn: 'Gentle Forest Rain',
    tuningLabel: 'Naturaleza',
    moodEs: 'Lluvia cálida sobre hojas',
    moodEn: 'Warm rain on leaves',
    divisionRef: 'Universal Wellness',
  },
  {
    id: 'mountain-breeze',
    index: '04',
    category: 'nature',
    mode: 'breeze',
    titleEs: 'Brisa de Montaña',
    titleEn: 'Mountain Breeze',
    tuningLabel: 'Naturaleza',
    moodEs: 'Viento suave entre pinos',
    moodEn: 'Soft wind through pines',
    divisionRef: 'Universal Wellness',
  },
  {
    id: 'night-forest',
    index: '05',
    category: 'nature',
    mode: 'night',
    titleEs: 'Bosque Nocturno',
    titleEn: 'Night Forest',
    tuningLabel: 'Naturaleza',
    moodEs: 'Noche serena y grillos lejanos',
    moodEn: 'Calm night & distant crickets',
    divisionRef: 'Universal Wellness',
  },
  {
    id: 'dawn-meadow',
    index: '06',
    category: 'nature',
    mode: 'meadow',
    titleEs: 'Amanecer en el Valle',
    titleEn: 'Dawn Meadow',
    tuningLabel: 'Naturaleza',
    moodEs: 'Brisa matinal y aves suaves',
    moodEn: 'Morning breeze & gentle birds',
    divisionRef: 'ELLOHIWM® UNIVERSAL ESSENCE CORPORATION',
  },
  {
    id: 'limpieza-astral',
    index: '07',
    category: 'audio',
    mode: 'audio',
    audioUrl: '/assets/aistudio/Limpieza_Astral___Corte_de_Influencias__1_2_min__64df1171.mp3',
    titleEs: 'Limpieza Astral · Corte de Influencias',
    titleEn: 'Astral Cleansing · Release of Influences',
    tuningLabel: 'Audio',
    moodEs: 'Piano y cuerdas en bucle',
    moodEn: 'Piano & strings loop',
    divisionRef: 'Universal Wellness',
  },
];

interface NatureVoiceGraph {
  kind: AmbientTrackMode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  outGain: GainNode;
  eventTimer?: number;
}

function createStereoPinkNoiseBuffer(ctx: AudioContext, durationSec = 10): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, frameCount, sampleRate);

  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < frameCount; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
      data[i] = pink;
    }

    const fadeSamples = Math.floor(sampleRate * 0.2);
    for (let i = 0; i < fadeSamples; i += 1) {
      const ratio = i / fadeSamples;
      const tailIdx = frameCount - fadeSamples + i;
      data[i] = data[i] * ratio + data[tailIdx] * (1 - ratio);
    }
  }

  return buffer;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export class HarmonicAudioEngine {
  private ctx: AudioContext | null = null;
  private natureBus: GainNode | null = null;
  private eqFilters: Partial<Record<EqBandId, BiquadFilterNode>> = {};
  private toneFilter: BiquadFilterNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private delayLeft: DelayNode | null = null;
  private delayRight: DelayNode | null = null;
  private pannerNode: StereoPannerNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  private natureGraph: NatureVoiceGraph | null = null;
  private blendGraph: NatureVoiceGraph | null = null;
  private unifiedGraphs: NatureVoiceGraph[] = [];
  private unifiedMode = false;
  private fadeStopTimer: number | null = null;
  private decodedBuffers = new Map<string, AudioBuffer>();
  private audioLoadToken = 0;
  private activeAudioTrackId: string | null = null;
  private loadingListener: ((loading: boolean) => void) | null = null;

  private activeTrack: AmbientMelodyTrack = AMBIENT_MELODY_TRACKS[0];
  private natureBlend: NatureSoundType = 'none';
  private eqGains: EqGains = { ...DEFAULT_EQ_GAINS };
  private toneCutoffHz = 12000;
  private spatialDepth = 0.35;
  private stereoPan = 0;
  private playing = false;
  private volume = 0.45;
  private muted = false;
  private frequencyBuffer: Uint8Array<ArrayBuffer> | null = null;

  public setLoadingListener(cb: ((loading: boolean) => void) | null): void {
    this.loadingListener = cb;
  }

  private emitLoading(loading: boolean): void {
    this.loadingListener?.(loading);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const natureBus = ctx.createGain();
      natureBus.gain.value = 1.0;

      // 5-band Equalizer chain
      let currentNode: AudioNode = natureBus;
      for (const band of EQ_BANDS) {
        const filter = ctx.createBiquadFilter();
        filter.type = band.type;
        filter.frequency.value = band.freqHz;
        filter.Q.value = band.q;
        filter.gain.value = this.eqGains[band.id];
        currentNode.connect(filter);
        currentNode = filter;
        this.eqFilters[band.id] = filter;
      }

      // Warmth / Air master lowpass tone shaper
      const toneFilter = ctx.createBiquadFilter();
      toneFilter.type = 'lowpass';
      toneFilter.frequency.value = clamp(this.toneCutoffHz, 1200, 18000);
      toneFilter.Q.value = 0.55;
      currentNode.connect(toneFilter);

      // Dry / Wet ambient stereo space (gentle cross-fed delay)
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.92;

      const delayLeft = ctx.createDelay(1.2);
      const delayRight = ctx.createDelay(1.2);
      delayLeft.delayTime.value = 0.29;
      delayRight.delayTime.value = 0.43;

      const feedbackLeft = ctx.createGain();
      const feedbackRight = ctx.createGain();
      feedbackLeft.gain.value = 0.34;
      feedbackRight.gain.value = 0.32;

      const damping = ctx.createBiquadFilter();
      damping.type = 'lowpass';
      damping.frequency.value = 2400;

      const wetGain = ctx.createGain();
      wetGain.gain.value = this.spatialDepth * 0.42;

      delayLeft.connect(feedbackLeft);
      feedbackLeft.connect(damping);
      damping.connect(delayRight);
      delayRight.connect(feedbackRight);
      feedbackRight.connect(delayLeft);

      delayLeft.connect(wetGain);
      delayRight.connect(wetGain);

      toneFilter.connect(dryGain);
      toneFilter.connect(delayLeft);

      const postSpaceBus = ctx.createGain();
      postSpaceBus.gain.value = 1.0;
      dryGain.connect(postSpaceBus);
      wetGain.connect(postSpaceBus);

      let preMasterNode: AudioNode = postSpaceBus;
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = clamp(this.stereoPan, -1, 1);
        postSpaceBus.connect(panner);
        preMasterNode = panner;
        this.pannerNode = panner;
      }

      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 18;
      limiter.ratio.value = 4;
      limiter.attack.value = 0.02;
      limiter.release.value = 0.25;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.8;

      preMasterNode.connect(limiter);
      limiter.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      this.natureBus = natureBus;
      this.toneFilter = toneFilter;
      this.dryGain = dryGain;
      this.wetGain = wetGain;
      this.delayLeft = delayLeft;
      this.delayRight = delayRight;
      this.masterGain = masterGain;
      this.analyser = analyser;
      this.pinkNoiseBuffer = createStereoPinkNoiseBuffer(ctx, 10);
      this.frequencyBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    }

    return this.ctx;
  }

  private getEffectiveGain(): number {
    if (this.muted) return 0.0001;
    const clamped = clamp(this.volume, 0, 1);
    return Math.max(0.0001, clamped * clamped * 0.56);
  }

  private disposeGraph(graph: NatureVoiceGraph | null, immediate = false): void {
    const ctx = this.ctx;
    if (!ctx || !graph) return;

    if (graph.eventTimer !== undefined) {
      window.clearInterval(graph.eventTimer);
    }

    const now = ctx.currentTime;
    const teardown = () => {
      graph.sources.forEach((src) => {
        try {
          src.stop();
        } catch {
          // Ignore already stopped source
        }
      });
      graph.nodes.forEach((node) => {
        try {
          node.disconnect();
        } catch {
          // Ignore already disconnected node
        }
      });
    };

    try {
      graph.outGain.gain.cancelScheduledValues(now);
      graph.outGain.gain.setValueAtTime(Math.max(graph.outGain.gain.value, 0.0001), now);
      if (immediate) {
        teardown();
      } else {
        graph.outGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        window.setTimeout(teardown, 620);
      }
    } catch {
      teardown();
    }
  }

  private buildOceanGraph(targetGain: number): NatureVoiceGraph | null {
    const ctx = this.ctx;
    const bus = this.natureBus;
    const buffer = this.pinkNoiseBuffer;
    if (!ctx || !bus || !buffer) return null;

    const now = ctx.currentTime;
    const bodySrc = ctx.createBufferSource();
    bodySrc.buffer = buffer;
    bodySrc.loop = true;

    const surfFilter = ctx.createBiquadFilter();
    surfFilter.type = 'lowpass';
    surfFilter.frequency.value = 420;
    surfFilter.Q.value = 0.7;

    const swellGain = ctx.createGain();
    swellGain.gain.value = 0.62;

    const waveLfo = ctx.createOscillator();
    waveLfo.type = 'sine';
    waveLfo.frequency.value = 0.09;

    const waveFilterDepth = ctx.createGain();
    waveFilterDepth.gain.value = 280;

    const waveAmpDepth = ctx.createGain();
    waveAmpDepth.gain.value = 0.36;

    waveLfo.connect(waveFilterDepth);
    waveFilterDepth.connect(surfFilter.frequency);
    waveLfo.connect(waveAmpDepth);
    waveAmpDepth.connect(swellGain.gain);

    const tideLfo = ctx.createOscillator();
    tideLfo.type = 'sine';
    tideLfo.frequency.value = 0.038;
    const tideFilterDepth = ctx.createGain();
    tideFilterDepth.gain.value = 135;
    tideLfo.connect(tideFilterDepth);
    tideFilterDepth.connect(surfFilter.frequency);

    const foamFilter = ctx.createBiquadFilter();
    foamFilter.type = 'bandpass';
    foamFilter.frequency.value = 1280;
    foamFilter.Q.value = 0.85;

    const foamGain = ctx.createGain();
    foamGain.gain.value = 0.16;

    const foamLfoDepth = ctx.createGain();
    foamLfoDepth.gain.value = 0.12;
    waveLfo.connect(foamLfoDepth);
    foamLfoDepth.connect(foamGain.gain);

    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, targetGain), now + 1.15);

    bodySrc.connect(surfFilter);
    surfFilter.connect(swellGain);
    swellGain.connect(outGain);

    bodySrc.connect(foamFilter);
    foamFilter.connect(foamGain);
    foamGain.connect(outGain);

    outGain.connect(bus);

    bodySrc.start(now);
    waveLfo.start(now);
    tideLfo.start(now);

    return {
      kind: 'ocean',
      sources: [bodySrc, waveLfo, tideLfo],
      nodes: [
        bodySrc,
        surfFilter,
        swellGain,
        waveLfo,
        waveFilterDepth,
        waveAmpDepth,
        tideLfo,
        tideFilterDepth,
        foamFilter,
        foamGain,
        foamLfoDepth,
        outGain,
      ],
      outGain,
    };
  }

  private buildRiverGraph(targetGain: number): NatureVoiceGraph | null {
    const ctx = this.ctx;
    const bus = this.natureBus;
    const buffer = this.pinkNoiseBuffer;
    if (!ctx || !bus || !buffer) return null;

    const now = ctx.currentTime;
    const streamSrc = ctx.createBufferSource();
    streamSrc.buffer = buffer;
    streamSrc.loop = true;

    const bedFilter = ctx.createBiquadFilter();
    bedFilter.type = 'lowpass';
    bedFilter.frequency.value = 480;
    bedFilter.Q.value = 0.6;

    const bedGain = ctx.createGain();
    bedGain.gain.value = 0.56;

    const rippleBand1 = ctx.createBiquadFilter();
    rippleBand1.type = 'bandpass';
    rippleBand1.frequency.value = 1140;
    rippleBand1.Q.value = 1.4;

    const rippleGain1 = ctx.createGain();
    rippleGain1.gain.value = 0.28;

    const rippleLfo1 = ctx.createOscillator();
    rippleLfo1.type = 'sine';
    rippleLfo1.frequency.value = 0.34;
    const rippleLfo1Depth = ctx.createGain();
    rippleLfo1Depth.gain.value = 340;
    rippleLfo1.connect(rippleLfo1Depth);
    rippleLfo1Depth.connect(rippleBand1.frequency);

    const rippleBand2 = ctx.createBiquadFilter();
    rippleBand2.type = 'bandpass';
    rippleBand2.frequency.value = 2360;
    rippleBand2.Q.value = 1.75;

    const rippleGain2 = ctx.createGain();
    rippleGain2.gain.value = 0.16;

    const rippleLfo2 = ctx.createOscillator();
    rippleLfo2.type = 'sine';
    rippleLfo2.frequency.value = 0.56;
    const rippleLfo2Depth = ctx.createGain();
    rippleLfo2Depth.gain.value = 540;
    rippleLfo2.connect(rippleLfo2Depth);
    rippleLfo2Depth.connect(rippleBand2.frequency);

    const flowLfo = ctx.createOscillator();
    flowLfo.type = 'sine';
    flowLfo.frequency.value = 0.16;
    const flowAmpDepth = ctx.createGain();
    flowAmpDepth.gain.value = 0.09;
    flowLfo.connect(flowAmpDepth);
    flowAmpDepth.connect(bedGain.gain);

    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, targetGain), now + 1.0);

    streamSrc.connect(bedFilter);
    bedFilter.connect(bedGain);
    bedGain.connect(outGain);

    streamSrc.connect(rippleBand1);
    rippleBand1.connect(rippleGain1);
    rippleGain1.connect(outGain);

    streamSrc.connect(rippleBand2);
    rippleBand2.connect(rippleGain2);
    rippleGain2.connect(outGain);

    outGain.connect(bus);

    streamSrc.start(now);
    rippleLfo1.start(now);
    rippleLfo2.start(now);
    flowLfo.start(now);

    return {
      kind: 'river',
      sources: [streamSrc, rippleLfo1, rippleLfo2, flowLfo],
      nodes: [
        streamSrc,
        bedFilter,
        bedGain,
        rippleBand1,
        rippleGain1,
        rippleLfo1,
        rippleLfo1Depth,
        rippleBand2,
        rippleGain2,
        rippleLfo2,
        rippleLfo2Depth,
        flowLfo,
        flowAmpDepth,
        outGain,
      ],
      outGain,
    };
  }

  private buildRainGraph(targetGain: number): NatureVoiceGraph | null {
    const ctx = this.ctx;
    const bus = this.natureBus;
    const buffer = this.pinkNoiseBuffer;
    if (!ctx || !bus || !buffer) return null;

    const now = ctx.currentTime;
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;

    const rainHp = ctx.createBiquadFilter();
    rainHp.type = 'highpass';
    rainHp.frequency.value = 340;

    const rainLp = ctx.createBiquadFilter();
    rainLp.type = 'lowpass';
    rainLp.frequency.value = 4200;

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0.52;

    const breezeLp = ctx.createBiquadFilter();
    breezeLp.type = 'lowpass';
    breezeLp.frequency.value = 260;

    const breezeGain = ctx.createGain();
    breezeGain.gain.value = 0.38;

    const breezeLfo = ctx.createOscillator();
    breezeLfo.type = 'sine';
    breezeLfo.frequency.value = 0.075;
    const breezeDepth = ctx.createGain();
    breezeDepth.gain.value = 0.14;
    breezeLfo.connect(breezeDepth);
    breezeDepth.connect(breezeGain.gain);

    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, targetGain), now + 1.0);

    rainSrc.connect(rainHp);
    rainHp.connect(rainLp);
    rainLp.connect(rainGain);
    rainGain.connect(outGain);

    rainSrc.connect(breezeLp);
    breezeLp.connect(breezeGain);
    breezeGain.connect(outGain);

    outGain.connect(bus);

    rainSrc.start(now);
    breezeLfo.start(now);

    const eventTimer = window.setInterval(() => {
      if (!this.playing || !this.ctx || Math.random() > 0.58) return;
      const t = this.ctx.currentTime;
      const dropOsc = this.ctx.createOscillator();
      dropOsc.type = 'sine';
      const startFreq = 1400 + Math.random() * 1450;
      dropOsc.frequency.setValueAtTime(startFreq, t);
      dropOsc.frequency.exponentialRampToValueAtTime(startFreq * 0.52, t + 0.045);

      const dropEnv = this.ctx.createGain();
      dropEnv.gain.setValueAtTime(0.0001, t);
      dropEnv.gain.exponentialRampToValueAtTime(0.024 + Math.random() * 0.018, t + 0.006);
      dropEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

      dropOsc.connect(dropEnv);
      dropEnv.connect(outGain);
      dropOsc.start(t);
      dropOsc.stop(t + 0.065);
    }, 260);

    return {
      kind: 'rain',
      sources: [rainSrc, breezeLfo],
      nodes: [
        rainSrc,
        rainHp,
        rainLp,
        rainGain,
        breezeLp,
        breezeGain,
        breezeLfo,
        breezeDepth,
        outGain,
      ],
      outGain,
      eventTimer,
    };
  }

  private buildBreezeGraph(targetGain: number): NatureVoiceGraph | null {
    const ctx = this.ctx;
    const bus = this.natureBus;
    const buffer = this.pinkNoiseBuffer;
    if (!ctx || !bus || !buffer) return null;

    const now = ctx.currentTime;
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buffer;
    windSrc.loop = true;

    const pineBand = ctx.createBiquadFilter();
    pineBand.type = 'bandpass';
    pineBand.frequency.value = 540;
    pineBand.Q.value = 0.85;

    const pineGain = ctx.createGain();
    pineGain.gain.value = 0.54;

    const gustLfo = ctx.createOscillator();
    gustLfo.type = 'sine';
    gustLfo.frequency.value = 0.062;
    const gustFreqDepth = ctx.createGain();
    gustFreqDepth.gain.value = 340;
    const gustAmpDepth = ctx.createGain();
    gustAmpDepth.gain.value = 0.28;
    gustLfo.connect(gustFreqDepth);
    gustFreqDepth.connect(pineBand.frequency);
    gustLfo.connect(gustAmpDepth);
    gustAmpDepth.connect(pineGain.gain);

    const rustleBand = ctx.createBiquadFilter();
    rustleBand.type = 'bandpass';
    rustleBand.frequency.value = 2600;
    rustleBand.Q.value = 1.25;

    const rustleGain = ctx.createGain();
    rustleGain.gain.value = 0.14;

    const rustleLfo = ctx.createOscillator();
    rustleLfo.type = 'sine';
    rustleLfo.frequency.value = 0.13;
    const rustleAmpDepth = ctx.createGain();
    rustleAmpDepth.gain.value = 0.1;
    rustleLfo.connect(rustleAmpDepth);
    rustleAmpDepth.connect(rustleGain.gain);

    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, targetGain), now + 1.15);

    windSrc.connect(pineBand);
    pineBand.connect(pineGain);
    pineGain.connect(outGain);

    windSrc.connect(rustleBand);
    rustleBand.connect(rustleGain);
    rustleGain.connect(outGain);

    outGain.connect(bus);

    windSrc.start(now);
    gustLfo.start(now);
    rustleLfo.start(now);

    return {
      kind: 'breeze',
      sources: [windSrc, gustLfo, rustleLfo],
      nodes: [
        windSrc,
        pineBand,
        pineGain,
        gustLfo,
        gustFreqDepth,
        gustAmpDepth,
        rustleBand,
        rustleGain,
        rustleLfo,
        rustleAmpDepth,
        outGain,
      ],
      outGain,
    };
  }

  private buildNightGraph(targetGain: number): NatureVoiceGraph | null {
    const ctx = this.ctx;
    const bus = this.natureBus;
    const buffer = this.pinkNoiseBuffer;
    if (!ctx || !bus || !buffer) return null;

    const now = ctx.currentTime;
    const nightSrc = ctx.createBufferSource();
    nightSrc.buffer = buffer;
    nightSrc.loop = true;

    const warmLp = ctx.createBiquadFilter();
    warmLp.type = 'lowpass';
    warmLp.frequency.value = 310;
    warmLp.Q.value = 0.6;

    const bedGain = ctx.createGain();
    bedGain.gain.value = 0.45;

    const nightLfo = ctx.createOscillator();
    nightLfo.type = 'sine';
    nightLfo.frequency.value = 0.055;
    const nightDepth = ctx.createGain();
    nightDepth.gain.value = 0.14;
    nightLfo.connect(nightDepth);
    nightDepth.connect(bedGain.gain);

    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, targetGain), now + 1.2);

    nightSrc.connect(warmLp);
    warmLp.connect(bedGain);
    bedGain.connect(outGain);
    outGain.connect(bus);

    nightSrc.start(now);
    nightLfo.start(now);

    // Soft distant evening cricket pulses
    const eventTimer = window.setInterval(() => {
      if (!this.playing || !this.ctx || Math.random() > 0.68) return;
      const t0 = this.ctx.currentTime;
      const carrierFreq = 3950 + Math.random() * 520;
      const pulses = 2 + Math.floor(Math.random() * 3);

      for (let p = 0; p < pulses; p += 1) {
        const start = t0 + p * 0.085;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(carrierFreq, start);

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(0.016, start + 0.018);
        env.gain.exponentialRampToValueAtTime(0.0001, start + 0.068);

        osc.connect(env);
        env.connect(outGain);
        osc.start(start);
        osc.stop(start + 0.075);
      }
    }, 950);

    return {
      kind: 'night',
      sources: [nightSrc, nightLfo],
      nodes: [nightSrc, warmLp, bedGain, nightLfo, nightDepth, outGain],
      outGain,
      eventTimer,
    };
  }

  private buildMeadowGraph(targetGain: number): NatureVoiceGraph | null {
    const ctx = this.ctx;
    const bus = this.natureBus;
    const buffer = this.pinkNoiseBuffer;
    if (!ctx || !bus || !buffer) return null;

    const now = ctx.currentTime;
    const breezeSrc = ctx.createBufferSource();
    breezeSrc.buffer = buffer;
    breezeSrc.loop = true;

    const meadowFilter = ctx.createBiquadFilter();
    meadowFilter.type = 'bandpass';
    meadowFilter.frequency.value = 680;
    meadowFilter.Q.value = 0.65;

    const meadowGain = ctx.createGain();
    meadowGain.gain.value = 0.36;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    const depth = ctx.createGain();
    depth.gain.value = 0.14;
    lfo.connect(depth);
    depth.connect(meadowGain.gain);

    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, targetGain), now + 1.15);

    breezeSrc.connect(meadowFilter);
    meadowFilter.connect(meadowGain);
    meadowGain.connect(outGain);
    outGain.connect(bus);

    breezeSrc.start(now);
    lfo.start(now);

    // Gentle distant morning birdsong notes
    const eventTimer = window.setInterval(() => {
      if (!this.playing || !this.ctx || Math.random() > 0.42) return;
      const t0 = this.ctx.currentTime;
      const base = 2250 + Math.random() * 900;
      const notes = 2 + Math.floor(Math.random() * 2);

      for (let i = 0; i < notes; i += 1) {
        const start = t0 + i * (0.14 + Math.random() * 0.05);
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        const f1 = base * (1 + i * 0.08);
        const f2 = f1 * (i % 2 === 0 ? 1.24 : 0.86);
        osc.frequency.setValueAtTime(f1, start);
        osc.frequency.exponentialRampToValueAtTime(f2, start + 0.09);

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(0.018, start + 0.02);
        env.gain.exponentialRampToValueAtTime(0.0001, start + 0.115);

        osc.connect(env);
        env.connect(outGain);
        osc.start(start);
        osc.stop(start + 0.13);
      }
    }, 1850);

    return {
      kind: 'meadow',
      sources: [breezeSrc, lfo],
      nodes: [breezeSrc, meadowFilter, meadowGain, lfo, depth, outGain],
      outGain,
      eventTimer,
    };
  }

  private buildGraphByMode(mode: AmbientTrackMode, targetGain: number): NatureVoiceGraph | null {
    switch (mode) {
      case 'ocean':
        return this.buildOceanGraph(targetGain);
      case 'river':
        return this.buildRiverGraph(targetGain);
      case 'rain':
        return this.buildRainGraph(targetGain);
      case 'breeze':
        return this.buildBreezeGraph(targetGain);
      case 'night':
        return this.buildNightGraph(targetGain);
      case 'meadow':
        return this.buildMeadowGraph(targetGain);
      case 'audio':
        return null;
      default:
        return this.buildOceanGraph(targetGain);
    }
  }

  private async loadAudioBuffer(url: string): Promise<AudioBuffer | null> {
    const cached = this.decodedBuffers.get(url);
    if (cached) return cached;

    const ctx = this.ctx;
    if (!ctx) return null;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        console.warn(`Unable to fetch ambient audio (${response.status}):`, url);
        return null;
      }
      const arrayBuffer = await response.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      this.decodedBuffers.set(url, decoded);
      return decoded;
    } catch (err) {
      console.warn('Failed to decode ambient audio track:', url, err);
      return null;
    }
  }

  private async startAudioFileGraph(
    track: AmbientMelodyTrack,
    targetGain: number,
    token: number
  ): Promise<boolean> {
    const url = track.audioUrl;
    if (!url || !this.ctx || !this.natureBus) return false;

    const isCached = this.decodedBuffers.has(url);
    if (!isCached) {
      this.emitLoading(true);
    }

    const buffer = await this.loadAudioBuffer(url);

    if (!isCached && token === this.audioLoadToken) {
      this.emitLoading(false);
    }

    if (
      token !== this.audioLoadToken ||
      !this.playing ||
      this.activeTrack.id !== track.id ||
      !this.ctx ||
      !this.natureBus
    ) {
      return false;
    }

    if (!buffer) {
      return false;
    }

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const outGain = ctx.createGain();
    outGain.gain.setValueAtTime(0.0001, now);
    outGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, targetGain), now + 1.0);

    src.connect(outGain);
    outGain.connect(this.natureBus);
    src.start(now);

    this.disposeGraph(this.natureGraph, false);
    this.natureGraph = {
      kind: 'audio',
      sources: [src],
      nodes: [src, outGain],
      outGain,
    };
    this.activeAudioTrackId = track.id;
    return true;
  }

  private async syncActiveNatureSound(): Promise<boolean> {
    if (!this.playing) {
      this.audioLoadToken += 1;
      this.activeAudioTrackId = null;
      this.emitLoading(false);
      this.disposeGraph(this.natureGraph, false);
      this.natureGraph = null;
      this.disposeGraph(this.blendGraph, false);
      this.blendGraph = null;
      return false;
    }

    // Optional secondary nature blend layer (if distinct from primary)
    const desiredBlend: NatureSoundType =
      this.natureBlend !== 'none' && this.natureBlend !== this.activeTrack.mode
        ? this.natureBlend
        : 'none';

    if (desiredBlend === 'none') {
      this.disposeGraph(this.blendGraph, false);
      this.blendGraph = null;
    } else if (!this.blendGraph || this.blendGraph.kind !== desiredBlend) {
      this.disposeGraph(this.blendGraph, false);
      this.blendGraph = this.buildGraphByMode(desiredBlend, 0.44);
    }

    // Primary audio file track
    if (this.activeTrack.mode === 'audio') {
      if (this.natureGraph?.kind === 'audio' && this.activeAudioTrackId === this.activeTrack.id) {
        if (this.ctx) {
          this.natureGraph.outGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.25);
        }
        return true;
      }

      const token = ++this.audioLoadToken;
      this.disposeGraph(this.natureGraph, false);
      this.natureGraph = null;
      this.activeAudioTrackId = null;
      return this.startAudioFileGraph(this.activeTrack, 1.0, token);
    }

    // Primary synthesized nature soundscape
    this.audioLoadToken += 1;
    this.activeAudioTrackId = null;
    this.emitLoading(false);
    if (!this.natureGraph || this.natureGraph.kind !== this.activeTrack.mode) {
      this.disposeGraph(this.natureGraph, false);
      this.natureGraph = this.buildGraphByMode(this.activeTrack.mode, 1.0);
    } else if (this.ctx) {
      this.natureGraph.outGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.25);
    }
    return true;
  }

  public async start(track?: AmbientMelodyTrack): Promise<boolean> {
    if (track) {
      this.activeTrack = track;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    if (this.fadeStopTimer !== null) {
      window.clearTimeout(this.fadeStopTimer);
      this.fadeStopTimer = null;
    }

    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    this.playing = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
    this.masterGain.gain.exponentialRampToValueAtTime(this.getEffectiveGain(), now + 0.75);

    const ready = await this.syncActiveNatureSound();
    if (!ready && this.playing && this.activeTrack.mode === 'audio' && !this.natureGraph) {
      this.pause();
      return false;
    }
    return ready;
  }

  public async startUnifiedMix(): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    if (this.fadeStopTimer !== null) {
      window.clearTimeout(this.fadeStopTimer);
      this.fadeStopTimer = null;
    }

    // Apply balanced studio-tuned mastering curve for the layered 7-source soundscape
    this.setEqGains({
      sub: 1.5,
      warmth: 1.0,
      mid: -0.5,
      presence: 0.0,
      air: 1.5,
    });
    this.setToneCutoff(10500);
    this.setSpatialDepth(0.42);
    this.setStereoPan(0);

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      return false;
    }

    if (ctx.state !== 'running') {
      return false;
    }

    this.playing = true;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
    this.masterGain.gain.exponentialRampToValueAtTime(this.getEffectiveGain(), now + 1.4);

    if (this.unifiedMode && this.unifiedGraphs.length > 0) {
      return true;
    }

    this.unifiedMode = true;
    this.disposeGraph(this.natureGraph, false);
    this.natureGraph = null;
    this.disposeGraph(this.blendGraph, false);
    this.blendGraph = null;
    this.unifiedGraphs.forEach((graph) => this.disposeGraph(graph, false));
    this.unifiedGraphs = [];

    // Harmoniously balanced mix of all 6 synthesized nature layers simultaneously
    const natureMix: { mode: Exclude<AmbientTrackMode, 'audio'>; gain: number }[] = [
      { mode: 'ocean', gain: 0.28 },
      { mode: 'river', gain: 0.2 },
      { mode: 'rain', gain: 0.2 },
      { mode: 'breeze', gain: 0.16 },
      { mode: 'night', gain: 0.16 },
      { mode: 'meadow', gain: 0.18 },
    ];

    for (const layer of natureMix) {
      const built = this.buildGraphByMode(layer.mode, layer.gain);
      if (built) {
        this.unifiedGraphs.push(built);
      }
    }

    // Layer the uploaded melodic audio tracks softly over the live nature bed
    const audioTracks = AMBIENT_MELODY_TRACKS.filter(
      (tr) => tr.mode === 'audio' && Boolean(tr.audioUrl)
    );
    const token = ++this.audioLoadToken;
    for (const audioTrack of audioTracks) {
      if (!audioTrack.audioUrl) continue;
      void this.loadAudioBuffer(audioTrack.audioUrl).then((buffer) => {
        if (
          !buffer ||
          token !== this.audioLoadToken ||
          !this.playing ||
          !this.unifiedMode ||
          !this.ctx ||
          !this.natureBus
        ) {
          return;
        }
        const t = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;

        const outGain = this.ctx.createGain();
        outGain.gain.setValueAtTime(0.0001, t);
        outGain.gain.exponentialRampToValueAtTime(0.62, t + 1.8);

        src.connect(outGain);
        outGain.connect(this.natureBus);
        src.start(t);

        this.unifiedGraphs.push({
          kind: 'audio',
          sources: [src],
          nodes: [src, outGain],
          outGain,
        });
      });
    }

    return true;
  }

  public getIsPlaying(): boolean {
    return this.playing;
  }

  public pause(): void {
    this.audioLoadToken += 1;
    this.activeAudioTrackId = null;
    this.emitLoading(false);

    if (!this.playing) return;
    this.playing = false;
    this.unifiedMode = false;

    const ctx = this.ctx;
    const masterGain = this.masterGain;
    if (!ctx || !masterGain) return;

    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(masterGain.gain.value, 0.0001), now);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    this.disposeGraph(this.natureGraph, false);
    this.natureGraph = null;
    this.disposeGraph(this.blendGraph, false);
    this.blendGraph = null;
    this.unifiedGraphs.forEach((graph) => this.disposeGraph(graph, false));
    this.unifiedGraphs = [];

    this.fadeStopTimer = window.setTimeout(() => {
      if (!this.playing && this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend();
      }
    }, 560);
  }

  public async setTrack(track: AmbientMelodyTrack): Promise<boolean> {
    this.activeTrack = track;
    if (this.playing) {
      return this.syncActiveNatureSound();
    }
    return true;
  }

  public setNatureBlend(kind: NatureSoundType): void {
    this.natureBlend = kind;
    if (this.playing) {
      this.syncActiveNatureSound();
    }
  }

  public setEqBand(bandId: EqBandId, gainDb: number): void {
    const clamped = clamp(gainDb, -12, 12);
    this.eqGains = { ...this.eqGains, [bandId]: clamped };
    const filter = this.eqFilters[bandId];
    if (filter && this.ctx) {
      filter.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.04);
    }
  }

  public setEqGains(next: EqGains): void {
    EQ_BANDS.forEach((band) => {
      this.setEqBand(band.id, next[band.id] ?? 0);
    });
  }

  public setToneCutoff(freqHz: number): void {
    this.toneCutoffHz = clamp(freqHz, 1200, 18000);
    if (this.toneFilter && this.ctx) {
      this.toneFilter.frequency.setTargetAtTime(this.toneCutoffHz, this.ctx.currentTime, 0.05);
    }
  }

  public setSpatialDepth(depth: number): void {
    this.spatialDepth = clamp(depth, 0, 1);
    if (this.wetGain && this.dryGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.wetGain.gain.setTargetAtTime(this.spatialDepth * 0.48, now, 0.06);
      this.dryGain.gain.setTargetAtTime(1.0 - this.spatialDepth * 0.18, now, 0.06);
    }
  }

  public setStereoPan(pan: number): void {
    this.stereoPan = clamp(pan, -1, 1);
    if (this.pannerNode && this.ctx) {
      this.pannerNode.pan.setTargetAtTime(this.stereoPan, this.ctx.currentTime, 0.05);
    }
  }

  public setVolume(nextVolume: number): void {
    this.volume = clamp(nextVolume, 0, 1);
    if (this.ctx && this.masterGain && this.playing) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveGain(), this.ctx.currentTime, 0.08);
    }
  }

  public setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (this.ctx && this.masterGain && this.playing) {
      this.masterGain.gain.setTargetAtTime(this.getEffectiveGain(), this.ctx.currentTime, 0.08);
    }
  }

  public getLiveBars(count = 4): number[] {
    if (!this.playing || !this.analyser || !this.frequencyBuffer || this.muted) {
      return Array.from({ length: count }, () => 0.16);
    }
    this.analyser.getByteFrequencyData(this.frequencyBuffer);
    const binSpan = Math.max(1, Math.floor(this.frequencyBuffer.length / (count + 2)));
    const bars: number[] = [];
    for (let i = 0; i < count; i += 1) {
      let sum = 0;
      const start = i * binSpan + 1;
      for (let j = 0; j < binSpan && start + j < this.frequencyBuffer.length; j += 1) {
        sum += this.frequencyBuffer[start + j];
      }
      const normalized = sum / (binSpan * 255);
      bars.push(Math.max(0.2, Math.min(1, normalized * 2.4)));
    }
    return bars;
  }

  public dispose(): void {
    this.audioLoadToken += 1;
    this.activeAudioTrackId = null;
    this.loadingListener = null;
    this.playing = false;
    this.unifiedMode = false;
    if (this.fadeStopTimer !== null) {
      window.clearTimeout(this.fadeStopTimer);
      this.fadeStopTimer = null;
    }
    this.disposeGraph(this.natureGraph, true);
    this.natureGraph = null;
    this.disposeGraph(this.blendGraph, true);
    this.blendGraph = null;
    this.unifiedGraphs.forEach((graph) => this.disposeGraph(graph, true));
    this.unifiedGraphs = [];
    try {
      this.delayLeft?.disconnect();
      this.delayRight?.disconnect();
      this.wetGain?.disconnect();
      this.dryGain?.disconnect();
      this.toneFilter?.disconnect();
      this.pannerNode?.disconnect();
    } catch {
      // Ignore cleanup errors
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
