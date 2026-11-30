const sizes = [
  [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10],
  [10, 11], [11, 12], [12, 14], [13, 15], [14, 17], [14, 18],
];
const directions = [
  { dx: 0, dy: -1, opposite: 2 },
  { dx: 1, dy: 0, opposite: 3 },
  { dx: 0, dy: 1, opposite: 0 },
  { dx: -1, dy: 0, opposite: 1 },
];

function randomFor(seedText) {
  let seed = 2166136261;
  for (const char of seedText) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return () => {
    seed += 0x6d2b79f5;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function createCells(width, height, id) {
  const random = randomFor(id);
  const size = width * height;
  const parent = new Int32Array(size).fill(-1);
  const visited = new Uint8Array(size);
  const start = Math.floor(random() * size);
  const stack = [start];
  visited[start] = 1;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const x = current % width;
    const y = Math.floor(current / width);
    const neighbors = directions.map((direction, index) => ({
      index,
      cell: (x + direction.dx < 0 || x + direction.dx >= width || y + direction.dy < 0 || y + direction.dy >= height)
        ? -1
        : (y + direction.dy) * width + x + direction.dx,
    })).filter(({ cell }) => cell >= 0 && !visited[cell]);
    if (!neighbors.length) {
      stack.pop();
      continue;
    }
    const { index, cell } = neighbors[Math.floor(random() * neighbors.length)];
    visited[cell] = 1;
    parent[cell] = current;
    stack.push(cell);
  }

  const distance = new Int32Array(size).fill(-1);
  const nextDirection = new Int8Array(size).fill(-1);
  const queue = [];
  for (let cell = 0; cell < size; cell++) {
    const x = cell % width;
    const y = Math.floor(cell / width);
    const exits = [];
    if (y === 0) exits.push(0);
    if (x === width - 1) exits.push(1);
    if (y === height - 1) exits.push(2);
    if (x === 0) exits.push(3);
    if (exits.length) {
      distance[cell] = 0;
      nextDirection[cell] = exits[Math.floor(random() * exits.length)];
      queue.push(cell);
    }
  }
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const current = queue[cursor];
    const x = current % width;
    const y = Math.floor(current / width);
    for (let direction = 0; direction < directions.length; direction++) {
      const { dx, dy, opposite } = directions[direction];
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const next = ny * width + nx;
      const connected = parent[next] === current || parent[current] === next;
      if (connected && distance[next] === -1) {
        distance[next] = distance[current] + 1;
        nextDirection[next] = opposite;
        queue.push(next);
      }
    }
  }
  if (distance.some(value => value < 0)) throw new Error(`Maze ${id} is disconnected`);
  return Array.from(nextDirection);
}

export function createArrowMazeLevels() {
  return sizes.map(([width, height], index) => {
    const ordinal = index + 1;
    const id = `arrows-maze-${String(ordinal).padStart(2, "0")}`;
    return { id, game: "arrows", ordinal, version: 2, width, cells: createCells(width, height, id) };
  });
}

if (process.argv.includes("--sql")) {
  console.log(createArrowMazeLevels().map(level =>
    `('${level.id}','arrows',${level.ordinal},${level.version},${level.width},'${JSON.stringify(level.cells)}'::jsonb)`,
  ).join(",\n") + ";");
}
