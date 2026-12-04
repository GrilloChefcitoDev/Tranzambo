import { useEffect, useState } from 'react';
import { RotateCcw, ArrowUpDown } from 'lucide-react';
import { ambientAudio } from '../../utils/ambientMusic';

type Color = 'w' | 'b';
type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

interface Piece {
  color: Color;
  type: PieceType;
}

type Board = (Piece | null)[][];

interface Move {
  from: [number, number];
  to: [number, number];
  promotion?: PieceType;
  isCastle?: 'K' | 'Q';
  isEnPassant?: boolean;
}

interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

interface GameSnapshot {
  board: Board;
  turn: Color;
  castling: CastlingRights;
  enPassant: [number, number] | null;
}

const UNICODE_PIECES: Record<Color, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

function createInitialBoard(): Board {
  const backRow: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: Board = Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: backRow[c] };
    board[1][c] = { color: 'b', type: 'p' };
    board[6][c] = { color: 'w', type: 'p' };
    board[7][c] = { color: 'w', type: backRow[c] };
  }
  return board;
}

function cloneBoard(board: Board): Board {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function isSquareAttacked(board: Board, targetR: number, targetC: number, attackerColor: Color): boolean {
  // Pawn attacks
  const pawnDir = attackerColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = targetR + pawnDir;
    const pc = targetC + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.color === attackerColor && p.type === 'p') return true;
    }
  }
  // Knight attacks
  const knightMoves = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightMoves) {
    const nr = targetR + dr;
    const nc = targetC + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.color === attackerColor && p.type === 'n') return true;
    }
  }
  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = targetR + dr;
      const kc = targetC + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.color === attackerColor && p.type === 'k') return true;
      }
    }
  }
  // Orthogonal (Rook / Queen)
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === attackerColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  // Diagonal (Bishop / Queen)
  for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    let r = targetR + dr;
    let c = targetC + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.color === attackerColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  return false;
}

function findKing(board: Board, color: Color): [number, number] | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color && p.type === 'k') return [r, c];
    }
  }
  return null;
}

function isInCheck(board: Board, color: Color): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  return isSquareAttacked(board, king[0], king[1], color === 'w' ? 'b' : 'w');
}

