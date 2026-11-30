const { NxAppWebpackPlugin } = require('@nx/webpack/app-plugin');
const { execFileSync } = require('node:child_process');
const { join } = require('node:path');

const workspaceRoot = join(__dirname, '../..');

module.exports = {
  output: {
    path: join(__dirname, '../../dist/apps/server'),
    clean: true,
    ...(process.env.NODE_ENV !== 'production' && {
      devtoolModuleFilenameTemplate: '[absolute-resource-path]',
    }),
  },
  plugins: [
    new NxAppWebpackPlugin({
      target: 'node',
      compiler: 'tsc',
      main: './src/main.ts',
      tsConfig: './tsconfig.app.json',
      assets: ['./src/assets'],
      optimization: false,
      outputHashing: 'none',
      generatePackageJson: true,
      sourceMap: true,
    }),
    ...(process.env.SERVE_CLIENT === 'true'
      ? [
          {
            apply(compiler) {
              compiler.hooks.afterEmit.tap('BuildReactClient', () => {
                execFileSync(
                  process.execPath,
                  [join(workspaceRoot, 'node_modules/vite/bin/vite.js'), 'build'],
                  {
                    cwd: join(workspaceRoot, 'apps/client'),
                    stdio: 'inherit',
                  },
                );
              });
            },
          },
        ]
      : []),
  ],
};
