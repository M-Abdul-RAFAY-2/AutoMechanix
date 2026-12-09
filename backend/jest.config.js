module.exports = {
  testEnvironment: 'node',
  testTimeout: 20000,
  clearMocks: true,
  testMatch: ['**/tests/**/*.test.js'],
  collectCoverageFrom: [
    'app.js',
    'config/**/*.js',
    'controllers/**/*.js',
    'middleware/**/*.js',
    'routes/**/*.js',
  ],
};
