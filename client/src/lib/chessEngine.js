// Board index 0 = a8 (top-left), 63 = h1. White (uppercase) sits at the bottom, black (lowercase) at the top.

const VALUE = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };

const PST = {
  P: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  N: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  B: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  R: [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0,
  ],
  Q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  K: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20,
  ],
};

const KNIGHT_DIRS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];
const KING_DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

const colorOf = (piece) => (piece === ' ' ? null : piece === piece.toUpperCase() ? 'w' : 'b');
export const other = (color) => (color === 'w' ? 'b' : 'w');

export function initialState() {
  const board = new Array(64).fill(' ');
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let f = 0; f < 8; f += 1) {
    board[f] = back[f];
    board[8 + f] = 'p';
    board[48 + f] = 'P';
    board[56 + f] = back[f].toUpperCase();
  }
  return { board, turn: 'w', ep: null, castle: { wk: true, wq: true, bk: true, bq: true } };
}

export function findKing(board, color) {
  const king = color === 'w' ? 'K' : 'k';
  for (let i = 0; i < 64; i += 1) if (board[i] === king) return i;
  return -1;
}

export function isAttacked(board, sq, by) {
  const r = sq >> 3;
  const f = sq & 7;
  if (by === 'w') {
    if (r < 7) {
      if (f > 0 && board[sq + 7] === 'P') return true;
      if (f < 7 && board[sq + 9] === 'P') return true;
    }
  } else if (r > 0) {
    if (f > 0 && board[sq - 9] === 'p') return true;
    if (f < 7 && board[sq - 7] === 'p') return true;
  }
  for (const [dr, df] of KNIGHT_DIRS) {
    const rr = r + dr;
    const ff = f + df;
    if (rr < 0 || rr > 7 || ff < 0 || ff > 7) continue;
    const piece = board[rr * 8 + ff];
    if (piece === (by === 'w' ? 'N' : 'n')) return true;
  }
  for (const [dr, df] of KING_DIRS) {
    const rr = r + dr;
    const ff = f + df;
    if (rr < 0 || rr > 7 || ff < 0 || ff > 7) continue;
    if (board[rr * 8 + ff] === (by === 'w' ? 'K' : 'k')) return true;
  }
  const rookLike = by === 'w' ? ['R', 'Q'] : ['r', 'q'];
  for (const [dr, df] of ROOK_DIRS) {
    let rr = r + dr;
    let ff = f + df;
    while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
      const piece = board[rr * 8 + ff];
      if (piece !== ' ') {
        if (rookLike.includes(piece)) return true;
        break;
      }
      rr += dr;
      ff += df;
    }
  }
  const bishopLike = by === 'w' ? ['B', 'Q'] : ['b', 'q'];
  for (const [dr, df] of BISHOP_DIRS) {
    let rr = r + dr;
    let ff = f + df;
    while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
      const piece = board[rr * 8 + ff];
      if (piece !== ' ') {
        if (bishopLike.includes(piece)) return true;
        break;
      }
      rr += dr;
      ff += df;
    }
  }
  return false;
}

export function inCheck(state, color) {
  const king = findKing(state.board, color);
  return king !== -1 && isAttacked(state.board, king, other(color));
}

function pushPawn(moves, state, from, to, piece, captured, flags) {
  const promoRank = state.turn === 'w' ? 0 : 7;
  if (to >> 3 === promoRank) {
    moves.push({ from, to, piece, captured, promotion: state.turn === 'w' ? 'Q' : 'q', ...flags });
  } else {
    moves.push({ from, to, piece, captured, promotion: null, ...flags });
  }
}

