/**
 * 輕鬆數獨｜本機設定、遊玩紀錄與自動續玩存檔
 * 所有 localStorage 操作皆包裹 try/catch 以相容無痕瀏覽模式。
 */
(function (global) {
  'use strict';

  const KEYS = {
    settings: 'easySudoku_settings_v1',
    stats: 'easySudoku_stats_v1',
    savedGame: 'easySudoku_savedGame_v1'
  };

  const DEFAULT_SETTINGS = {
    textSize: 'normal',
    soundEnabled: true,
    voiceEnabled: false,
    conflictHighlight: true,
    showTimer: true
  };

  const DEFAULT_STATS = {
    todayDate: '',
    todayCompleted: 0,
    totalCompleted: 0,
    streakDays: 0,
    lastCompletedDate: '',
    byMode: {
      beginner: 0,
      easy: 0,
      standard: 0,
      challenge: 0
    }
  };

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getYesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function safeGetJson(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function safeSetJson(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      // 忽略無痕模式或空間限制
    }
  }

  function safeRemove(key) {
    try {
      global.localStorage.removeItem(key);
    } catch (err) {
      // 忽略無痕模式
    }
  }

  function loadSettings() {
    const saved = safeGetJson(KEYS.settings, {});
    return Object.assign({}, DEFAULT_SETTINGS, saved);
  }

  function saveSettings(settings) {
    safeSetJson(KEYS.settings, Object.assign({}, DEFAULT_SETTINGS, settings));
  }

  function loadStats() {
    const today = getTodayKey();
    const saved = safeGetJson(KEYS.stats, {});
    const stats = Object.assign({}, DEFAULT_STATS, saved, {
      byMode: Object.assign({}, DEFAULT_STATS.byMode, saved.byMode || {})
    });

    if (stats.todayDate !== today) {
      stats.todayDate = today;
      stats.todayCompleted = 0;
    }
    return stats;
  }

  function recordCompletion(modeId) {
    const today = getTodayKey();
    const yesterday = getYesterdayKey();
    const stats = loadStats();

    if (stats.lastCompletedDate !== today) {
      if (stats.lastCompletedDate === yesterday) {
        stats.streakDays = (stats.streakDays || 0) + 1;
      } else {
        stats.streakDays = 1;
      }
      stats.lastCompletedDate = today;
    }

    stats.todayDate = today;
    stats.todayCompleted = (stats.todayCompleted || 0) + 1;
    stats.totalCompleted = (stats.totalCompleted || 0) + 1;

    if (stats.byMode[modeId] !== undefined) {
      stats.byMode[modeId] += 1;
    } else {
      stats.byMode[modeId] = 1;
    }

    safeSetJson(KEYS.stats, stats);
    return stats;
  }

  function loadSavedGame() {
    const data = safeGetJson(KEYS.savedGame, null);
    if (!data || !Array.isArray(data.board) || !Array.isArray(data.puzzle) || !Array.isArray(data.solution)) {
      return null;
    }
    if (data.board.length !== data.puzzle.length || data.board.length !== data.solution.length) {
      return null;
    }
    return data;
  }

  function saveActiveGame(payload) {
    if (!payload) return;
    safeSetJson(KEYS.savedGame, Object.assign({}, payload, { updatedAt: Date.now() }));
  }

  function clearSavedGame() {
    safeRemove(KEYS.savedGame);
  }

  global.SudokuStorage = {
    loadSettings: loadSettings,
    saveSettings: saveSettings,
    loadStats: loadStats,
    recordCompletion: recordCompletion,
    loadSavedGame: loadSavedGame,
    saveActiveGame: saveActiveGame,
    clearSavedGame: clearSavedGame
  };
})(window);
