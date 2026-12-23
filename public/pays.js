/* What the slot machines pay, for display. test/help.test.ts checks these against the server's own numbers. */
export const REWARDS = [[1, 10000], [10, 500], [25, 1000], [50, 1500], [100, 2000]];
export const SLOT_NAMES = ['diamond', 'crown', 'seven', 'bell', 'clover', 'bar', 'lemon', 'cherry'];
export const SLOT_PAYS = {
  3: [[300], [100], [50], [20], [10], [5], [2], [1]],
  5: [[8, 60, 1000], [3, 20, 200], [2, 6, 50], [1, 5, 30], [1, 3, 15], [1, 3, 15], [1, 2, 8], [1, 2, 8]],
};
