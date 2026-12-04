// 全程序化 WebAudio 音乐与物理音效引擎（无外部音频文件）
// 3 套季节主题背景音乐（晨樱八音盒 / 暮秋暖弦 / 星夜极光钟琴）+ 全部击球/碰撞/进洞音效

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

const SEASON_SCORES = {
  spring: {
    bpm: 74,
    // Fmaj9 - Dm9 - Bbmaj7 - C9sus (明亮春风)
    chords: [
      [53, [60, 64, 67, 69], [72, 74, 76, 79, 81, 84]],
      [50, [57, 60, 64, 65], [69, 72, 74, 76, 79, 81]],
      [46, [57, 60, 62, 65], [70, 72, 74, 77, 81, 82]],
      [48, [55, 58, 62, 65], [72, 74, 76, 79, 81, 84]],
    ],
    wave: 'triangle',
  },
  autumn: {
    bpm: 66,
    // Dmaj9 - Bm9 - Gmaj9 - A6sus (黄昏暖意)
    chords: [
      [50, [57, 61, 64, 66], [69, 73, 74, 76, 78, 81]],
      [47, [54, 57, 61, 62], [66, 69, 71, 73, 74, 78]],
      [43, [54, 57, 59, 62], [67, 69, 71, 74, 76, 78]],
      [45, [52, 57, 59, 64], [69, 71, 73, 76, 78, 81]],
    ],
    wave: 'sine',
  },
  aurora: {
    bpm: 60,
    // Cmaj9 - Am9 - Fmaj7#11 - G6 (星空空灵)
    chords: [
      [48, [55, 59, 62, 64], [72, 74, 76, 79, 83, 86]],
      [45, [52, 55, 59, 60], [69, 72, 74, 76, 79, 84]],
      [41, [52, 55, 57, 60], [69, 71, 72, 76, 79, 81]],
      [43, [52, 55, 59, 62], [71, 74, 76, 79, 83, 86]],
    ],
    wave: 'sine',
  },
};

const MELODY_PROB = [0.95, 0, 0.55, 0.45, 0.85, 0, 0.5, 0.35];

export class SoundEngine {
  constructor() {
    this.ac = null;
    this.master = null;
    this.bgmBus = null;
    this.sfxBus = null;
    this.muted = false;
    try {
      this.muted = localStorage.getItem('sg-muted') === '1';
    } catch {}
    this.season = 'spring';
    this.step = 0;
    this.nextT = 0;
    this.timer = 0;
    this.bumperStreak = 0;
    this.lastBumperTime = 0;
  }

  unlock() {
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ac = new AC();
      this.master = this.ac.createGain();
      this.master.gain.value = this.muted ? 0 : 0.82;
      this.master.connect(this.ac.destination);

      // 柔和混响给 BGM 和空灵音色
      const len = Math.floor(this.ac.sampleRate * 2.4);
      const ir = this.ac.createBuffer(2, len, this.ac.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
        }
      }
      const verb = this.ac.createConvolver();
      verb.buffer = ir;
      const wet = this.ac.createGain();
      wet.gain.value = 0.48;

      const lp = this.ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;

      this.bgmBus = this.ac.createGain();
      this.bgmBus.gain.value = 0.52;
      this.bgmBus.connect(lp);
      lp.connect(this.master);
      lp.connect(verb);
      verb.connect(wet);
      wet.connect(this.master);

