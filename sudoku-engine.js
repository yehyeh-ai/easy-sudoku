/**
 * 輕鬆數獨｜核心數獨演算法與白話推理提示引擎
 * 支援 4×4、6×6、9×9 唯一解題目生成、衝突偵測與邏輯分步提示
 */
(function (global) {
  'use strict';

  const MODES = {
    beginner: {
      id: 'beginner',
      name: '新手入門',
      shortName: '4×4 入門',
      gridLabel: '4×4 四宮格',
      size: 4,
      boxRows: 2,
      boxCols: 2,
      minGivens: 8,
      maxGivens: 9,
      desc: '填入 1～4，幾分鐘就能輕鬆完成，最適合初次體驗。'
    },
    easy: {
      id: 'easy',
      name: '輕鬆進階',
      shortName: '6×6 進階',
      gridLabel: '6×6 六宮格',
      size: 6,
      boxRows: 2,
      boxCols: 3,
      minGivens: 18,
      maxGivens: 20,
      desc: '填入 1～6，分成 6 個宮格，大字清晰、節奏舒適。'
    },
    standard: {
      id: 'standard',
      name: '經典標準',
      shortName: '9×9 輕鬆',
      gridLabel: '9×9 九宮格',
      size: 9,
      boxRows: 3,
      boxCols: 3,
      minGivens: 40,
      maxGivens: 44,
      desc: '正統九宮格數獨，提示數字較充足，順著思路不卡關。'
    },
    challenge: {
      id: 'challenge',
      name: '經典挑戰',
      shortName: '9×9 挑戰',
      gridLabel: '9×9 九宮格',
      size: 9,
      boxRows: 3,
      boxCols: 3,
      minGivens: 31,
      maxGivens: 34,
      desc: '較少提示數字，搭配候選筆記慢慢推敲，過關超有成就感。'
    }
  };

  function getModeSpec(modeId) {
    return MODES[modeId] || MODES.beginner;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function getBoxIndex(r, c, spec) {
    const boxesPerRow = spec.size / spec.boxCols;
    return Math.floor(r / spec.boxRows) * boxesPerRow + Math.floor(c / spec.boxCols);
  }

  function getBoxCells(boxIdx, spec) {
    const boxesPerRow = spec.size / spec.boxCols;
    const startR = Math.floor(boxIdx / boxesPerRow) * spec.boxRows;
    const startC = (boxIdx % boxesPerRow) * spec.boxCols;
    const cells = [];
    for (let dr = 0; dr < spec.boxRows; dr++) {
      for (let dc = 0; dc < spec.boxCols; dc++) {
        cells.push((startR + dr) * spec.size + (startC + dc));
      }
    }
    return cells;
  }

  function getRowCells(r, spec) {
    const cells = [];
    const base = r * spec.size;
    for (let c = 0; c < spec.size; c++) cells.push(base + c);
    return cells;
  }

  function getColCells(c, spec) {
    const cells = [];
    for (let r = 0; r < spec.size; r++) cells.push(r * spec.size + c);
    return cells;
  }

  function getPeerIndices(index, spec) {
    const r = Math.floor(index / spec.size);
    const c = index % spec.size;
    const boxIdx = getBoxIndex(r, c, spec);
    const set = new Set();
    getRowCells(r, spec).forEach(function (i) { set.add(i); });
    getColCells(c, spec).forEach(function (i) { set.add(i); });
    getBoxCells(boxIdx, spec).forEach(function (i) { set.add(i); });
    set.delete(index);
    return Array.from(set);
  }

  /* ==================== 完整解盤面生成 ==================== */
  function generateSolvedBoard(spec) {
    const size = spec.size;
    const total = size * size;
    const board = new Array(total).fill(0);
    const rowMask = new Array(size).fill(0);
    const colMask = new Array(size).fill(0);
    const boxMask = new Array(size).fill(0);
    const digits = [];
    for (let d = 1; d <= size; d++) digits.push(d);

    function backtrack(pos) {
      if (pos === total) return true;
      const r = Math.floor(pos / size);
      const c = pos % size;
      const b = getBoxIndex(r, c, spec);
      const used = rowMask[r] | colMask[c] | boxMask[b];
      const order = shuffle(digits);

      for (let i = 0; i < order.length; i++) {
        const d = order[i];
        const bit = 1 << d;
        if (used & bit) continue;
        board[pos] = d;
        rowMask[r] |= bit;
        colMask[c] |= bit;
        boxMask[b] |= bit;

        if (backtrack(pos + 1)) return true;

        board[pos] = 0;
        rowMask[r] &= ~bit;
        colMask[c] &= ~bit;
        boxMask[b] &= ~bit;
      }
      return false;
    }

    backtrack(0);
    return board;
  }

  /* ==================== 唯一解驗證器（MRV + Bitmask） ==================== */
  function countSolutions(inputBoard, spec, limit) {
    const maxCount = limit || 2;
    const size = spec.size;
    const total = size * size;
    const board = inputBoard.slice();
    const rowMask = new Array(size).fill(0);
    const colMask = new Array(size).fill(0);
    const boxMask = new Array(size).fill(0);
    const fullMask = ((1 << (size + 1)) - 1) ^ 1; // bits 1..size

    for (let i = 0; i < total; i++) {
      const val = board[i];
      if (val !== 0) {
        const r = Math.floor(i / size);
        const c = i % size;
        const b = getBoxIndex(r, c, spec);
        const bit = 1 << val;
        if ((rowMask[r] & bit) || (colMask[c] & bit) || (boxMask[b] & bit)) {
          return 0;
        }
        rowMask[r] |= bit;
        colMask[c] |= bit;
        boxMask[b] |= bit;
      }
    }

    let solutions = 0;

    function popcount(x) {
      let n = 0;
      let v = x;
      while (v) {
        v &= v - 1;
        n++;
      }
      return n;
    }

    function solve() {
      if (solutions >= maxCount) return;

      // 找出候選數最少的空格（MRV）
      let bestPos = -1;
      let bestMask = 0;
      let bestCount = size + 1;

      for (let i = 0; i < total; i++) {
        if (board[i] !== 0) continue;
        const r = Math.floor(i / size);
        const c = i % size;
        const b = getBoxIndex(r, c, spec);
        const avail = fullMask & ~(rowMask[r] | colMask[c] | boxMask[b]);
        if (avail === 0) return; // 死路
        const cnt = popcount(avail);
        if (cnt < bestCount) {
          bestCount = cnt;
          bestPos = i;
          bestMask = avail;
          if (cnt === 1) break;
        }
      }

      if (bestPos === -1) {
        solutions++;
        return;
      }

      const r = Math.floor(bestPos / size);
      const c = bestPos % size;
      const b = getBoxIndex(r, c, spec);
      let m = bestMask;

      while (m && solutions < maxCount) {
        const bit = m & -m;
        m ^= bit;
        const d = Math.round(Math.log2(bit));
        board[bestPos] = d;
        rowMask[r] |= bit;
        colMask[c] |= bit;
        boxMask[b] |= bit;

        solve();

        board[bestPos] = 0;
        rowMask[r] &= ~bit;
        colMask[c] &= ~bit;
        boxMask[b] &= ~bit;
      }
    }

    solve();
    return solutions;
  }

  /* ==================== 唯一解題目產生器 ==================== */
  function generatePuzzle(modeId) {
    const spec = getModeSpec(modeId);
    const size = spec.size;
    const total = size * size;
    const targetGivens =
      spec.minGivens + Math.floor(Math.random() * (spec.maxGivens - spec.minGivens + 1));

    const solution = generateSolvedBoard(spec);
    const puzzle = solution.slice();

    // 隨機挖空順序（對 9x9 嘗試成對對稱挖空，使盤面美觀均勻）
    const indices = [];
    for (let i = 0; i < total; i++) indices.push(i);
    const order = shuffle(indices);

    let givens = total;

    for (let i = 0; i < order.length && givens > targetGivens; i++) {
      const idx = order[i];
      if (puzzle[idx] === 0) continue;

      const sym = total - 1 - idx;
      const tryPair = size === 9 && sym !== idx && puzzle[sym] !== 0 && givens - 2 >= targetGivens;

      if (tryPair) {
        const backupA = puzzle[idx];
        const backupB = puzzle[sym];
        puzzle[idx] = 0;
        puzzle[sym] = 0;
        if (countSolutions(puzzle, spec, 2) === 1) {
          givens -= 2;
          continue;
        }
        puzzle[idx] = backupA;
        puzzle[sym] = backupB;
      }

      const backup = puzzle[idx];
      puzzle[idx] = 0;
      if (countSolutions(puzzle, spec, 2) === 1) {
        givens -= 1;
      } else {
        puzzle[idx] = backup;
      }
    }

    return {
      mode: spec.id,
      size: size,
      boxRows: spec.boxRows,
      boxCols: spec.boxCols,
      puzzle: puzzle,
      solution: solution,
      givens: givens
    };
  }

  /* ==================== 衝突與完成狀態偵測 ==================== */
  function findConflicts(board, spec) {
    const size = spec.size;
    const conflicts = new Set();

    function checkGroup(cells) {
      const seen = {};
      for (let i = 0; i < cells.length; i++) {
        const idx = cells[i];
        const v = board[idx];
        if (!v) continue;
        if (seen[v] !== undefined) {
          conflicts.add(seen[v]);
          conflicts.add(idx);
        } else {
          seen[v] = idx;
        }
      }
    }

    for (let r = 0; r < size; r++) checkGroup(getRowCells(r, spec));
    for (let c = 0; c < size; c++) checkGroup(getColCells(c, spec));
    for (let b = 0; b < size; b++) checkGroup(getBoxCells(b, spec));

    return conflicts;
  }

  function isGroupCompleteAndValid(cells, board, spec) {
    const seen = new Set();
    for (let i = 0; i < cells.length; i++) {
      const v = board[cells[i]];
      if (!v || v < 1 || v > spec.size || seen.has(v)) return false;
      seen.add(v);
    }
    return seen.size === spec.size;
  }

  function getCompletedUnitsForCell(index, board, spec) {
    const r = Math.floor(index / spec.size);
    const c = index % spec.size;
    const b = getBoxIndex(r, c, spec);
    const completed = [];

    const rowCells = getRowCells(r, spec);
    if (isGroupCompleteAndValid(rowCells, board, spec)) completed.push(rowCells);

    const colCells = getColCells(c, spec);
    if (isGroupCompleteAndValid(colCells, board, spec)) completed.push(colCells);

    const boxCells = getBoxCells(b, spec);
    if (isGroupCompleteAndValid(boxCells, board, spec)) completed.push(boxCells);

    return completed;
  }

  function isBoardSolved(board, solution, spec) {
    if (!board || !solution || board.length !== solution.length) return false;
    for (let i = 0; i < board.length; i++) {
      if (!board[i]) return false;
    }
    return findConflicts(board, spec).size === 0;
  }

  /* ==================== 候選數與白話中文提示引擎 ==================== */
  function getCandidates(board, index, spec) {
    if (board[index] !== 0) return [];
    const peers = getPeerIndices(index, spec);
    const used = new Set();
    for (let i = 0; i < peers.length; i++) {
      const v = board[peers[i]];
      if (v) used.add(v);
    }
    const cands = [];
    for (let d = 1; d <= spec.size; d++) {
      if (!used.has(d)) cands.push(d);
    }
    return cands;
  }

  function getBoxName(boxIdx, spec) {
    const boxesPerRow = spec.size / spec.boxCols;
    const br = Math.floor(boxIdx / boxesPerRow);
    const bc = boxIdx % boxesPerRow;

    if (spec.size === 4) {
      const names = ['左上', '右上', '左下', '右下'];
      return names[boxIdx] + '宮格';
    }
    if (spec.size === 6) {
      const rowNames = ['上方', '中間', '下方'];
      const colNames = ['左側', '右側'];
      return rowNames[br] + colNames[bc] + '宮格';
    }
    const rNames = ['左上', '中上', '右上', '左中', '正中', '右中', '左下', '中下', '右下'];
    return (rNames[boxIdx] || ('第 ' + (boxIdx + 1))) + '宮格';
  }

  function getSmartHint(board, puzzle, solution, spec) {
    const size = spec.size;
    const total = size * size;

    // 1. 先檢查玩家是否有填入與正確答案不同的數字
    const conflicts = findConflicts(board, spec);
    for (let i = 0; i < total; i++) {
      if (puzzle[i] === 0 && board[i] !== 0 && board[i] !== solution[i]) {
        const r = Math.floor(i / size) + 1;
        const c = (i % size) + 1;
        const isConflicting = conflicts.has(i);
        return {
          type: 'fix',
          index: i,
          row: r,
          col: c,
          value: solution[i],
          title: isConflicting ? '先檢查這個重複的數字' : '這格的數字可以再檢查看看',
          reason: isConflicting
            ? `第 ${r} 橫列、第 ${c} 直行的「${board[i]}」和同一行、列或宮格衝突了，建議先清除，這格其實應該是「${solution[i]}」喔！`
            : `第 ${r} 橫列、第 ${c} 直行目前填的「${board[i]}」在後續會卡關，可以改試試看填入「${solution[i]}」。`,
          relatedCells: [i]
        };
      }
    }

    // 2. 尋找「唯一最後一格」（某行、某列、某宮只剩 1 個空格）
    for (let r = 0; r < size; r++) {
      const cells = getRowCells(r, spec);
      const empties = cells.filter(function (idx) { return board[idx] === 0; });
      if (empties.length === 1) {
        const idx = empties[0];
        const col = (idx % size) + 1;
        return {
          type: 'fill',
          index: idx,
          row: r + 1,
          col: col,
          value: solution[idx],
          title: '橫列最後一格',
          reason: `第 ${r + 1} 橫列只剩下第 ${col} 格還沒填了，1 到 ${size} 裡面剛好還缺數字「${solution[idx]}」！`,
          relatedCells: cells
        };
      }
    }

    for (let c = 0; c < size; c++) {
      const cells = getColCells(c, spec);
      const empties = cells.filter(function (idx) { return board[idx] === 0; });
      if (empties.length === 1) {
        const idx = empties[0];
        const row = Math.floor(idx / size) + 1;
        return {
          type: 'fill',
          index: idx,
          row: row,
          col: c + 1,
          value: solution[idx],
          title: '直行最後一格',
          reason: `第 ${c + 1} 直行只剩下第 ${row} 格空著，數一數還缺少數字「${solution[idx]}」！`,
          relatedCells: cells
        };
      }
    }

    for (let b = 0; b < size; b++) {
      const cells = getBoxCells(b, spec);
      const empties = cells.filter(function (idx) { return board[idx] === 0; });
      if (empties.length === 1) {
        const idx = empties[0];
        const row = Math.floor(idx / size) + 1;
        const col = (idx % size) + 1;
        return {
          type: 'fill',
          index: idx,
          row: row,
          col: col,
          value: solution[idx],
          title: '宮格最後一格',
          reason: `${getBoxName(b, spec)}只剩下最後這 1 個空格，對照 1 到 ${size}，這格就是「${solution[idx]}」！`,
          relatedCells: cells
        };
      }
    }

    // 3. 唯餘數法（某格的候選數只有 1 個）
    for (let i = 0; i < total; i++) {
      if (board[i] !== 0) continue;
      const cands = getCandidates(board, i, spec);
      if (cands.length === 1) {
        const r = Math.floor(i / size) + 1;
        const c = (i % size) + 1;
        const b = getBoxIndex(r - 1, c - 1, spec);
        return {
          type: 'fill',
          index: i,
          row: r,
          col: c,
          value: cands[0],
          title: '唯一可填的數字',
          reason: `看看第 ${r} 橫列、第 ${c} 直行以及${getBoxName(b, spec)}，除了「${cands[0]}」以外其他數字都已經出現過了，所以這格只能填「${cands[0]}」。`,
          relatedCells: getPeerIndices(i, spec).concat([i])
        };
      }
    }

    // 4. 隱藏單數法（宮格／橫列／直行排除法）
    for (let b = 0; b < size; b++) {
      const cells = getBoxCells(b, spec);
      for (let d = 1; d <= size; d++) {
        if (cells.some(function (idx) { return board[idx] === d; })) continue;
        const spots = cells.filter(function (idx) {
          return board[idx] === 0 && getCandidates(board, idx, spec).indexOf(d) !== -1;
        });
        if (spots.length === 1) {
          const idx = spots[0];
          const r = Math.floor(idx / size) + 1;
          const c = (idx % size) + 1;
          return {
            type: 'fill',
            index: idx,
            row: r,
            col: c,
            value: d,
            title: '宮格排除法',
            reason: `在${getBoxName(b, spec)}裡，數字「${d}」因為其他橫列或直行已經出現過而被排除了，只剩第 ${r} 列第 ${c} 行可以放「${d}」。`,
            relatedCells: cells
          };
        }
      }
    }

    for (let r = 0; r < size; r++) {
      const cells = getRowCells(r, spec);
      for (let d = 1; d <= size; d++) {
        if (cells.some(function (idx) { return board[idx] === d; })) continue;
        const spots = cells.filter(function (idx) {
          return board[idx] === 0 && getCandidates(board, idx, spec).indexOf(d) !== -1;
        });
        if (spots.length === 1) {
          const idx = spots[0];
          const c = (idx % size) + 1;
          return {
            type: 'fill',
            index: idx,
            row: r + 1,
            col: c,
            value: d,
            title: '橫列排除法',
            reason: `在第 ${r + 1} 橫列裡，數字「${d}」只能放在第 ${c} 行這一格，其他空格所在的直行或宮格都已經有「${d}」了。`,
            relatedCells: cells
          };
        }
      }
    }

    for (let c = 0; c < size; c++) {
      const cells = getColCells(c, spec);
      for (let d = 1; d <= size; d++) {
        if (cells.some(function (idx) { return board[idx] === d; })) continue;
        const spots = cells.filter(function (idx) {
          return board[idx] === 0 && getCandidates(board, idx, spec).indexOf(d) !== -1;
        });
        if (spots.length === 1) {
          const idx = spots[0];
          const r = Math.floor(idx / size) + 1;
          return {
            type: 'fill',
            index: idx,
            row: r,
            col: c + 1,
            value: d,
            title: '直行排除法',
            reason: `在第 ${c + 1} 直行裡，經過排除後，只有第 ${r} 橫列這格能填入數字「${d}」。`,
            relatedCells: cells
          };
        }
      }
    }

    // 5. 進階題兜底：挑一個候選數最少的空格
    let bestIdx = -1;
    let bestLen = size + 1;
    for (let i = 0; i < total; i++) {
      if (board[i] !== 0) continue;
      const len = getCandidates(board, i, spec).length;
      if (len > 0 && len < bestLen) {
        bestLen = len;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1) {
      const r = Math.floor(bestIdx / size) + 1;
      const c = (bestIdx % size) + 1;
      return {
        type: 'fill',
        index: bestIdx,
        row: r,
        col: c,
        value: solution[bestIdx],
        title: '貼心引路提示',
        reason: `這一步需要跨宮格綜合推敲，可以先從第 ${r} 橫列、第 ${c} 直行著手，這裡填入「${solution[bestIdx]}」會讓後面順暢很多！`,
        relatedCells: [bestIdx]
      };
    }

    return null;
  }

  global.SudokuEngine = {
    MODES: MODES,
    getModeSpec: getModeSpec,
    getBoxIndex: getBoxIndex,
    getRowCells: getRowCells,
    getColCells: getColCells,
    getBoxCells: getBoxCells,
    getPeerIndices: getPeerIndices,
    generatePuzzle: generatePuzzle,
    countSolutions: countSolutions,
    findConflicts: findConflicts,
    getCompletedUnitsForCell: getCompletedUnitsForCell,
    isBoardSolved: isBoardSolved,
    getCandidates: getCandidates,
    getSmartHint: getSmartHint
  };
})(window);