export function generatePseudoMoves(state, color) {
  const moves = [];
  const { board, ep, castle } = state;
  const promoteRank = color === 'w' ? 0 : 7;
  const startRank = color === 'w' ? 6 : 1;

  const addStep = (from, to, piece, flags = {}) => {
    const target = board[to];
    if (target === ' ') {
      moves.push({ from, to, piece, captured: '', promotion: null, ...flags });
    } else if (colorOf(target) !== color) {
      moves.push({ from, to, piece, captured: target, promotion: null, ...flags });
    }
  };

  for (let sq = 0; sq < 64; sq += 1) {
    const piece = board[sq];
    if (piece === ' ' || colorOf(piece) !== color) continue;
    const r = sq >> 3;
    const f = sq & 7;
    const kind = piece.toUpperCase();

    if (kind === 'P') {
      const dir = color === 'w' ? -8 : 8;
      const one = sq + dir;
      if (board[one] === ' ') {
        pushPawn(moves, { ...state, turn: color }, sq, one, piece, '', {});
        if (r === startRank && board[sq + 2 * dir] === ' ') {
          moves.push({ from: sq, to: sq + 2 * dir, piece, captured: '', promotion: null, double: true });
        }
      }
      for (const df of [-1, 1]) {
        const ff = f + df;
        if (ff < 0 || ff > 7) continue;
        const to = sq + dir + df;
        const target = board[to];
        if (target !== ' ') {
          if (colorOf(target) !== color) {
            pushPawn(moves, { ...state, turn: color }, sq, to, piece, target, {});
          }
        } else if (ep === to) {
          moves.push({
            from: sq,
            to,
            piece,
            captured: color === 'w' ? 'p' : 'P',
            promotion: null,
            ep: true,
          });
        }
      }
      continue;
    }

    if (kind === 'N') {
      for (const [dr, df] of KNIGHT_DIRS) {
        const rr = r + dr;
        const ff = f + df;
        if (rr < 0 || rr > 7 || ff < 0 || ff > 7) continue;
        addStep(sq, rr * 8 + ff, piece);
      }
      continue;
    }

    if (kind === 'K') {
      for (const [dr, df] of KING_DIRS) {
        const rr = r + dr;
        const ff = f + df;
        if (rr < 0 || rr > 7 || ff < 0 || ff > 7) continue;
        addStep(sq, rr * 8 + ff, piece);
      }
      const enemy = other(color);
      if (color === 'w' && sq === 60) {
        if (
          castle.wk &&
          board[61] === ' ' &&
          board[62] === ' ' &&
          board[63] === 'R' &&
          !isAttacked(board, 60, enemy) &&
          !isAttacked(board, 61, enemy) &&
          !isAttacked(board, 62, enemy)
        ) {
          moves.push({ from: 60, to: 62, piece, captured: '', promotion: null, castle: 'K' });
        }
        if (
          castle.wq &&
          board[59] === ' ' &&
          board[58] === ' ' &&
          board[57] === ' ' &&
          board[56] === 'R' &&
          !isAttacked(board, 60, enemy) &&
          !isAttacked(board, 59, enemy) &&
          !isAttacked(board, 58, enemy)
        ) {
          moves.push({ from: 60, to: 58, piece, captured: '', promotion: null, castle: 'Q' });
        }
      } else if (color === 'b' && sq === 4) {
        if (
          castle.bk &&
          board[5] === ' ' &&
          board[6] === ' ' &&
          board[7] === 'r' &&
          !isAttacked(board, 4, enemy) &&
          !isAttacked(board, 5, enemy) &&
          !isAttacked(board, 6, enemy)
        ) {
          moves.push({ from: 4, to: 6, piece, captured: '', promotion: null, castle: 'K' });
        }
        if (
          castle.bq &&
          board[1] === ' ' &&
          board[2] === ' ' &&
          board[3] === ' ' &&
          board[0] === 'r' &&
          !isAttacked(board, 4, enemy) &&
          !isAttacked(board, 3, enemy) &&
          !isAttacked(board, 2, enemy)
        ) {
          moves.push({ from: 4, to: 2, piece, captured: '', promotion: null, castle: 'Q' });
        }
      }
      continue;
    }

    const dirs =
      kind === 'B' ? BISHOP_DIRS : kind === 'R' ? ROOK_DIRS : [...ROOK_DIRS, ...BISHOP_DIRS];
    for (const [dr, df] of dirs) {
      let rr = r + dr;
      let ff = f + df;
      while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
        const to = rr * 8 + ff;
        const target = board[to];
        if (target === ' ') {
          moves.push({ from: sq, to, piece, captured: '', promotion: null });
        } else {
          if (colorOf(target) !== color) {
            moves.push({ from: sq, to, piece, captured: target, promotion: null });
          }
          break;
        }
        rr += dr;
        ff += df;
      }
    }
  }
  return moves;
}