function applyMove(snap: GameSnapshot, move: Move): GameSnapshot {
  const board = cloneBoard(snap.board);
  const castling = { ...snap.castling };
  const [fr, fc] = move.from;
  const [tr, tc] = move.to;
  const piece = board[fr][fc];
  if (!piece) return snap;

  let nextEnPassant: [number, number] | null = null;

  // En passant capture
  if (move.isEnPassant && piece.type === 'p') {
    board[fr][tc] = null;
  }

  // Double pawn push sets en passant square
  if (piece.type === 'p' && Math.abs(tr - fr) === 2) {
    nextEnPassant = [(fr + tr) / 2, fc];
  }

  // Castling rook shift
  if (move.isCastle === 'K') {
    board[tr][5] = board[tr][7];
    board[tr][7] = null;
  } else if (move.isCastle === 'Q') {
    board[tr][3] = board[tr][0];
    board[tr][0] = null;
  }

  // Update castling rights
  if (piece.type === 'k') {
    if (piece.color === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (piece.type === 'r') {
    if (fr === 7 && fc === 0) castling.wQ = false;
    if (fr === 7 && fc === 7) castling.wK = false;
    if (fr === 0 && fc === 0) castling.bQ = false;
    if (fr === 0 && fc === 7) castling.bK = false;
  }
  if (tr === 0 && tc === 0) castling.bQ = false;
  if (tr === 0 && tc === 7) castling.bK = false;
  if (tr === 7 && tc === 0) castling.wQ = false;
  if (tr === 7 && tc === 7) castling.wK = false;

  board[tr][tc] = move.promotion
    ? { color: piece.color, type: move.promotion }
    : piece;
  board[fr][fc] = null;

  return {
    board,
    turn: snap.turn === 'w' ? 'b' : 'w',
    castling,
    enPassant: nextEnPassant,
  };
}

function generateLegalMoves(snap: GameSnapshot): Move[] {
  const { board, turn, castling, enPassant } = snap;
  const enemy: Color = turn === 'w' ? 'b' : 'w';
  const pseudo: Move[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== turn) continue;

      if (p.type === 'p') {
        const dir = turn === 'w' ? -1 : 1;
        const startRow = turn === 'w' ? 6 : 1;
        const promoRow = turn === 'w' ? 0 : 7;

        if (inBounds(r + dir, c) && !board[r + dir][c]) {
          if (r + dir === promoRow) {
            pseudo.push({ from: [r, c], to: [r + dir, c], promotion: 'q' });
          } else {
            pseudo.push({ from: [r, c], to: [r + dir, c] });
            if (r === startRow && !board[r + dir * 2][c]) {
              pseudo.push({ from: [r, c], to: [r + dir * 2, c] });
            }
          }
        }
        for (const dc of [-1, 1]) {
          const nr = r + dir;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          const target = board[nr][nc];
          if (target && target.color === enemy) {
            if (nr === promoRow) {
              pseudo.push({ from: [r, c], to: [nr, nc], promotion: 'q' });
            } else {
              pseudo.push({ from: [r, c], to: [nr, nc] });
            }
          } else if (enPassant && enPassant[0] === nr && enPassant[1] === nc) {
            pseudo.push({ from: [r, c], to: [nr, nc], isEnPassant: true });
          }
        }
      } else if (p.type === 'n') {
        for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
          const nr = r + dr;
          const nc = c + dc;
          if (inBounds(nr, nc) && board[nr][nc]?.color !== turn) {
            pseudo.push({ from: [r, c], to: [nr, nc] });
          }
        }
      } else if (p.type === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (inBounds(nr, nc) && board[nr][nc]?.color !== turn) {
              pseudo.push({ from: [r, c], to: [nr, nc] });
            }
          }
        }
        // Castling
        const homeRow = turn === 'w' ? 7 : 0;
        if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, enemy)) {
          const canK = turn === 'w' ? castling.wK : castling.bK;
          const canQ = turn === 'w' ? castling.wQ : castling.bQ;
          if (
            canK &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            board[homeRow][7]?.type === 'r' &&
            board[homeRow][7]?.color === turn &&
            !isSquareAttacked(board, homeRow, 5, enemy) &&
            !isSquareAttacked(board, homeRow, 6, enemy)
          ) {
            pseudo.push({ from: [r, c], to: [homeRow, 6], isCastle: 'K' });
          }
          if (
            canQ &&
            !board[homeRow][1] &&
            !board[homeRow][2] &&
            !board[homeRow][3] &&
            board[homeRow][0]?.type === 'r' &&
            board[homeRow][0]?.color === turn &&
            !isSquareAttacked(board, homeRow, 3, enemy) &&
            !isSquareAttacked(board, homeRow, 2, enemy)
          ) {
            pseudo.push({ from: [r, c], to: [homeRow, 2], isCastle: 'Q' });
          }
        }
      } else {
        const dirs =
          p.type === 'r'
            ? [[1, 0], [-1, 0], [0, 1], [0, -1]]
            : p.type === 'b'
              ? [[1, 1], [1, -1], [-1, 1], [-1, -1]]
              : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const target = board[nr][nc];
            if (!target) {
              pseudo.push({ from: [r, c], to: [nr, nc] });
            } else {
              if (target.color === enemy) {
                pseudo.push({ from: [r, c], to: [nr, nc] });
              }
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
      }
    }
  }

  return pseudo.filter((m) => {
    const next = applyMove(snap, m);
    return !isInCheck(next.board, turn);
  });
}

function evaluateBoard(board: Board): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const centerBonus =
        (r >= 2 && r <= 5 && c >= 2 && c <= 5 ? 14 : 0) +
        (r >= 3 && r <= 4 && c >= 3 && c <= 4 ? 12 : 0);
      const val = PIECE_VALUES[p.type] + (p.type !== 'k' ? centerBonus : 0);
      score += p.color === 'b' ? val : -val;
    }
  }
  return score;
}

