const WIDTH = 10;
const HEIGHT = 20;
const SHAPES = {
  I: [[0,0],[1,0],[2,0],[3,0]],
  O: [[0,0],[1,0],[0,1],[1,1]],
  T: [[1,0],[0,1],[1,1],[2,1]],
  S: [[1,0],[2,0],[0,1],[1,1]],
  Z: [[0,0],[1,0],[1,1],[2,1]],
  J: [[0,0],[0,1],[1,1],[2,1]],
  L: [[2,0],[0,1],[1,1],[2,1]]
};
const TYPES = Object.keys(SHAPES);
const clone = (value) => JSON.parse(JSON.stringify(value));

function shuffledBag() {
  const bag = [...TYPES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}
function rotate(cells) {
  const maxY = Math.max(...cells.map((p) => p[1]));
  return cells.map(([x, y]) => [maxY - y, x]);
}
function makePiece(type) { return { type, cells: clone(SHAPES[type]), x: 3, y: 0 }; }
function createPlayer(id, nickname, isBot = false) {
  const bag = shuffledBag();
  const player = {
    id, nickname, isBot, board: Array.from({ length: HEIGHT }, () => Array(WIDTH).fill(null)),
    bag, current: makePiece(bag.pop()), next: [], score: 0, lines: 0, level: 1,
    combo: -1, dropCounter: 0, alive: true, garbagePending: 0, lastClear: 0
  };
  while (player.next.length < 5) player.next.push(drawType(player));
  return player;
}
function drawType(player) {
  if (!player.bag.length) player.bag = shuffledBag();
  return player.bag.pop();
}
function collides(player, piece = player.current) {
  return piece.cells.some(([cx, cy]) => {
    const x = piece.x + cx; const y = piece.y + cy;
    return x < 0 || x >= WIDTH || y >= HEIGHT || (y >= 0 && player.board[y][x]);
  });
}
function spawn(player) {
  const type = player.next.shift();
  player.next.push(drawType(player));
  player.current = makePiece(type);
  if (collides(player)) player.alive = false;
}
function addGarbage(player, count) {
  for (let i = 0; i < count; i++) {
    if (player.board[0].some(Boolean)) { player.alive = false; return; }
    const hole = Math.floor(Math.random() * WIDTH);
    player.board.shift();
    player.board.push(Array.from({ length: WIDTH }, (_, x) => x === hole ? null : 'garbage'));
  }
}
function lock(player) {
  for (const [cx, cy] of player.current.cells) {
    const x = player.current.x + cx; const y = player.current.y + cy;
    if (y < 0) { player.alive = false; continue; }
    if (y < HEIGHT && x >= 0 && x < WIDTH) player.board[y][x] = player.current.type;
  }
  let cleared = 0;
  player.board = player.board.filter((row) => {
    if (row.every(Boolean)) { cleared++; return false; }
    return true;
  });
  while (player.board.length < HEIGHT) player.board.unshift(Array(WIDTH).fill(null));
  player.lastClear = cleared;
  if (cleared) {
    player.lines += cleared;
    player.combo += 1;
    const points = [0, 100, 300, 500, 800][cleared] || 0;
    player.score += points * player.level + Math.max(0, player.combo) * 50;
    player.level = Math.floor(player.lines / 10) + 1;
  } else player.combo = -1;
  if (player.alive) spawn(player);
  return cleared;
}
function applyInput(player, action) {
  if (!player || !player.alive || !player.current) return 0;
  const p = player.current;
  if (action === 'left' || action === 'right') {
    p.x += action === 'left' ? -1 : 1;
    if (collides(player)) p.x += action === 'left' ? 1 : -1;
  } else if (action === 'rotate') {
    const old = p.cells; p.cells = rotate(p.cells);
    let kicked = false;
    for (const dx of [0, -1, 1, -2, 2]) {
      p.x += dx;
      if (!collides(player)) { kicked = true; break; }
      p.x -= dx;
    }
    if (!kicked) p.cells = old;
  } else if (action === 'softDrop') {
    p.y++;
    if (collides(player)) { p.y--; return lock(player); }
    player.score += 1;
  } else if (action === 'hardDrop') {
    while (!collides(player)) p.y++;
    p.y--;
    player.score += Math.max(0, p.y) * 2;
    return lock(player);
  }
  return 0;
}
function tickPlayer(player, deltaMs) {
  if (!player.alive) return 0;
  player.dropCounter += deltaMs;
  const interval = Math.max(90, 850 - (player.level - 1) * 65);
  if (player.dropCounter < interval) return 0;
  player.dropCounter = 0;
  player.current.y++;
  if (collides(player)) { player.current.y--; return lock(player); }
  return 0;
}
function attackFor(lines) { return [0, 0, 1, 2, 4][lines] || 0; }
function publicPlayer(player) {
  return {
    id: player.id, nickname: player.nickname, isBot: player.isBot,
    board: player.board, current: player.current, next: player.next.slice(0, 3),
    score: player.score, lines: player.lines, level: player.level,
    alive: player.alive, garbagePending: player.garbagePending
  };
}
module.exports = { WIDTH, HEIGHT, createPlayer, applyInput, tickPlayer, attackFor, addGarbage, publicPlayer };
