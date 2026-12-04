import { useEffect, useState } from 'react';
import { Lightbulb, RotateCcw } from 'lucide-react';
import type { IdeaPackage } from '../../types';
import { ambientAudio } from '../../utils/ambientMusic';

interface WordSearchGameProps {
  rouletteIdea: IdeaPackage | null;
}

const THEMED_BANKS: Record<string, string[]> = {
  'Cultura Pop y Cine': ['CAMARA', 'COMIC', 'GUION', 'VINILO', 'ESCENA', 'ESTUDIO', 'CARTEL', 'SERIAL'],
  'Política e Historia': ['SENADO', 'TRATADO', 'URNA', 'CRONICA', 'ARCHIVO', 'CIUDAD', 'DEBATE', 'NACION'],
  'Arte y Música': ['LIENZO', 'BOCETO', 'COMPAS', 'ACORDE', 'TINTA', 'ACUARELA', 'GRABADO', 'RITMO'],
  'Ciencia y Objetos': ['BRUJULA', 'LUPA', 'RELOJ', 'PRISMA', 'POLIEDRO', 'PENDULO', 'MOTOR', 'ESPEJO'],
};

const GRID_SIZE = 11;
const DIRECTIONS: Array<[number, number]> = [
  [0, 1],   // horizontal right
  [1, 0],   // vertical down
  [1, 1],   // diagonal down-right
  [1, -1],  // diagonal down-left
];

interface PlacedWord {
  word: string;
  cells: Array<[number, number]>;
  directionLabel: string;
}

interface PuzzleData {
  grid: string[][];
  placed: PlacedWord[];
}

function cleanWordsFromIdea(idea: IdeaPackage): string[] {
  const rawText = `${idea.randomName} ${idea.elements.join(' ')} ${idea.situation}`;
  const tokens = rawText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-ZÑ\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && w.length <= 9);

  const unique = Array.from(new Set(tokens)).slice(0, 7);
  if (unique.length < 4) {
    return [...unique, ...THEMED_BANKS['Arte y Música']].slice(0, 7);
  }
  return unique;
}

function buildPuzzle(words: string[]): PuzzleData {
  const grid: string[][] = Array.from({ length: GRID_SIZE }, () =>
    Array<string>(GRID_SIZE).fill('')
  );
  const placed: PlacedWord[] = [];
  const sorted = [...words].sort((a, b) => b.length - a.length);

  for (const rawWord of sorted) {
    const word = rawWord.slice(0, GRID_SIZE);
    let success = false;

    for (let attempt = 0; attempt < 120 && !success; attempt++) {
      const [dr, dc] = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];
      const r0 = Math.floor(Math.random() * GRID_SIZE);
      const c0 = Math.floor(Math.random() * GRID_SIZE);
      const endR = r0 + dr * (word.length - 1);
      const endC = c0 + dc * (word.length - 1);

      if (endR < 0 || endR >= GRID_SIZE || endC < 0 || endC >= GRID_SIZE) continue;

      let fits = true;
      const cells: Array<[number, number]> = [];
      for (let i = 0; i < word.length; i++) {
        const r = r0 + dr * i;
        const c = c0 + dc * i;
        const existing = grid[r][c];
        if (existing !== '' && existing !== word[i]) {
          fits = false;
          break;
        }
        cells.push([r, c]);
      }

      if (fits) {
        cells.forEach(([r, c], idx) => {
          grid[r][c] = word[idx];
        });
        const directionLabel =
          dr === 0 ? 'Horizontal' : dc === 0 ? 'Vertical' : 'Diagonal';
        placed.push({ word, cells, directionLabel });
        success = true;
      }
    }
  }

  const alphabet = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (grid[r][c] === '') {
        grid[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
      }
    }
  }

  return { grid, placed };
}

function getLineCells(start: [number, number], end: [number, number]): Array<[number, number]> | null {
  const dr = end[0] - start[0];
  const dc = end[1] - start[1];
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  if (steps === 0) return [start];

  const isStraight = dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc);
  if (!isStraight) return null;

  const stepR = dr === 0 ? 0 : dr / Math.abs(dr);
  const stepC = dc === 0 ? 0 : dc / Math.abs(dc);
  const cells: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    cells.push([start[0] + stepR * i, start[1] + stepC * i]);
  }
  return cells;
}

