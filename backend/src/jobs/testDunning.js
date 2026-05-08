/**
 * Manual trigger for the dunning cycle — run with:
 *   node src/jobs/testDunning.js
 *
 * This connects to MongoDB, runs one full dunning cycle, then exits.
 * Use this to verify the cron logic without waiting until 9 AM.
 */

import 'dotenv/config';
import { connectDB } from '../config/db.js';
import { runDunningCycle } from './dunningCron.js';

async function main() {
  await connectDB();
  console.log('\n--- Running manual dunning cycle ---\n');
  await runDunningCycle();
  console.log('\n--- Done ---');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
