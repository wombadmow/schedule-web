import type { Data } from '../src/core/model';
export const emptyDataForTest = (): Data => ({
  version: 1, categories: [], items: [], rules: [], days: {}, friends: [],
  settings: { friendId: 'me', friendName: '', shareNeeds: true, sharePlan: false, petChoice: {}, petsSeenDays: 0, graceFrom: '2026-12-01' },
});