export function WordSearchGame({ rouletteIdea }: WordSearchGameProps) {
  const [theme, setTheme] = useState<string>(
    rouletteIdea ? 'Desde tu Ruleta' : 'Arte y Música'
  );
  const [puzzle, setPuzzle] = useState<PuzzleData>(() =>
    buildPuzzle(
      theme === 'Desde tu Ruleta' && rouletteIdea
        ? cleanWordsFromIdea(rouletteIdea)
        : THEMED_BANKS['Arte y Música']
    )
  );
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [anchorCell, setAnchorCell] = useState<[number, number] | null>(null);
  const [hintText, setHintText] = useState('');
  const [hintCell, setHintCell] = useState<[number, number] | null>(null);

  const regenerate = (selectedTheme: string) => {
    const words =
      selectedTheme === 'Desde tu Ruleta' && rouletteIdea
        ? cleanWordsFromIdea(rouletteIdea)
        : THEMED_BANKS[selectedTheme] ?? THEMED_BANKS['Arte y Música'];
    setPuzzle(buildPuzzle(words));
    setFoundWords([]);
    setAnchorCell(null);
    setHintText('');
    setHintCell(null);
  };

  useEffect(() => {
    if (rouletteIdea) {
      setTheme('Desde tu Ruleta');
      setPuzzle(buildPuzzle(cleanWordsFromIdea(rouletteIdea)));
      setFoundWords([]);
      setAnchorCell(null);
      setHintText('');
      setHintCell(null);
    }
  }, [rouletteIdea]);

  function handleCellClick(r: number, c: number) {
    if (!anchorCell) {
      setAnchorCell([r, c]);
      return;
    }

    if (anchorCell[0] === r && anchorCell[1] === c) {
      setAnchorCell(null);
      return;
    }

    const line = getLineCells(anchorCell, [r, c]);
    setAnchorCell(null);
    if (!line) return;

    const selectedWord = line.map(([lr, lc]) => puzzle.grid[lr][lc]).join('');
    const reversedWord = selectedWord.split('').reverse().join('');

    const match = puzzle.placed.find(
      (p) =>
        !foundWords.includes(p.word) &&
        (p.word === selectedWord || p.word === reversedWord)
    );

    if (match) {
      const updated = [...foundWords, match.word];
      setFoundWords(updated);
      setHintText('');
      setHintCell(null);
      if (updated.length === puzzle.placed.length) {
        ambientAudio.playVictoryChime();
      } else {
        ambientAudio.playMoveClick();
      }
    }
  }

  function handleGiveHint() {
    const remaining = puzzle.placed.find((p) => !foundWords.includes(p.word));
    if (!remaining) return;
    const [r, c] = remaining.cells[0];
    setHintCell([r, c]);
    setHintText(
      `Pista para "${remaining.word}": empieza en fila ${r + 1}, columna ${c + 1} (${remaining.directionLabel}).`
    );
  }

  const foundCellKeys = new Set<string>();
  puzzle.placed.forEach((p) => {
    if (foundWords.includes(p.word)) {
      p.cells.forEach(([r, c]) => foundCellKeys.add(`${r}-${c}`));
    }
  });

  const allCompleted = puzzle.placed.length > 0 && foundWords.length === puzzle.placed.length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 flex flex-col items-center">
        <div className="w-full max-w-[490px] flex flex-wrap items-center justify-between gap-3 mb-4">
          <select
            aria-label="Tema de la sopa de letras"
            value={theme}
            onChange={(e) => {
              setTheme(e.target.value);
              regenerate(e.target.value);
            }}
            className="px-3 py-2 text-sm font-medium bg-white dark:bg-[#0E1424] border border-slate-200 dark:border-[#2A3554] rounded-lg text-slate-900 dark:text-[#EFF3FB]"
          >
            {rouletteIdea && <option value="Desde tu Ruleta">Desde tu Ruleta actual</option>}
            {Object.keys(THEMED_BANKS).map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleGiveHint}
              className="px-3 py-2 bg-white dark:bg-[#0E1424] border border-slate-200 dark:border-[#2A3554] hover:bg-slate-100 dark:hover:bg-[#242F4D] text-slate-900 dark:text-[#EFF3FB] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
              Pista
            </button>
            <button
              type="button"
              onClick={() => regenerate(theme)}
              className="px-3 py-2 bg-slate-950 dark:bg-[#2541B2] hover:bg-slate-800 dark:hover:bg-[#3150CC] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Nueva sopa
            </button>
          </div>
        </div>

        {/* Accessible Large Grid */}
        <div
          className="w-full max-w-[490px] bg-white dark:bg-[#13192B] border border-slate-200 dark:border-[#252F4B] rounded-xl p-2 sm:p-3 grid gap-1"
          style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))` }}
        >
          {puzzle.grid.map((row, r) =>
            row.map((letter, c) => {
              const key = `${r}-${c}`;
              const isFound = foundCellKeys.has(key);
              const isAnchor = anchorCell?.[0] === r && anchorCell?.[1] === c;
              const isHint = hintCell?.[0] === r && hintCell?.[1] === c;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  className={`aspect-square rounded-md font-display text-sm sm:text-base font-bold flex items-center justify-center transition-colors cursor-pointer select-none ${
                    isAnchor
                      ? 'bg-[#E84E3C] text-white'
                      : isFound
                        ? 'bg-[#0F8B7D] text-white'
                        : isHint
                          ? 'bg-[#E89B26] text-[#121629]'
                          : 'bg-[#F1F3F9] dark:bg-[#1D2640] hover:bg-[#E5E9F4] dark:hover:bg-[#2A3659] text-[#121629] dark:text-[#EFF3FB]'
                  }`}
                >
                  {letter}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="lg:col-span-5 bg-white dark:bg-[#13192B] border border-slate-200 dark:border-[#252F4B] rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h4 className="font-display text-lg font-bold text-slate-950 dark:text-[#EFF3FB]">
            Palabras por descubrir ({foundWords.length}/{puzzle.placed.length})
          </h4>
          <p className="text-xs text-slate-600 dark:text-[#A8B3CF] mt-1">
            Toca la primera letra de una palabra y luego su última letra (en línea recta horizontal, vertical o diagonal).
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {puzzle.placed.map((p) => {
            const found = foundWords.includes(p.word);
            return (
              <div
                key={p.word}
                className={`px-3 py-2 rounded-lg border text-xs sm:text-sm font-semibold ${
                  found
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200 line-through'
                    : 'bg-slate-50 dark:bg-[#0E1424] border-slate-200 dark:border-[#2A3554] text-slate-900 dark:text-[#EFF3FB]'
                }`}
              >
                {p.word}
              </div>
            );
          })}
        </div>

        {hintText && (
          <p className="text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-700/50 p-3 rounded-lg">
            {hintText}
          </p>
        )}

        {allCompleted && (
          <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
            ¡Completaste toda la sopa de letras temática!
          </div>
        )}
      </div>
    </div>
  );
}
