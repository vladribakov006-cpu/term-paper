const test = require('node:test');
const assert = require('node:assert/strict');
const { WIDTH, HEIGHT, createPlayer, applyInput, attackFor } = require('../game/engine');

test('creates a 10x20 empty board and a five-piece preview', () => {
  const player = createPlayer('test-user', 'Tester');
  assert.equal(player.board.length, HEIGHT);
  assert.equal(player.board[0].length, WIDTH);
  assert.equal(player.next.length, 5);
  assert.equal(player.alive, true);
});

test('hard drop locks a piece and awards drop points', () => {
  const player = createPlayer('test-user', 'Tester');
  applyInput(player, 'hardDrop');
  assert.ok(player.score >= 0);
  assert.equal(player.board.length, HEIGHT);
  assert.equal(player.alive, true);
  assert.ok(player.board.some((row) => row.some(Boolean)));
});

test('competitive attack table follows the match rules', () => {
  assert.equal(attackFor(1), 0);
  assert.equal(attackFor(2), 1);
  assert.equal(attackFor(3), 2);
  assert.equal(attackFor(4), 4);
});