export function makeMove(state, move) {
  const board = [...state.board];
  const { from, to } = move;
  const piece = move.piece ?? board[from];
  const color = colorOf(piece);
  const castle = { ...state.castle };

  board[from] = ' ';
  if (move.ep) {
    board[to + (color === 'w' ? 8 : -8)] = ' ';
  }
  board[to] = move.promotion ? move.promotion : piece;

  if (move.castle) {
    if (color === 'w' && move.castle === 'K') {
      board[61] = board[63];
      board[63] = ' ';
    } else if (color === 'w') {
      board[59] = board[56];
      board[56] = ' ';
    } else if (move.castle === 'K') {
      board[5] = board[7];
      board[7] = ' ';
    } else {
      board[3] = board[0];
      board[0] = ' ';
    }
  }

  const kind = piece.toUpperCase();
  if (kind === 'K') {
    if (color === 'w') {
      castle.wk = false;
      castle.wq = false;
    } else {
      castle.bk = false;
      castle.bq = false;
    }
  }
  if (from === 63 || to === 63) castle.wk = false;
  if (from === 56 || to === 56) castle.wq = false;
  if (from === 7 || to === 7) castle.bk = false;
  if (from === 0 || to === 0) castle.bq = false;

  let ep = null;
  if (kind === 'P' && Math.abs(to - from) === 16) ep = (from + to) / 2;

  return { board, turn: other(state.turn), ep, castle };
}

export function legalMoves(state, color = state.turn) {
  const pseudo = generatePseudoMoves(state, color);
  return pseudo.filter((move) => !inCheck(makeMove(state, move), color));
}

export function statusOf(state) {
  const check = inCheck(state, state.turn);
  const moves = legalMoves(state, state.turn);
  if (moves.length === 0) return check ? 'checkmate' : 'stalemate';
  return check ? 'check' : null;
}

export function evaluateWhite(board) {
  let score = 0;
  for (let i = 0; i < 64; i += 1) {
    const piece = board[i];
    if (piece === ' ') continue;
    const kind = piece.toUpperCase();
    if (colorOf(piece) === 'w') score += VALUE[kind] + PST[kind][i];
    else score -= VALUE[kind] + PST[kind][i ^ 56];
  }
  return score;
}

const MATE = 100000;
const ABORT = Symbol('abort');
let nodes = 0;
let deadline = 0;

function orderMoves(moves) {
  return moves
    .map((move) => ({
      move,
      priority:
        (move.captured ? 10 * VALUE[move.captured.toUpperCase()] - VALUE[move.piece.toUpperCase()] : 0) +
        (move.promotion ? 800 : 0),
    }))
    .sort((a, b) => b.priority - a.priority)
    .map((item) => item.move);
}

function negamax(state, depth, alpha, beta, ply) {
  nodes += 1;
  if ((nodes & 255) === 0 && Date.now() > deadline) throw ABORT;
  const color = state.turn;
  if (depth <= 0) {
    const e = evaluateWhite(state.board);
    return color === 'w' ? e : -e;
  }
  const moves = legalMoves(state, color);
  if (moves.length === 0) return inCheck(state, color) ? -MATE + ply : 0;
  let best = -Infinity;
  for (const move of orderMoves(moves)) {
    const score = -negamax(makeMove(state, move), depth - 1, -beta, -alpha, ply + 1);
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

export function chessStrength(level) {
  if (level <= 10) return 'Beginner';
  if (level <= 25) return 'Casual';
  if (level <= 45) return 'Club player';
  if (level <= 70) return 'Sharp';
  if (level <= 90) return 'Master';
  return 'Grandmaster';
}

export function chooseAiMove(state, level) {
  const moves = legalMoves(state, 'b');
  if (!moves.length) return null;
  const blunder =
    level <= 10 ? 0.55 : level <= 25 ? 0.35 : level <= 45 ? 0.16 : level <= 70 ? 0.05 : 0;
  if (Math.random() < blunder) return moves[Math.floor(Math.random() * moves.length)];

  const maxDepth = level <= 10 ? 1 : level <= 30 ? 2 : level <= 65 ? 3 : 4;
  const budget = level <= 10 ? 60 : level <= 30 ? 160 : level <= 65 ? 380 : level <= 85 ? 750 : 1200;

  nodes = 0;
  deadline = Date.now() + budget;
  let best = moves[0];
  let bestScore = -Infinity;

  for (let depth = 1; depth <= maxDepth; depth += 1) {
    try {
      let alpha = -Infinity;
      let localBest = moves[0];
      let localScore = -Infinity;
      const ordered = [best, ...moves.filter((move) => move !== best)];
      for (const move of ordered) {
        const score =
          -negamax(makeMove(state, move), depth - 1, -Infinity, -alpha, 1) + Math.random() * 3;
        if (score > localScore) {
          localScore = score;
          localBest = move;
        }
        if (score > alpha) alpha = score;
      }
      best = localBest;
      bestScore = localScore;
      if (Math.abs(bestScore) > MATE - 200) break;
    } catch (err) {
      if (err === ABORT) break;
      throw err;
    }
  }
  return best;
}
