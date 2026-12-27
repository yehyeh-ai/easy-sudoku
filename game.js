/**
 * 輕鬆數獨｜主畫面互動、鍵盤支援、白話提示、筆記與自動存檔控制
 */
(function () {
  'use strict';

  const Engine = window.SudokuEngine;
  const Audio = window.SudokuAudio;
  const Storage = window.SudokuStorage;

  const ENCOURAGEMENTS = [
    '每一個數字都恰如其分，思緒清晰又從容！',
    '太出色了！穩紮穩打的推理最讓人有成就感！',
    '好棒的專注力！動動腦讓每一天都更有精神！',
    '行雲流水般解開整盤，您真是數獨高手！'
  ];

  const state = {
    view: 'home', // 'home' | 'game'
    settings: Storage.loadSettings(),
    stats: Storage.loadStats(),

    // 進行中牌局狀態
    mode: 'beginner',
    spec: Engine.getModeSpec('beginner'),
    puzzle: [],
    solution: [],
    board: [],
    notes: [], // Array<Array<number>>
    history: [], // Undo snapshots
    selectedIndex: -1,
    notesMode: false,
    activeHint: null, // { index, value, title, reason, relatedCells }
    hintsUsed: 0,
    hadConflict: false,
    elapsedSec: 0,
    isSolved: false,

    timerId: null,
    toastTimerId: null,
    lastPlacedIndex: -1,
    completedFlashCells: new Set()
  };

  const el = {};

  function cacheElements() {
    el.body = document.body;
    el.btnHub = document.getElementById('btn-hub');
    el.btnBackMenu = document.getElementById('btn-back-menu');
    el.topGameStatus = document.getElementById('top-game-status');
    el.badgeMode = document.getElementById('badge-mode');
    el.badgeTimer = document.getElementById('badge-timer');

    el.btnTextSize = document.getElementById('btn-text-size');
    el.labelTextSize = document.getElementById('label-text-size');
    el.btnSound = document.getElementById('btn-sound');
    el.iconSound = document.getElementById('icon-sound');
    el.labelSound = document.getElementById('label-sound');
    el.btnVoice = document.getElementById('btn-voice');
    el.iconVoice = document.getElementById('icon-voice');
    el.labelVoice = document.getElementById('label-voice');
    el.btnFullscreen = document.getElementById('btn-fullscreen');
    el.iconFullscreen = document.getElementById('icon-fullscreen');
    el.labelFullscreen = document.getElementById('label-fullscreen');

    el.screenHome = document.getElementById('screen-home');
    el.screenGame = document.getElementById('screen-game');

    el.statToday = document.getElementById('stat-today');
    el.statTotal = document.getElementById('stat-total');
    el.statStreak = document.getElementById('stat-streak');
    el.resumeCard = document.getElementById('resume-card');
    el.resumeCardDesc = document.getElementById('resume-card-desc');
    el.btnResumeGame = document.getElementById('btn-resume-game');
    el.btnOpenTutorial = document.getElementById('btn-open-tutorial');

    el.countBeginner = document.getElementById('count-beginner');
    el.countEasy = document.getElementById('count-easy');
    el.countStandard = document.getElementById('count-standard');
    el.countChallenge = document.getElementById('count-challenge');
    el.modeButtons = document.querySelectorAll('.mode-card[data-mode]');

    el.metaProgress = document.getElementById('meta-progress');
    el.metaModeNote = document.getElementById('meta-mode-note');
    el.btnToggleConflict = document.getElementById('btn-toggle-conflict');
    el.btnToggleTimer = document.getElementById('btn-toggle-timer');
    el.btnInGameRules = document.getElementById('btn-in-game-rules');

    el.board = document.getElementById('sudoku-board');
    el.hintCard = document.getElementById('hint-card');
    el.hintTitle = document.getElementById('hint-title');
    el.hintReason = document.getElementById('hint-reason');
    el.btnHintSpeak = document.getElementById('btn-hint-speak');
    el.btnHintClose = document.getElementById('btn-hint-close');
    el.btnHintApply = document.getElementById('btn-hint-apply');

    el.btnUndo = document.getElementById('btn-undo');
    el.btnErase = document.getElementById('btn-erase');
    el.btnNotes = document.getElementById('btn-notes');
    el.labelNotes = document.getElementById('label-notes');
    el.btnHint = document.getElementById('btn-hint');

    el.numpadGuide = document.getElementById('numpad-guide');
    el.numpad = document.getElementById('numpad');
    el.btnNewPuzzle = document.getElementById('btn-new-puzzle');
    el.btnRestartPuzzle = document.getElementById('btn-restart-puzzle');

    el.toast = document.getElementById('toast');

    el.modalVictory = document.getElementById('modal-victory');
    el.victoryMessage = document.getElementById('victory-message');
    el.vstatMode = document.getElementById('vstat-mode');
    el.vstatTimeWrap = document.getElementById('vstat-time-wrap');
    el.vstatTime = document.getElementById('vstat-time');
    el.vstatHints = document.getElementById('vstat-hints');
    el.victoryBadgeRow = document.getElementById('victory-badge-row');
    el.btnVictoryNext = document.getElementById('btn-victory-next');
    el.btnVictoryMenu = document.getElementById('btn-victory-menu');

    el.modalTutorial = document.getElementById('modal-tutorial');
    el.btnCloseTutorial = document.getElementById('btn-close-tutorial');
    el.btnTutorialSpeak = document.getElementById('btn-tutorial-speak');
    el.btnTutorialOk = document.getElementById('btn-tutorial-ok');

    el.modalFullscreen = document.getElementById('modal-fullscreen');
    el.btnCloseFs = document.getElementById('btn-close-fs');
    el.btnFsOk = document.getElementById('btn-fs-ok');
  }

  /* ==================== 工具函式 ==================== */
  function formatTime(sec) {
    const safe = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function cloneNotes(notesArr) {
    return notesArr.map(function (list) {
      return list.slice();
    });
  }

  function showToast(msg, ms) {
    if (state.toastTimerId) {
      clearTimeout(state.toastTimerId);
      state.toastTimerId = null;
    }
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    state.toastTimerId = setTimeout(function () {
      el.toast.classList.add('hidden');
      state.toastTimerId = null;
    }, ms || 2200);
  }

  /* ==================== 設定同步（字體、音效、語音、全螢幕） ==================== */
  function syncSettingsUI() {
    const s = state.settings;
    const isLarge = s.textSize === 'large';

    el.body.setAttribute('data-text-size', isLarge ? 'large' : 'normal');
    el.btnTextSize.classList.toggle('is-active', isLarge);
    el.btnTextSize.setAttribute('aria-pressed', String(isLarge));
    el.labelTextSize.textContent = isLarge ? '標準字' : '特大字';

    Audio.setSoundEnabled(s.soundEnabled);
    el.btnSound.classList.toggle('is-active', s.soundEnabled);
    el.btnSound.setAttribute('aria-pressed', String(s.soundEnabled));
    el.iconSound.textContent = s.soundEnabled ? '🔔' : '🔕';
    el.labelSound.textContent = s.soundEnabled ? '音效 開' : '音效 關';

    Audio.setVoiceEnabled(s.voiceEnabled);
    el.btnVoice.classList.toggle('is-active', s.voiceEnabled);
    el.btnVoice.setAttribute('aria-pressed', String(s.voiceEnabled));
    el.iconVoice.textContent = s.voiceEnabled ? '🔊' : '🔇';
    el.labelVoice.textContent = s.voiceEnabled ? '語音 開' : '語音 關';

    el.btnToggleConflict.classList.toggle('is-on', s.conflictHighlight);
    el.btnToggleConflict.setAttribute('aria-pressed', String(s.conflictHighlight));
    el.btnToggleConflict.textContent = s.conflictHighlight ? '衝突提醒 開' : '衝突提醒 關';

    el.btnToggleTimer.classList.toggle('is-on', s.showTimer);
    el.btnToggleTimer.setAttribute('aria-pressed', String(s.showTimer));
    el.btnToggleTimer.textContent = s.showTimer ? '計時 顯示' : '計時 隱藏';
    el.badgeTimer.classList.toggle('hidden', !s.showTimer);

    Storage.saveSettings(s);
  }

  function isStandaloneMode() {
    return Boolean(
      window.navigator.standalone === true ||
      (window.matchMedia && (
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: standalone)').matches
      ))
    );
  }

  function isFullscreenActive() {
    return Boolean(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.msFullscreenElement
    );
  }

  function syncFullscreenUI() {
    if (isStandaloneMode()) {
      el.btnFullscreen.classList.add('hidden');
      return;
    }
    const active = isFullscreenActive();
    el.btnFullscreen.classList.toggle('is-active', active);
    el.btnFullscreen.setAttribute('aria-pressed', String(active));
    el.iconFullscreen.textContent = active ? '⤢' : '⛶';
    el.labelFullscreen.textContent = active ? '退出全螢幕' : '全螢幕';
  }

  function toggleFullscreen() {
    const docEl = document.documentElement;
    if (isFullscreenActive()) {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (exitFn) Promise.resolve(exitFn.call(document)).catch(function () {});
      return;
    }
    const reqFn = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.msRequestFullscreen;
    if (!reqFn) {
      el.modalFullscreen.classList.remove('hidden');
      return;
    }
    try {
      const res = reqFn.call(docEl);
      if (res && typeof res.catch === 'function') {
        res.catch(function () {
          el.modalFullscreen.classList.remove('hidden');
        });
      }
    } catch (err) {
      el.modalFullscreen.classList.remove('hidden');
    }
  }

  /* ==================== 計時器與自動存檔 ==================== */
  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    el.badgeTimer.textContent = formatTime(state.elapsedSec);
    state.timerId = setInterval(function () {
      if (state.view !== 'game' || state.isSolved || document.hidden) return;
      state.elapsedSec += 1;
      el.badgeTimer.textContent = formatTime(state.elapsedSec);
      if (state.elapsedSec % 10 === 0) {
        persistGame();
      }
    }, 1000);
  }

  function persistGame() {
    if (state.isSolved || !state.board.length) return;
    Storage.saveActiveGame({
      mode: state.mode,
      puzzle: state.puzzle,
      solution: state.solution,
      board: state.board,
      notes: state.notes,
      elapsedSec: state.elapsedSec,
      hintsUsed: state.hintsUsed,
      hadConflict: state.hadConflict
    });
  }

  /* ==================== 主選單畫面更新 ==================== */
  function renderHomeStats() {
    state.stats = Storage.loadStats();
    const st = state.stats;
    el.statToday.textContent = `${st.todayCompleted} 局`;
    el.statTotal.textContent = `${st.totalCompleted} 局`;
    el.statStreak.textContent = `${st.streakDays} 天`;

    el.countBeginner.textContent = `過關 ${st.byMode.beginner || 0}`;
    el.countEasy.textContent = `過關 ${st.byMode.easy || 0}`;
    el.countStandard.textContent = `過關 ${st.byMode.standard || 0}`;
    el.countChallenge.textContent = `過關 ${st.byMode.challenge || 0}`;

    const saved = Storage.loadSavedGame();
    if (saved) {
      const spec = Engine.getModeSpec(saved.mode);
      const totalBlanks = saved.puzzle.filter(function (v) { return v === 0; }).length;
      const filledBlanks = saved.board.filter(function (v, idx) {
        return saved.puzzle[idx] === 0 && v !== 0;
      }).length;
      const pct = totalBlanks > 0 ? Math.round((filledBlanks / totalBlanks) * 100) : 0;
      el.resumeCardDesc.textContent = `${spec.name}（${spec.gridLabel}）· 已完成 ${pct}%`;
      el.resumeCard.classList.remove('hidden');
    } else {
      el.resumeCard.classList.add('hidden');
    }
  }

  function showHome() {
    if (state.view === 'game' && !state.isSolved) {
      persistGame();
    }
    stopTimer();
    Audio.stopSpeech();
    state.view = 'home';

    el.screenHome.classList.remove('hidden');
    el.screenGame.classList.add('hidden');
    el.btnHub.classList.remove('hidden');
    el.btnBackMenu.classList.add('hidden');
    el.topGameStatus.classList.add('hidden');
    el.modalVictory.classList.add('hidden');

    renderHomeStats();
  }

  function showGameView() {
    state.view = 'game';
    el.screenHome.classList.add('hidden');
    el.screenGame.classList.remove('hidden');
    el.btnHub.classList.add('hidden');
    el.btnBackMenu.classList.remove('hidden');
    el.topGameStatus.classList.remove('hidden');
    el.badgeMode.textContent = state.spec.shortName;
    el.badgeTimer.classList.toggle('hidden', !state.settings.showTimer);
  }

  /* ==================== 開啟新局／續玩 ==================== */
  function startNewGame(modeId) {
    const spec = Engine.getModeSpec(modeId);
    const data = Engine.generatePuzzle(modeId);

    state.mode = spec.id;
    state.spec = spec;
    state.puzzle = data.puzzle.slice();
    state.solution = data.solution.slice();
    state.board = data.puzzle.slice();
    state.notes = data.puzzle.map(function () { return []; });
    state.history = [];
    state.notesMode = false;
    state.activeHint = null;
    state.hintsUsed = 0;
    state.hadConflict = false;
    state.elapsedSec = 0;
    state.isSolved = false;
    state.lastPlacedIndex = -1;
    state.completedFlashCells.clear();

    // 自動選取第一個空格，方便玩家直接點數字
    state.selectedIndex = state.board.indexOf(0);

    showGameView();
    syncNotesUI();
    hideHintCard();
    buildBoardDOM();
    buildNumpadDOM();
    renderAll();
    persistGame();
    startTimer();
    Audio.playSelect();
  }

  function resumeSavedGame() {
    const saved = Storage.loadSavedGame();
    if (!saved) {
      startNewGame('beginner');
      return;
    }

    const spec = Engine.getModeSpec(saved.mode);
    state.mode = spec.id;
    state.spec = spec;
    state.puzzle = saved.puzzle.slice();
    state.solution = saved.solution.slice();
    state.board = saved.board.slice();
    state.notes = Array.isArray(saved.notes) && saved.notes.length === saved.board.length
      ? cloneNotes(saved.notes)
      : saved.board.map(function () { return []; });
    state.history = [];
    state.notesMode = false;
    state.activeHint = null;
    state.hintsUsed = saved.hintsUsed || 0;
    state.hadConflict = Boolean(saved.hadConflict);
    state.elapsedSec = saved.elapsedSec || 0;
    state.isSolved = false;
    state.lastPlacedIndex = -1;
    state.completedFlashCells.clear();
    state.selectedIndex = state.board.indexOf(0);

    showGameView();
    syncNotesUI();
    hideHintCard();
    buildBoardDOM();
    buildNumpadDOM();
    renderAll();
    startTimer();
    Audio.playSelect();
    showToast('已恢復上次牌局進度', 1800);
  }

  function restartCurrentPuzzle() {
    if (!state.puzzle.length) return;
    pushHistory();
    state.board = state.puzzle.slice();
    state.notes = state.puzzle.map(function () { return []; });
    state.activeHint = null;
    state.selectedIndex = state.board.indexOf(0);
    hideHintCard();
    renderAll();
    persistGame();
    Audio.playUndo();
    showToast('已清空作答，重新挑戰本題', 1800);
  }

  /* ==================== 棋盤與數字鍵盤 DOM 建置 ==================== */
  function buildBoardDOM() {
    const size = state.spec.size;
    const boxRows = state.spec.boxRows;
    const boxCols = state.spec.boxCols;

    el.board.innerHTML = '';
    el.board.className = `sudoku-board sudoku-board--${size}`;
    el.board.style.setProperty('--grid-size', String(size));

    const frag = document.createDocumentFragment();

    for (let i = 0; i < size * size; i++) {
      const r = Math.floor(i / size);
      const c = i % size;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cell';
      btn.dataset.index = String(i);
      btn.setAttribute('role', 'gridcell');

      if (c === size - 1) btn.classList.add('cell--last-col');
      else if ((c + 1) % boxCols === 0) btn.classList.add('cell--box-right');

      if (r === size - 1) btn.classList.add('cell--last-row');
      else if ((r + 1) % boxRows === 0) btn.classList.add('cell--box-bottom');

      btn.addEventListener('click', function () {
        selectCell(i);
      });

      frag.appendChild(btn);
    }

    el.board.appendChild(frag);
  }

  function buildNumpadDOM() {
    const size = state.spec.size;
    el.numpad.innerHTML = '';
    el.numpad.className = `numpad numpad--${size}`;

    const frag = document.createDocumentFragment();
    for (let d = 1; d <= size; d++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'num-btn';
      btn.dataset.digit = String(d);
      btn.setAttribute('aria-label', `填入數字 ${d}`);
      btn.innerHTML = `
        <span class="num-btn__digit">${d}</span>
        <span class="num-btn__rem">剩 ${size}</span>
      `;
      btn.addEventListener('click', function () {
        handleDigitInput(d);
      });
      frag.appendChild(btn);
    }
    el.numpad.appendChild(frag);
  }

  /* ==================== 畫面渲染 ==================== */
  function renderAll() {
    renderBoard();
    renderNumpad();
    renderStatus();
  }

  function renderBoard() {
    const size = state.spec.size;
    const conflicts = Engine.findConflicts(state.board, state.spec);
    const showConflicts = state.settings.conflictHighlight;

    const sel = state.selectedIndex;
    const selVal = sel >= 0 ? state.board[sel] : 0;
    const selPeers = sel >= 0 ? new Set(Engine.getPeerIndices(sel, state.spec)) : new Set();

    const hintScope = state.activeHint && state.activeHint.relatedCells
      ? new Set(state.activeHint.relatedCells)
      : null;
    const hintTarget = state.activeHint ? state.activeHint.index : -1;

    const cells = el.board.children;
    for (let i = 0; i < cells.length; i++) {
      const cellEl = cells[i];
      const val = state.board[i];
      const isGiven = state.puzzle[i] !== 0;
      const r = Math.floor(i / size) + 1;
      const c = (i % size) + 1;

      cellEl.classList.toggle('cell--given', isGiven);
      cellEl.classList.toggle('cell--user', !isGiven && val !== 0);
      cellEl.classList.toggle('cell--selected', i === sel);
      cellEl.classList.toggle('cell--peer', i !== sel && selPeers.has(i));
      cellEl.classList.toggle('cell--same-num', Boolean(selVal && val === selVal && i !== sel));
      cellEl.classList.toggle('cell--conflict', showConflicts && conflicts.has(i));
      cellEl.classList.toggle('cell--hint-scope', Boolean(hintScope && hintScope.has(i) && i !== hintTarget));
      cellEl.classList.toggle('cell--hint-target', i === hintTarget);
      cellEl.classList.toggle('cell--pop', i === state.lastPlacedIndex);
      cellEl.classList.toggle('cell--unit-done', state.completedFlashCells.has(i));

      if (val !== 0) {
        cellEl.innerHTML = `<span class="cell__val">${val}</span>`;
        cellEl.setAttribute('aria-label', `第 ${r} 列第 ${c} 行，${isGiven ? '題目數字' : '已填數字'} ${val}`);
      } else {
        const cellNotes = state.notes[i] || [];
        if (cellNotes.length > 0) {
          let html = `<div class="cell__notes cell__notes--${size}" aria-hidden="true">`;
          for (let d = 1; d <= size; d++) {
            const has = cellNotes.indexOf(d) !== -1;
            const sameCls = has && selVal === d ? ' cell__note--same' : '';
            html += `<span class="cell__note${sameCls}">${has ? d : ''}</span>`;
          }
          html += '</div>';
          cellEl.innerHTML = html;
          cellEl.setAttribute('aria-label', `第 ${r} 列第 ${c} 行，空格，筆記：${cellNotes.join('、')}`);
        } else {
          cellEl.innerHTML = '';
          cellEl.setAttribute('aria-label', `第 ${r} 列第 ${c} 行，空格`);
        }
      }
    }

    state.lastPlacedIndex = -1;
  }

  function renderNumpad() {
    const size = state.spec.size;
    const conflicts = Engine.findConflicts(state.board, state.spec);
    const counts = new Array(size + 1).fill(0);
    const hasConflictDigit = new Array(size + 1).fill(false);

    for (let i = 0; i < state.board.length; i++) {
      const v = state.board[i];
      if (v >= 1 && v <= size) {
        counts[v] += 1;
        if (conflicts.has(i)) hasConflictDigit[v] = true;
      }
    }

    const buttons = el.numpad.children;
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      const d = Number(btn.dataset.digit);
      const rem = Math.max(0, size - counts[d]);
      const isComplete = rem === 0 && !hasConflictDigit[d];
      const remEl = btn.querySelector('.num-btn__rem');

      btn.classList.toggle('is-complete', isComplete);
      btn.classList.toggle('is-notes-mode', state.notesMode && !isComplete);
      if (remEl) {
        remEl.textContent = isComplete ? '完成 ✓' : `剩 ${rem}`;
      }
    }

    if (state.notesMode) {
      el.numpadGuide.textContent = '✏️ 筆記模式：點選數字可在空格裡記下候選小數字';
    } else if (state.selectedIndex >= 0 && state.puzzle[state.selectedIndex] !== 0) {
      el.numpadGuide.textContent = '目前選中題目原字，請點選其他空格來填入數字';
    } else {
      el.numpadGuide.textContent = '點選空格後，再點下方數字填入';
    }
  }

  function renderStatus() {
    const emptyCount = state.board.filter(function (v) { return v === 0; }).length;
    el.metaProgress.textContent = emptyCount === 0 ? '全部填滿囉！' : `剩餘 ${emptyCount} 格`;
    el.btnUndo.disabled = state.history.length === 0;
  }

  function syncNotesUI() {
    el.btnNotes.classList.toggle('is-active', state.notesMode);
    el.btnNotes.setAttribute('aria-pressed', String(state.notesMode));
    el.labelNotes.textContent = state.notesMode ? '筆記 開' : '筆記 關';
    el.metaModeNote.classList.toggle('hidden', !state.notesMode);
  }

  /* ==================== 互動操作 ==================== */
  function pushHistory() {
    state.history.push({
      board: state.board.slice(),
      notes: cloneNotes(state.notes),
      selectedIndex: state.selectedIndex
    });
    if (state.history.length > 80) {
      state.history.shift();
    }
  }

  function selectCell(index) {
    if (state.isSolved) return;
    Audio.unlock();
    state.selectedIndex = index;
    Audio.playSelect();
    renderBoard();
    renderNumpad();
  }

  function handleDigitInput(digit) {
    if (state.isSolved) return;
    Audio.unlock();

    if (state.selectedIndex < 0) {
      showToast('請先點選一個空格喔！', 1600);
      return;
    }

    const idx = state.selectedIndex;
    if (state.puzzle[idx] !== 0) {
      showToast('這格是題目原字，不能修改喔', 1600);
      return;
    }

    // 筆記模式
    if (state.notesMode) {
      if (state.board[idx] !== 0) {
        showToast('請先清除這格數字，再做候選筆記', 1800);
        return;
      }
      pushHistory();
      const list = state.notes[idx];
      const pos = list.indexOf(digit);
      if (pos === -1) {
        list.push(digit);
        list.sort(function (a, b) { return a - b; });
      } else {
        list.splice(pos, 1);
      }
      Audio.playNote();
      renderAll();
      persistGame();
      return;
    }

    // 一般填數模式：再點同一個已填數字可快速清除
    if (state.board[idx] === digit) {
      handleErase();
      return;
    }

    placeDigitAt(idx, digit, false);
  }

  function placeDigitAt(idx, digit, fromHint) {
    pushHistory();
    state.board[idx] = digit;
    state.notes[idx] = [];
    state.lastPlacedIndex = idx;

    // 清除同行、同列、同宮的對應候選筆記
    const peers = Engine.getPeerIndices(idx, state.spec);
    peers.forEach(function (pIdx) {
      const list = state.notes[pIdx];
      const pos = list.indexOf(digit);
      if (pos !== -1) list.splice(pos, 1);
    });

    // 若操作的就是目前提示格，關閉提示卡片
    if (state.activeHint && state.activeHint.index === idx) {
      hideHintCard();
    }

    const conflicts = Engine.findConflicts(state.board, state.spec);
    const hasConflictNow = conflicts.has(idx);

    if (hasConflictNow) {
      state.hadConflict = true;
      if (state.settings.conflictHighlight) {
        Audio.playConflict();
        showToast('這個數字和同一行、列或宮格重複囉', 1800);
      } else {
        Audio.playPlace();
      }
    } else {
      // 檢查是否剛完成一整行／列／宮
      const completedUnits = Engine.getCompletedUnitsForCell(idx, state.board, state.spec);
      if (completedUnits.length > 0 && !Engine.isBoardSolved(state.board, state.solution, state.spec)) {
        state.completedFlashCells.clear();
        completedUnits.forEach(function (cells) {
          cells.forEach(function (cIdx) { state.completedFlashCells.add(cIdx); });
        });
        Audio.playUnitComplete();
        setTimeout(function () {
          state.completedFlashCells.clear();
          renderBoard();
        }, 780);
      } else if (!fromHint) {
        Audio.playPlace();
      }
    }

    renderAll();

    if (Engine.isBoardSolved(state.board, state.solution, state.spec)) {
      handleVictory();
    } else {
      persistGame();
    }
  }

  function handleErase() {
    if (state.isSolved) return;
    Audio.unlock();
    const idx = state.selectedIndex;
    if (idx < 0) return;
    if (state.puzzle[idx] !== 0) {
      showToast('題目原字無法清除喔', 1500);
      return;
    }
    if (state.board[idx] === 0 && state.notes[idx].length === 0) return;

    pushHistory();
    state.board[idx] = 0;
    state.notes[idx] = [];
    if (state.activeHint && state.activeHint.index === idx) {
      hideHintCard();
    }
    Audio.playErase();
    renderAll();
    persistGame();
  }

  function handleUndo() {
    if (state.isSolved || state.history.length === 0) return;
    Audio.unlock();
    const prev = state.history.pop();
    state.board = prev.board;
    state.notes = prev.notes;
    state.selectedIndex = prev.selectedIndex;
    hideHintCard();
    Audio.playUndo();
    renderAll();
    persistGame();
  }

  function toggleNotesMode() {
    if (state.isSolved) return;
    Audio.unlock();
    state.notesMode = !state.notesMode;
    syncNotesUI();
    renderNumpad();
    Audio.playSelect();
  }

  /* ==================== 白話推理提示 ==================== */
  function hideHintCard() {
    state.activeHint = null;
    el.hintCard.classList.add('hidden');
  }

  function handleHint() {
    if (state.isSolved) return;
    Audio.unlock();

    // 若目前已有正在顯示的提示，再點一次「提示」直接幫忙填入
    if (state.activeHint) {
      applyActiveHint();
      return;
    }

    const hint = Engine.getSmartHint(state.board, state.puzzle, state.solution, state.spec);
    if (!hint) return;

    state.activeHint = hint;
    state.selectedIndex = hint.index;
    state.hintsUsed += 1;

    el.hintTitle.textContent = `💡 ${hint.title}`;
    el.hintReason.textContent = hint.reason;
    el.btnHintApply.textContent = hint.type === 'fix'
      ? `幫我改成「${hint.value}」`
      : `幫我填入「${hint.value}」`;
    el.hintCard.classList.remove('hidden');

    Audio.playHint();
    if (state.settings.voiceEnabled) {
      Audio.speak(hint.reason);
    }

    renderBoard();
    renderNumpad();
    persistGame();
  }

  function applyActiveHint() {
    if (!state.activeHint) return;
    const target = state.activeHint;
    hideHintCard();
    state.selectedIndex = target.index;
    Audio.playPlace();
    placeDigitAt(target.index, target.value, true);
  }

  /* ==================== 過關慶祝 ==================== */
  function handleVictory() {
    state.isSolved = true;
    stopTimer();
    hideHintCard();
    Storage.clearSavedGame();
    state.stats = Storage.recordCompletion(state.mode);

    const msg = ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)];
    el.victoryMessage.textContent = msg;
    el.vstatMode.textContent = `${state.spec.name}（${state.spec.gridLabel}）`;
    el.vstatTime.textContent = formatTime(state.elapsedSec);
    el.vstatTimeWrap.classList.toggle('hidden', !state.settings.showTimer);
    el.vstatHints.textContent = `${state.hintsUsed} 次`;

    const badges = [];
    if (!state.hadConflict) badges.push('✨ 全程零衝突');
    if (state.hintsUsed === 0) badges.push('🧠 獨立完成');
    if (state.stats.todayCompleted === 1) badges.push('☀️ 今日首勝');
    else badges.push(`🌟 今日第 ${state.stats.todayCompleted} 局`);

    el.victoryBadgeRow.innerHTML = badges
      .map(function (b) { return `<span class="victory-pill">${b}</span>`; })
      .join('');

    Audio.playVictory();
    if (state.settings.voiceEnabled) {
      Audio.speak(`太棒了！順利解開${state.spec.name}！${msg}`);
    }

    setTimeout(function () {
      el.modalVictory.classList.remove('hidden');
    }, 320);
  }

  /* ==================== 鍵盤操作支援（平板外接鍵盤／桌面） ==================== */
  function handleKeydown(ev) {
    if (!el.modalTutorial.classList.contains('hidden')) {
      if (ev.key === 'Escape') el.modalTutorial.classList.add('hidden');
      return;
    }
    if (!el.modalFullscreen.classList.contains('hidden')) {
      if (ev.key === 'Escape') el.modalFullscreen.classList.add('hidden');
      return;
    }
    if (state.view !== 'game' || state.isSolved) return;

    const size = state.spec.size;

    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
      ev.preventDefault();
      handleUndo();
      return;
    }

    if (ev.key >= '1' && ev.key <= String(size)) {
      ev.preventDefault();
      handleDigitInput(Number(ev.key));
      return;
    }

    if (ev.key === 'Backspace' || ev.key === 'Delete' || ev.key === '0') {
      ev.preventDefault();
      handleErase();
      return;
    }

    if (ev.key.toLowerCase() === 'n') {
      ev.preventDefault();
      toggleNotesMode();
      return;
    }

    if (ev.key.toLowerCase() === 'h') {
      ev.preventDefault();
      handleHint();
      return;
    }

    // 方向鍵移動選取格
    const dirs = {
      ArrowUp: -size,
      ArrowDown: size,
      ArrowLeft: -1,
      ArrowRight: 1
    };
    if (dirs[ev.key] !== undefined) {
      ev.preventDefault();
      if (state.selectedIndex < 0) {
        selectCell(0);
        return;
      }
      const r = Math.floor(state.selectedIndex / size);
      const c = state.selectedIndex % size;
      let nr = r;
      let nc = c;
      if (ev.key === 'ArrowUp') nr = (r - 1 + size) % size;
      if (ev.key === 'ArrowDown') nr = (r + 1) % size;
      if (ev.key === 'ArrowLeft') nc = (c - 1 + size) % size;
      if (ev.key === 'ArrowRight') nc = (c + 1) % size;
      selectCell(nr * size + nc);
    }
  }

  /* ==================== 事件綁定 ==================== */
  function bindEvents() {
    document.addEventListener('pointerdown', function () {
      Audio.unlock();
    }, { once: true });

    el.btnBackMenu.addEventListener('click', showHome);

    el.btnTextSize.addEventListener('click', function () {
      state.settings.textSize = state.settings.textSize === 'large' ? 'normal' : 'large';
      syncSettingsUI();
      Audio.playSelect();
    });

    el.btnSound.addEventListener('click', function () {
      state.settings.soundEnabled = !state.settings.soundEnabled;
      syncSettingsUI();
      if (state.settings.soundEnabled) Audio.playSelect();
    });

    el.btnVoice.addEventListener('click', function () {
      state.settings.voiceEnabled = !state.settings.voiceEnabled;
      syncSettingsUI();
      if (state.settings.voiceEnabled) {
        Audio.speak('語音朗讀已開啟', true);
      }
    });

    el.btnFullscreen.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', syncFullscreenUI);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUI);

    el.modeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        startNewGame(btn.dataset.mode);
      });
    });

    el.btnResumeGame.addEventListener('click', resumeSavedGame);

    // 教學彈窗
    function openTutorial() {
      el.modalTutorial.classList.remove('hidden');
      Audio.playSelect();
    }
    function closeTutorial() {
      el.modalTutorial.classList.add('hidden');
      Audio.stopSpeech();
    }
    el.btnOpenTutorial.addEventListener('click', openTutorial);
    el.btnInGameRules.addEventListener('click', openTutorial);
    el.btnCloseTutorial.addEventListener('click', closeTutorial);
    el.btnTutorialOk.addEventListener('click', closeTutorial);
    el.modalTutorial.addEventListener('click', function (ev) {
      if (ev.target === el.modalTutorial) closeTutorial();
    });
    el.btnTutorialSpeak.addEventListener('click', function () {
      Audio.speak(
        '數獨有三個簡單規則：第一，每一橫列的數字不能重複；第二，每一直行的數字不能重複；第三，每一個粗框宮格裡面的數字也不能重複。遇到卡關時，隨時可以點提示按鈕看看思路喔！',
        true
      );
    });

    // 全螢幕說明彈窗
    function closeFsModal() {
      el.modalFullscreen.classList.add('hidden');
    }
    el.btnCloseFs.addEventListener('click', closeFsModal);
    el.btnFsOk.addEventListener('click', closeFsModal);
    el.modalFullscreen.addEventListener('click', function (ev) {
      if (ev.target === el.modalFullscreen) closeFsModal();
    });

    // 對局內開關與控制
    el.btnToggleConflict.addEventListener('click', function () {
      state.settings.conflictHighlight = !state.settings.conflictHighlight;
      syncSettingsUI();
      renderBoard();
      renderNumpad();
      Audio.playSelect();
    });

    el.btnToggleTimer.addEventListener('click', function () {
      state.settings.showTimer = !state.settings.showTimer;
      syncSettingsUI();
      Audio.playSelect();
    });

    el.btnUndo.addEventListener('click', handleUndo);
    el.btnErase.addEventListener('click', handleErase);
    el.btnNotes.addEventListener('click', toggleNotesMode);
    el.btnHint.addEventListener('click', handleHint);

    el.btnHintApply.addEventListener('click', applyActiveHint);
    el.btnHintClose.addEventListener('click', function () {
      hideHintCard();
      renderBoard();
    });
    el.btnHintSpeak.addEventListener('click', function () {
      if (state.activeHint) {
        Audio.speak(state.activeHint.reason, true);
      }
    });

    el.btnNewPuzzle.addEventListener('click', function () {
      startNewGame(state.mode);
      showToast('已為您準備一題全新盤面', 1800);
    });

    el.btnRestartPuzzle.addEventListener('click', restartCurrentPuzzle);

    // 過關彈窗按鈕
    el.btnVictoryNext.addEventListener('click', function () {
      el.modalVictory.classList.add('hidden');
      startNewGame(state.mode);
    });

    el.btnVictoryMenu.addEventListener('click', showHome);

    document.addEventListener('keydown', handleKeydown);

    // 停用長按／右鍵選單與圖片拖曳，避免手機／平板誤觸系統選單
    document.addEventListener('contextmenu', function (ev) {
      ev.preventDefault();
    });
    document.addEventListener('dragstart', function (ev) {
      ev.preventDefault();
    });

    window.addEventListener('pagehide', function () {
      if (state.view === 'game' && !state.isSolved) {
        persistGame();
      }
    });
  }

  /* ==================== 初始化 ==================== */
  function init() {
    cacheElements();
    syncSettingsUI();
    syncFullscreenUI();
    renderHomeStats();
    bindEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