function minimax(snap: GameSnapshot, depth: number, alpha: number, beta: number, maximizing: boolean): number {
  const legal = generateLegalMoves(snap);
  if (depth === 0 || legal.length === 0) {
    if (legal.length === 0) {
      if (isInCheck(snap.board, snap.turn)) {
        return maximizing ? -99000 - depth : 99000 + depth;
      }
      return 0;
    }
    return evaluateBoard(snap.board);
  }

  if (maximizing) {
    let best = -Infinity;
    for (const m of legal) {
      const score = minimax(applyMove(snap, m), depth - 1, alpha, beta, false);
      if (score > best) best = score;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of legal) {
      const score = minimax(applyMove(snap, m), depth - 1, alpha, beta, true);
      if (score < best) best = score;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function chooseBotMove(snap: GameSnapshot, depth: number): Move | null {
  const legal = generateLegalMoves(snap);
  if (legal.length === 0) return null;
  let bestScore = -Infinity;
  let bestMoves: Move[] = [];

  for (const m of legal) {
    const score = minimax(applyMove(snap, m), depth - 1, -Infinity, Infinity, false);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (score === bestScore) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? legal[0];
}

function toAlgebraic(move: Move, piece: Piece, wasCapture: boolean): string {
  const files = 'abcdefgh';
  if (move.isCastle === 'K') return 'O-O';
  if (move.isCastle === 'Q') return 'O-O-O';
  const sym = piece.type === 'p' ? '' : piece.type.toUpperCase();
  const dest = `${files[move.to[1]]}${8 - move.to[0]}`;
  const cap = wasCapture ? 'x' : '';
  const prefix = piece.type === 'p' && wasCapture ? files[move.from[1]] : sym;
  return `${prefix}${cap}${dest}`;
}

export function ChessGame() {
  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => ({
    board: createInitialBoard(),
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassant: null,
  }));
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<'aprendiz' | 'estratega'>('estratega');
  const [flipped, setFlipped] = useState(false);
  const [botThinking, setBotThinking] = useState(false);

  const legalMoves = generateLegalMoves(snapshot);
  const inCheck = isInCheck(snapshot.board, snapshot.turn);
  const isGameOver = legalMoves.length === 0;

  let statusText = snapshot.turn === 'w' ? 'Tu turno (Blancas)' : 'Turno del Bot (Negras)';
  if (isGameOver) {
    if (inCheck) {
      statusText = snapshot.turn === 'w' ? 'Jaque mate · Ganan las Negras' : 'Jaque mate · ¡Has ganado!';
    } else {
      statusText = 'Tablas por ahogado';
    }
  } else if (inCheck) {
    statusText += ' · ¡Jaque!';
  }

  useEffect(() => {
    if (snapshot.turn === 'b' && !isGameOver) {
      setBotThinking(true);
      const timer = window.setTimeout(() => {
        const depth = difficulty === 'aprendiz' ? 1 : 2;
        const botMove = chooseBotMove(snapshot, depth);
        if (botMove) {
          const movingPiece = snapshot.board[botMove.from[0]][botMove.from[1]];
          const wasCapture = Boolean(snapshot.board[botMove.to[0]][botMove.to[1]]) || Boolean(botMove.isEnPassant);
          const next = applyMove(snapshot, botMove);
          setSnapshot(next);
          if (movingPiece) {
            setHistory((prev) => [...prev, toAlgebraic(botMove, movingPiece, wasCapture)]);
          }
          ambientAudio.playMoveClick();
        }
        setBotThinking(false);
      }, 480);
      return () => window.clearTimeout(timer);
    }
  }, [snapshot, isGameOver, difficulty]);

  function handleSquareClick(r: number, c: number) {
    if (snapshot.turn !== 'w' || isGameOver || botThinking) return;

    if (selected) {
      const chosen = legalMoves.find(
        (m) => m.from[0] === selected[0] && m.from[1] === selected[1] && m.to[0] === r && m.to[1] === c
      );
      if (chosen) {
        const movingPiece = snapshot.board[chosen.from[0]][chosen.from[1]];
        const wasCapture = Boolean(snapshot.board[chosen.to[0]][chosen.to[1]]) || Boolean(chosen.isEnPassant);
        const next = applyMove(snapshot, chosen);
        setSnapshot(next);
        setSelected(null);
        if (movingPiece) {
          setHistory((prev) => [...prev, toAlgebraic(chosen, movingPiece, wasCapture)]);
        }
        ambientAudio.playMoveClick();
        return;
      }
    }

    const piece = snapshot.board[r][c];
    if (piece && piece.color === 'w') {
      setSelected([r, c]);
    } else {
      setSelected(null);
    }
  }

  function handleReset() {
    setSnapshot({
      board: createInitialBoard(),
      turn: 'w',
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      enPassant: null,
    });
    setSelected(null);
    setHistory([]);
    setBotThinking(false);
  }

  const selectedTargets = selected
    ? legalMoves.filter((m) => m.from[0] === selected[0] && m.from[1] === selected[1])
    : [];

  const rowOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center">
        <div className="w-full max-w-[460px] mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-900 dark:text-[#EFF3FB]">{statusText}</p>
          <div className="flex items-center gap-2">
            <select
              aria-label="Dificultad de ajedrez"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as 'aprendiz' | 'estratega')}
              className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-[#0E1424] border border-slate-200 dark:border-[#2A3554] rounded-lg text-slate-900 dark:text-[#EFF3FB]"
            >
              <option value="aprendiz">Nivel Aprendiz</option>
              <option value="estratega">Nivel Estratega</option>
            </select>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="p-2 bg-white dark:bg-[#0E1424] border border-slate-200 dark:border-[#2A3554] rounded-lg hover:bg-slate-100 dark:hover:bg-[#242F4D] text-slate-900 dark:text-[#EFF3FB] cursor-pointer"
              title="Girar tablero"
              aria-label="Girar tablero"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 bg-slate-950 dark:bg-[#2541B2] text-white text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-[#3150CC] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reiniciar
            </button>
          </div>
        </div>

        <div className="w-full max-w-[460px] aspect-square border-4 border-slate-900 dark:border-[#344269] rounded-xl overflow-hidden shadow-sm grid grid-cols-8">
          {rowOrder.map((r) =>
            colOrder.map((c) => {
              const isDark = (r + c) % 2 === 1;
              const piece = snapshot.board[r][c];
              const isSel = selected?.[0] === r && selected?.[1] === c;
              const isTarget = selectedTargets.some((m) => m.to[0] === r && m.to[1] === c);

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => handleSquareClick(r, c)}
                  className={`relative aspect-square flex items-center justify-center text-2xl sm:text-3xl select-none transition-colors cursor-pointer ${
                    isSel
                      ? 'bg-[#E84E3C]'
                      : isDark
                        ? 'bg-slate-600 hover:bg-slate-500'
                        : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-300 dark:hover:bg-slate-200'
                  }`}
                  aria-label={`Casilla ${'abcdefgh'[c]}${8 - r}`}
                >
                  {isTarget && !piece && (
                    <span className="w-3 h-3 rounded-full bg-slate-950/35" />
                  )}
                  {isTarget && piece && (
                    <span className="absolute inset-1 rounded-full border-2 border-[#E84E3C]" />
                  )}
                  {piece && (
                    <span
                      className={
                        piece.color === 'w'
                          ? 'text-white drop-shadow-[0_1px_2px_rgba(15,23,42,0.9)]'
                          : 'text-slate-950'
                      }
                    >
                      {UNICODE_PIECES[piece.color][piece.type]}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="lg:col-span-5 bg-white dark:bg-[#13192B] border border-slate-200 dark:border-[#252F4B] rounded-2xl p-5 sm:p-6">
        <h4 className="font-display text-lg font-bold text-slate-950 dark:text-[#EFF3FB] mb-2">
          Registro de jugadas
        </h4>
        <p className="text-xs text-slate-600 dark:text-[#A8B3CF] mb-4">
          Juegas con piezas blancas. Pulsa una pieza para resaltar sus movimientos legales, incluyendo enroque y captura al paso.
        </p>

        {history.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-[#8E9AB9] py-4">Aún no se han realizado movimientos.</p>
        ) : (
          <div className="max-h-72 overflow-y-auto grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono-tabular text-xs sm:text-sm">
            {Array.from({ length: Math.ceil(history.length / 2) }).map((_, turnIdx) => (
              <div key={turnIdx} className="contents">
                <div className="py-1 border-b border-slate-200 dark:border-[#242E4A] text-slate-900 dark:text-[#EFF3FB]">
                  <span className="text-slate-400 dark:text-[#8E9AB9] mr-2">{turnIdx + 1}.</span>
                  {history[turnIdx * 2]}
                </div>
                <div className="py-1 border-b border-slate-200 dark:border-[#242E4A] text-slate-900 dark:text-[#EFF3FB]">
                  {history[turnIdx * 2 + 1] ?? '...'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
