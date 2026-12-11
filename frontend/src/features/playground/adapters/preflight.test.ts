import test from 'node:test';
import assert from 'node:assert/strict';
import { preflightPlaygroundCode } from './preflight.ts';
import { formatExecutionErrorDetailed } from './traceAdapter.ts';

test('Java Solution class without main + sample input generates runnable Main wrapper', () => {
  const solutionCode = [
    'public class Solution {',
    '  public int[] twoSum(int[] nums, int target) {',
    '    return new int[]{0, 1};',
    '  }',
    '}',
  ].join('\n');

  const res = preflightPlaygroundCode('java', solutionCode, 'nums = [2,7,11,15], target = 9');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.wrapped, true);
    assert.equal(res.targetMethod, 'twoSum');
    assert.ok(res.code.includes('public class Main'));
    assert.ok(res.code.includes('new Solution().twoSum(new int[]{2, 7, 11, 15}, 9)'));
    assert.ok(res.code.includes('java.util.Arrays.toString('));
    // User line numbers 1..5 preserved at the top
    assert.equal(res.code.split('\n')[1].trim(), 'public int[] twoSum(int[] nums, int target) {');
  }
});

test('Java Solution with TreeNode LeetCode notation [1,2,3,null,4] generates _pebbleBuildTree helper', () => {
  const treeCode = [
    'class Solution {',
    '  public int maxDepth(TreeNode root) { return 0; }',
    '}',
  ].join('\n');

  const res = preflightPlaygroundCode('java', treeCode, 'root = [1,2,3,null,4]');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.ok(res.code.includes('_pebbleBuildTree(new Integer[]{1, 2, 3, null, 4})'));
    assert.ok(res.code.includes('class TreeNode'));
  }
});

test('Java Solution without main and empty sample input asks user for sample input', () => {
  const solutionCode = 'class Solution { public int[] twoSum(int[] nums, int target) { return new int[]{}; } }';
  const res = preflightPlaygroundCode('java', solutionCode, '');
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.needsSampleInput, true);
    assert.ok(res.errorMessage.includes('nums = [2,7,11,15], target = 9'));
  }
});

test('Java with main and custom public class name wraps cleanly to Main', () => {
  const codeWithCustomClass = [
    'public class TwoSum {',
    '  public static void main(String[] args) {',
    '    System.out.println("ok");',
    '  }',
    '}',
  ].join('\n');

  const res = preflightPlaygroundCode('java', codeWithCustomClass, '');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.wrapped, true);
    assert.ok(res.code.includes('public class Main'));
    assert.ok(res.code.includes('TwoSum.main(args)'));
  }
});

test('Python function without top-level call + sample input appends print invocation', () => {
  const pyCode = 'def twoSum(nums, target):\n    return [0, 1]';
  const res = preflightPlaygroundCode('python', pyCode, 'nums = [2,7,11,15], target = 9');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.wrapped, true);
    assert.ok(res.code.includes('print(twoSum([2,7,11,15], 9))'));
  }
});

test('formatExecutionErrorDetailed maps Main method not found, compile error with line, and timeout', () => {
  const noMain = formatExecutionErrorDetailed({
    status: 'error',
    stderr: 'Error: Main method not found in class Main, please define the main method as:\n   public static void main(String[] args)',
  });
  assert.equal(noMain.title, 'Missing main method');
  assert.ok(noMain.message.includes('Sample input'));
  assert.ok(noMain.details.includes('Main method not found'));

  const compileErr = formatExecutionErrorDetailed({
    status: 'error',
    stderr: "Main.java:4: error: ';' expected\n  int x = 5\n           ^\n1 error",
  });
  assert.equal(compileErr.title, 'Compile error on line 4');
  assert.equal(compileErr.line, 4);
  assert.equal(compileErr.message, "Error on line 4: ';' expected");
  assert.ok(compileErr.details.includes('1 error'));

  const timeoutErr = formatExecutionErrorDetailed({
    status: 'timeout',
    timed_out: true,
    stderr: '',
  });
  assert.equal(timeoutErr.title, 'Execution timed out');
  assert.ok(timeoutErr.message.includes('infinite loop'));
});