      this.sfxBus = this.ac.createGain();
      this.sfxBus.gain.value = 0.9;
      this.sfxBus.connect(this.master);
      this.sfxBus.connect(verb);
    }
    if (this.ac && this.ac.state === 'suspended') {
      this.ac.resume().catch(() => {});
    }
    if (!this.timer && this.ac) {
      this.nextT = this.ac.currentTime + 0.12;
      this.timer = setInterval(() => this._tickBgm(), 160);
    }
  }

  setSeason(season) {
    if (SEASON_SCORES[season]) this.season = season;
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('sg-muted', this.muted ? '1' : '0');
    } catch {}
    if (this.master && this.ac) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.82, this.ac.currentTime, 0.06);
    }
    return this.muted;
  }

  _tickBgm() {
    if (!this.ac || this.ac.state !== 'running' || this.muted) return;
    const score = SEASON_SCORES[this.season] || SEASON_SCORES.spring;
    const eighth = 60 / score.bpm / 2;
    const now = this.ac.currentTime;
    if (this.nextT < now - 0.5) this.nextT = now + 0.05;

    while (this.nextT < now + 0.35) {
      const bar = Math.floor(this.step / 8) % score.chords.length;
      const beat8 = this.step % 8;
      const [bass, padNotes, leadNotes] = score.chords[bar];

      if (beat8 === 0) {
        this._padNote(bass, this.nextT, eighth * 7.8, 0.085, 'sine');
        for (const n of padNotes) {
          this._padNote(n, this.nextT, eighth * 7.6, 0.032, score.wave);
        }
      }
      if (Math.random() < MELODY_PROB[beat8]) {
        const pick = leadNotes[Math.floor(Math.random() * leadNotes.length)];
        this._bellNote(pick, this.nextT, 0.052, this.bgmBus);
      }
      this.nextT += eighth;
      this.step++;
    }
  }

  _padNote(midi, t, dur, vol, type = 'triangle') {
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.9);
    g.gain.setValueAtTime(vol, t + Math.max(1.0, dur - 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9);
    g.connect(this.bgmBus);
    const o = this.ac.createOscillator();
    o.type = type;
    o.frequency.value = hz(midi);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 1.0);
  }

  _bellNote(midi, t, vol, dest) {
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
    g.connect(dest);
    const o = this.ac.createOscillator();
    o.type = 'sine';
    o.frequency.value = hz(midi);
    o.connect(g);
    o.start(t);
    o.stop(t + 1.2);
  }

  // 推杆击球声（随力度变化清脆度）
  playPutt(power01) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    const vol = 0.16 + power01 * 0.22;

    const g = this.ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    g.connect(this.sfxBus);

    const o = this.ac.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220 + power01 * 180, t);
    o.frequency.exponentialRampToValueAtTime(95, t + 0.08);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.12);

    // 清脆球杆表面咔哒
    const g2 = this.ac.createGain();
    g2.gain.setValueAtTime(vol * 0.6, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    g2.connect(this.sfxBus);
    const o2 = this.ac.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(980 + power01 * 520, t);
    o2.frequency.exponentialRampToValueAtTime(420, t + 0.04);
    o2.connect(g2);
    o2.start(t);
    o2.stop(t + 0.05);
  }

  // 撞墙声
  playWallHit(speed, style = 'stone') {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    const s = Math.min(1, speed / 14);
    if (s < 0.06) return;
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.05 + s * 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (style === 'crystal' ? 0.24 : 0.09));
    g.connect(this.sfxBus);

    const o = this.ac.createOscillator();
    o.type = style === 'crystal' ? 'sine' : 'triangle';
    const baseF = style === 'crystal' ? 760 : style === 'wood' ? 240 : 340;
    o.frequency.setValueAtTime(baseF + s * 140, t);
    o.frequency.exponentialRampToValueAtTime(baseF * 0.65, t + 0.08);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.26);
  }

  // 发光蘑菇弹柱弹飞声（连续撞击音高递增！）
  playBumper() {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    if (t - this.lastBumperTime < 1.2) this.bumperStreak = Math.min(6, this.bumperStreak + 1);
    else this.bumperStreak = 0;
    this.lastBumperTime = t;

    const pentatonic = [60, 62, 64, 67, 69, 72, 74];
    const midi = pentatonic[this.bumperStreak];
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    g.connect(this.sfxBus);
    const o = this.ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(hz(midi) * 0.8, t);
    o.frequency.exponentialRampToValueAtTime(hz(midi) * 1.12, t + 0.09);
    o.frequency.exponentialRampToValueAtTime(hz(midi), t + 0.26);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.34);
  }

  // 加速带声
  playBoost() {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    g.connect(this.sfxBus);
    const o = this.ac.createOscillator();
    o.type = 'sawtooth';
    const f = this.ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(400, t);
    f.frequency.exponentialRampToValueAtTime(2400, t + 0.25);
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(660, t + 0.28);
    o.connect(f);
    f.connect(g);
    o.start(t);
    o.stop(t + 0.36);
  }

  // 星门传送和弦
  playPortal() {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    [64, 71, 76, 83].forEach((m, i) => {
      this._bellNote(m, t + i * 0.045, 0.14, this.sfxBus);
    });
  }

  // 拾取星星（第 1/2/3 颗依次升调）
  playStar(index = 0) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    const notes = [72, 76, 79, 84];
    const m = notes[Math.min(notes.length - 1, index)];
    this._bellNote(m, t, 0.16, this.sfxBus);
    this._bellNote(m + 12, t + 0.05, 0.09, this.sfxBus);
  }

  // 落入云海
  playSplash() {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    g.connect(this.sfxBus);
    const o = this.ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(360, t);
    o.frequency.exponentialRampToValueAtTime(110, t + 0.42);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.46);
  }

  // 进洞庆祝（按成绩：一杆进洞/老鹰/小鸟/标准杆）
  playCupIn(diff) {
    if (!this.ac || this.muted) return;
    const t = this.ac.currentTime;
    // 先清脆落杯咔哒两下
    this._bellNote(67, t, 0.11, this.sfxBus);
    this._bellNote(74, t + 0.07, 0.12, this.sfxBus);
    // 庆祝琶音
    const seq =
      diff <= -2
        ? [60, 64, 67, 72, 76, 79, 84]
        : diff === -1
        ? [60, 64, 67, 72, 76]
        : [60, 64, 67, 72];
    seq.forEach((m, i) => {
      this._bellNote(m, t + 0.16 + i * 0.075, 0.14, this.sfxBus);
    });
  }
}
