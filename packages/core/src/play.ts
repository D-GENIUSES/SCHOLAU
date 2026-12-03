export type PuzzleGame = "arrows" | "pairs";
export interface PuzzleLevel { id: string; game: PuzzleGame; ordinal: number; version: number; width: number; cells: number[]; height?: number; paths?: number[][] }
export interface PuzzleRun { id: string; level_id: string; moves: number[]; completed: boolean; updated_at?: string }
export interface PuzzleLibrary { levels: PuzzleLevel[]; runs: PuzzleRun[]; progress: { level_id: string; best_moves: number }[] }
export interface PuzzleState { removed: number[]; matched: number[]; open: number | null; complete: boolean }

/** Replay is the source of truth, including when restoring untrusted local storage. */
export function replayPuzzle(level: PuzzleLevel, moves: number[]): PuzzleState {
  if (moves.length > 4096) throw new Error("Move limit reached. Start again.");
  const removed = new Set<number>();
  const matched = new Set<number>();
  let open: number | null = null;
  for (const index of moves) {
    if (!Number.isInteger(index) || index < 0 || index >= level.cells.length) throw new Error("Invalid move");
    if (level.game === "arrows") {
      if (removed.has(index)) throw new Error("Arrow already removed");
      if (level.version >= 3 && level.paths && level.height) {
        const path = level.paths[index];
        if (!path?.length) throw new Error("Invalid arrow path");
        const occupied = new Set(level.paths.flatMap((points, arrow) => removed.has(arrow) ? [] : points));
        const head = path[path.length - 1]!;
        const direction = level.cells[index]!;
        const dx = [0, 1, 0, -1][direction]!;
        const dy = [-1, 0, 1, 0][direction]!;
        let x = head % level.width + dx;
        let y = Math.floor(head / level.width) + dy;
        while (x >= 0 && x < level.width && y >= 0 && y < level.height) {
          if (occupied.has(y * level.width + x)) throw new Error("Another arrow is blocking this path.");
          x += dx; y += dy;
        }
      } else if (level.version >= 2) {
        const visited = new Set([index]);
        let current = index;
        while (true) {
          const direction = level.cells[current]!;
          if (!Number.isInteger(direction) || direction < 0 || direction > 3) throw new Error("Invalid arrow direction");
          const x = current % level.width + [0, 1, 0, -1][direction]!;
          const y = Math.floor(current / level.width) + [-1, 0, 1, 0][direction]!;
          if (x < 0 || x >= level.width || y < 0 || y >= level.cells.length / level.width) break;
          current = y * level.width + x;
          if (visited.has(current)) throw new Error("Arrow path loops.");
          if (!removed.has(current)) throw new Error("Clear the arrows in front first.");
          visited.add(current);
        }
      } else {
        const direction = level.cells[index]!;
        if (!Number.isInteger(direction) || direction < 0 || direction > 3) throw new Error("Invalid arrow direction");
        const dx = [0, 1, 0, -1][direction]!;
        const dy = [-1, 0, 1, 0][direction]!;
        let x = index % level.width + dx;
        let y = Math.floor(index / level.width) + dy;
        while (x >= 0 && x < level.width && y >= 0 && y < level.cells.length / level.width) {
          if (!removed.has(y * level.width + x)) throw new Error("Clear the arrows in front first.");
          x += dx; y += dy;
        }
      }
      removed.add(index);
    } else {
      if (matched.has(index) || open === index) throw new Error("Choose another card");
      if (open === null) open = index;
      else {
        if (level.cells[open] === level.cells[index]) { matched.add(open); matched.add(index); }
        open = null;
      }
    }
  }
  return { removed: [...removed], matched: [...matched], open, complete: (level.game === "arrows" ? removed.size : matched.size) === level.cells.length };
}

/** Matches the server award; paid once per game and level ordinal. */
export function puzzleReward(level: PuzzleLevel): number {
  const units = level.game === "pairs" ? level.cells.length / 2 : level.cells.length;
  return 5 + Math.floor(units / 10) * 5;
}
