import test from 'node:test';
import assert from 'node:assert/strict';
import { similarOpposite } from '../src/transfer-create.js';

test('similar unpaired opposite amounts within seven days prevent creating a duplicate', () => {
  const source = { id: 'a', amount: -30000, date: '2026-11-24' };
  const candidates = [
    { id: 'match', account: 'b', amount: 30000, date: '2026-11-27' },
    { id: 'old', account: 'b', amount: 30000, date: '2026-11-01' },
    { id: 'linked', account: 'b', amount: 30000, date: '2026-11-25', transfer_id: 'x' },
    { id: 'other', account: 'c', amount: 30000, date: '2026-11-25' },
  ];
  assert.deepEqual(similarOpposite(source, candidates, 'b', {}).map(item => item.id), ['match']);
});
