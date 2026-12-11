// 実行: node test/cards.test.js
const assert = require('assert');
const { deck } = require('../js/cards.js');

assert.deepStrictEqual([...deck()].sort((a, b) => a - b), Array.from({ length: 52 }, (_, i) => i));
assert.strictEqual(deck(5).length, 51); assert(!deck(5).includes(5));
console.log('ok');
