/*
 * Reads what people sent with the feedback form (see docs/feedback-design.md).
 *
 *   npm run feedback                       lists what is open
 *   npm run feedback -- F-7K2Q9M4T         shows one message in full
 *   npm run feedback -- done F-7K2Q9M4T    closes it, and erases its contact details
 *   npm run feedback -- erase F-7K2Q9M4T   deletes it, for when its sender asks
 *
 * It reads the hosted database if .env.local has FEEDBACK_DATABASE_URL and FEEDBACK_AUTH_TOKEN.
 * Without them, or with --local, it reads the dev server's.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';
import { readReference } from '../server/feedbackReference.ts';
import { createFeedbackStore, type FeedbackStore } from '../server/feedbackStore.ts';
import { full, listLine } from './feedback/show.ts';

const USAGE = 'Usage: npm run feedback -- [--local] [[done | erase] <reference>]';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const words = args.filter((arg) => arg !== '--local');

const store = await openStore(args.includes('--local'));
if (store) {
  await store.deleteOld(new Date().toISOString().slice(0, 10));
  await run(store, words);
}

async function openStore(local: boolean): Promise<FeedbackStore | null> {
  const settings = path.join(root, '.env.local');
  if (!local && existsSync(settings)) {
    process.loadEnvFile(settings);
  }
  const { FEEDBACK_DATABASE_URL: url, FEEDBACK_AUTH_TOKEN: authToken } = process.env;
  if (!local && url && authToken) {
    console.log('Hosted feedback\n');
    return createFeedbackStore(createClient({ url, authToken }));
  }
  if (!local && (url || authToken)) {
    fail('Set both FEEDBACK_DATABASE_URL and FEEDBACK_AUTH_TOKEN, or use --local.');
    return null;
  }
  const file = path.join(root, '.data/feedback.db');
  if (!existsSync(file)) {
    console.log('No feedback yet on this computer.');
    return null;
  }
  console.log('Feedback on this computer\n');
  return createFeedbackStore(createClient({ url: pathToFileURL(file).href }));
}

async function run(store: FeedbackStore, words: string[]): Promise<void> {
  if (words.length === 0) {
    const open = await store.open();
    console.log(open.length > 0 ? open.map(listLine).join('\n') : 'Nothing open.');
    return;
  }
  const command = words.length === 2 ? words[0] : 'show';
  const reference = words.length <= 2 ? readReference(words.at(-1)!) : null;
  if (!reference || !['show', 'done', 'erase'].includes(command!)) {
    fail(USAGE);
    return;
  }
  const message = await store.find(reference);
  if (!message) {
    fail(`There is no message ${reference}.`);
  } else if (command === 'show') {
    console.log(full(message));
  } else if (command === 'done') {
    await store.close(reference);
    console.log(`Closed ${reference}, and erased its contact details.`);
  } else {
    await store.erase(reference);
    console.log(`Deleted ${reference}.`);
  }
}

function fail(reason: string): void {
  console.error(reason);
  process.exitCode = 1;
}
