module.exports = {
  displayName: 'server-e2e',
  rootDir: '.',
  testMatch: ['<rootDir>/src/**/*.spec.ts'],
  testEnvironment: 'node',
  testTimeout: 120000,
  transform: {
    '^.+\\.[tj]s$': ['@swc/jest', {
      jsc: {
        parser: { syntax: 'typescript', decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
        target: 'es2022',
      },
      module: { type: 'commonjs' },
    }],
  },
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '^@community-management/shared-types$': '<rootDir>/../../libs/shared-types/src/index.ts',
  },
};
