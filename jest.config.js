module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/server/tests/**/*.test.js', '<rootDir>/client/src/**/*.test.js'],
  transform: { '\\.[jt]sx?$': 'babel-jest' },
  testTimeout: 15000,
  setupFiles: ["<rootDir>/server/tests/quietLog.js"],
};
