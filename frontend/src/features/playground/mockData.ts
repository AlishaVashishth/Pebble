import { MockTracePreview, PlaygroundLanguage } from './types';

export const MOCK_PROBLEM_SAMPLE = {
  statement:
    'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.',
  sampleInput: 'nums = [2, 7, 11, 15], target = 9',
};

export const MOCK_CODE_SAMPLES: Record<PlaygroundLanguage, { code: string; sampleInput: string }> = {
  python: {
    code: `def two_sum(nums, target):
    left, right = 0, len(nums) - 1
    while left < right:
        curr = nums[left] + nums[right]
        if curr == target:
            return [left, right]
        elif curr < target:
            left += 1
        else:
            right -= 1
    return []`,
    sampleInput: 'nums = [2, 7, 11, 15], target = 9',
  },
  java: {
    code: `class Solution {
    public int[] twoSum(int[] nums, int target) {
        int left = 0, right = nums.length - 1;
        while (left < right) {
            int curr = nums[left] + nums[right];
            if (curr == target) return new int[]{left, right};
            if (curr < target) left++;
            else right--;
        }
        return new int[]{};
    }
}`,
    sampleInput: 'nums = [2, 7, 11, 15], target = 9',
  },
  cpp: {
    code: `vector<int> twoSum(vector<int>& nums, int target) {
    int left = 0, right = (int)nums.size() - 1;
    while (left < right) {
        int curr = nums[left] + nums[right];
        if (curr == target) return {left, right};
        if (curr < target) left++;
        else right--;
    }
    return {};
}`,
    sampleInput: 'nums = [2, 7, 11, 15], target = 9',
  },
};

export const MOCK_TRACE_PREVIEW: MockTracePreview = {
  title: 'Two Pointers — Step Preview',
  stepNumber: 2,
  totalSteps: 5,
  array: [2, 7, 11, 15],
  pointers: { left: 0, right: 2 },
  note: 'Comparing nums[left] (2) + nums[right] (11) = 13 > target (9). Move right pointer inward.',
};
