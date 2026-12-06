import test from 'node:test';
import assert from 'node:assert/strict';
import { demoProblems } from '../demo-problems.js';
test('original demonstration suite includes public, hidden and maximum-length cases', () => {
  for (const problem of demoProblems) {
    assert.equal(problem.testcases.length, 7);
    assert.equal(problem.testcases.filter(t => t.isSample).length, 2);
    assert.equal(problem.testcases[6].input.split(' ').length, 1000);
  }
});
test('reference outputs agree with independently calculated edge values', () => {
  assert.deepEqual(demoProblems.map(p => p.testcases[0].expectedOutput), ['0','0','0']);
  assert.deepEqual(demoProblems.map(p => p.testcases[6].expectedOutput), ['-500','499','999']);
  assert.deepEqual(demoProblems.map(p => p.testcases[5].expectedOutput), ['7','2','2000000000']);
});
