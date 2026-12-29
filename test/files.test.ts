import { fileStorage } from '../src/server/index.ts';
import { folder } from './helpers.ts';
import { testStorage } from './storage.ts';

testStorage(async () => fileStorage(await folder()));
