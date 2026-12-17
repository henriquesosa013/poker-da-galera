'use strict';

/** Roda mongoStore.test.js usando a MONGODB_URI do .env. O teste cria e apaga um banco temporario proprio. */
const { spawnSync } = require('child_process');

const uri = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI;
if (!uri) {
  console.error('Preencha MONGODB_URI no arquivo .env (veja .env.example).');
  process.exit(1);
}
const jest = require.resolve('jest/bin/jest');
const result = spawnSync(process.execPath, [jest, '--runInBand', '--runTestsByPath', 'server/tests/mongoStore.test.js'], {
  stdio: 'inherit',
  env: { ...process.env, TEST_MONGODB_URI: uri },
});
process.exit(result.status === null ? 1 : result.status);
