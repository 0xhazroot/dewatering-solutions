import { mkdtempSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const initialDirectory = process.cwd();
const directory = mkdtempSync(join(tmpdir(), 'dewatering-tests-'));

process.chdir(directory);
Object.assign(process.env, {
  NODE_ENV: 'test',
  JWT_SECRET: 'dewatering-test-key-for-local-fixtures-only',
  DB_HOST: '127.0.0.1',
  DB_PORT: '1',
  DB_SSL: 'false',
  AWS_S3_BUCKET: '',
  GEMINI_API_KEY: '',
  GROQ_API_KEY: '',
  OPENROUTER_API_KEY: '',
  DOTENV_CONFIG_QUIET: 'true'
});

process.on('exit', () => {
  process.chdir(initialDirectory);
  rmdirSync(directory);
});
