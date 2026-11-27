// npm run storage:cors [-- extra-origin ...]
// Allows the React app's origin (CLIENT_URL, plus any origins passed as
// arguments) to upload straight to the cover letter bucket. Run it once per
// Neon branch, and again when the frontend URL changes.
import { env } from '../config/env.js';
import { setBucketCors } from '../config/storage.js';

const origins = [...new Set([env.CLIENT_URL.replace(/\/$/, ''), ...process.argv.slice(2).map((o) => o.replace(/\/$/, ''))])];
await setBucketCors(origins);
console.log(`Bucket "${env.STORAGE_BUCKET}" accepts uploads from: ${origins.join(', ')}`);
