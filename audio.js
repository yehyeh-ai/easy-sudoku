/**
 * 輕鬆數獨｜溫潤書齋音效（Web Audio API）與繁體中文語音朗讀（Web Speech API）
 * 音效預設開啟、語音預設關閉，首次互動自動解鎖 AudioContext。
 */
(function (global) {
  'use strict';

  let audioCtx = null;
  let soundEnabled = true;
  let voiceEnabled = false;
  let preferredVoice = null;

  function ensureContext() {
    const Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      try {
        audioCtx = new Ctx();
      } catch (err) {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function unlock() {
    ensureContext();
  }

  function playTone(freq, duration, options) {
    if (!soundEnabled) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const opts = options || {};
    const type = opts.type || 'sine';
    const volume = opts.volume !== undefined ? opts.volume : 0.14;
    const delay = opts.delay || 0;
    const endFreq = opts.endFreq || freq;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playSelect() {
    playTone(520, 0.06, { type: 'sine', volume: 0.06, endFreq: 560 });
  }

  function playPlace() {
    // 溫潤木質輕扣聲
    playTone(440, 0.11, { type: 'triangle', volume: 0.13, endFreq: 523.25 });
    playTone(880, 0.07, { type: 'sine', volume: 0.05, delay: 0.01 });
  }

  function playNote() {
    // 輕盈鉛筆點記聲
    playTone(760, 0.055, { type: 'sine', volume: 0.07, endFreq: 860 });
  }

  function playErase() {
    playTone(360, 0.09, { type: 'triangle', volume: 0.08, endFreq: 260 });
  }

  function playUndo() {
    playTone(460, 0.08, { type: 'sine', volume: 0.08, endFreq: 350 });
  }

  function playConflict() {
    // 溫和低沉提醒音，不刺耳
    playTone(230, 0.13, { type: 'triangle', volume: 0.12, endFreq: 205 });
    playTone(195, 0.16, { type: 'triangle', volume: 0.11, delay: 0.11, endFreq: 175 });
  }

  function playHint() {
    playTone(587.33, 0.15, { type: 'sine', volume: 0.11 });
    playTone(880, 0.22, { type: 'sine', volume: 0.1, delay: 0.09 });
  }

  function playUnitComplete() {
    // 完成一整行／列／宮的柔美五聲和弦
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach(function (f, idx) {
      playTone(f, 0.24, { type: 'sine', volume: 0.095, delay: idx * 0.065 });
    });
  }

  function playVictory() {
    const melody = [
      { f: 523.25, d: 0.18, t: 0.0 },
      { f: 659.25, d: 0.18, t: 0.12 },
      { f: 783.99, d: 0.22, t: 0.24 },
      { f: 1046.5, d: 0.45, t: 0.38 },
      { f: 783.99, d: 0.18, t: 0.56 },
      { f: 1046.5, d: 0.6, t: 0.7 }
    ];
    melody.forEach(function (n) {
      playTone(n.f, n.d, { type: 'triangle', volume: 0.12, delay: n.t });
      playTone(n.f * 2, n.d * 0.7, { type: 'sine', volume: 0.04, delay: n.t });
    });
  }

  /* ==================== 繁體中文語音朗讀 ==================== */
  function pickVoice() {
    if (!('speechSynthesis' in global)) return null;
    const voices = global.speechSynthesis.getVoices() || [];
    if (!voices.length) return null;

    const exact = voices.find(function (v) {
      return /^zh[-_]TW$/i.test(v.lang);
    });
    if (exact) return exact;

    const hant = voices.find(function (v) {
      return /zh[-_](Hant|HK)/i.test(v.lang);
    });
    if (hant) return hant;

    const zh = voices.find(function (v) {
      return /^zh/i.test(v.lang);
    });
    return zh || null;
  }

  function initVoices() {
    if (!('speechSynthesis' in global)) return;
    preferredVoice = pickVoice();
    if (typeof global.speechSynthesis.onvoiceschanged !== 'undefined') {
      global.speechSynthesis.onvoiceschanged = function () {
        preferredVoice = pickVoice();
      };
    }
  }

  function stopSpeech() {
    if (!('speechSynthesis' in global)) return;
    try {
      global.speechSynthesis.cancel();
    } catch (err) {
      // 忽略不支援環境
    }
  }

  function speak(text, force) {
    if (!text) return;
    if (!force && !voiceEnabled) return;
    if (!('speechSynthesis' in global)) return;

    try {
      global.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(text));
      utter.lang = 'zh-TW';
      utter.rate = 0.94;
      utter.pitch = 1.02;
      if (!preferredVoice) preferredVoice = pickVoice();
      if (preferredVoice) utter.voice = preferredVoice;
      global.speechSynthesis.speak(utter);
    } catch (err) {
      // 忽略語音例外
    }
  }

  function setSoundEnabled(val) {
    soundEnabled = Boolean(val);
  }

  function setVoiceEnabled(val) {
    voiceEnabled = Boolean(val);
    if (!voiceEnabled) stopSpeech();
  }

  initVoices();

  global.SudokuAudio = {
    unlock: unlock,
    setSoundEnabled: setSoundEnabled,
    setVoiceEnabled: setVoiceEnabled,
    playSelect: playSelect,
    playPlace: playPlace,
    playNote: playNote,
    playErase: playErase,
    playUndo: playUndo,
    playConflict: playConflict,
    playHint: playHint,
    playUnitComplete: playUnitComplete,
    playVictory: playVictory,
    speak: speak,
    stopSpeech: stopSpeech
  };
})(window);
