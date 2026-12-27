import test from 'node:test';
import assert from 'node:assert/strict';
import { decideVerdict } from './verdict.ts';

const none = { packaging: null, pill: null, batchCode: null };

test('no model ran: says it cannot tell, with no confidence number', () => {
  const d = decideVerdict(none, null);
  assert.equal(d.verdict, 'unknown');
  assert.equal(d.confidence, null);
});

test('a score of zero is a real answer, not a missing one', () => {
  assert.equal(decideVerdict({ ...none, pill: 0 }, null).verdict, 'counterfeit');
});

test('clear scores give clear verdicts', () => {
  assert.equal(decideVerdict(none, 0.95).verdict, 'authentic');
  const fake = decideVerdict(none, 0.05);
  assert.equal(fake.verdict, 'counterfeit');
  assert.ok(Math.abs(fake.confidence - 0.95) < 1e-9);
});

test('a middling score is too close to call', () => {
  for (const s of [0.35, 0.5, 0.69]) assert.equal(decideVerdict(none, s).verdict, 'unknown');
});

test('broken scores are ignored', () => {
  for (const s of [NaN, Infinity, -1, 2]) assert.equal(decideVerdict(none, s).verdict, 'unknown');
});

test('without a combined score, averages only the checks that ran', () => {
  const d = decideVerdict({ packaging: 0.9, pill: null, batchCode: 0.8 }, null);
  assert.equal(d.verdict, 'authentic');
  assert.ok(Math.abs(d.confidence - (0.9 * 0.4 + 0.8 * 0.3) / 0.7) < 1e-9);
});
