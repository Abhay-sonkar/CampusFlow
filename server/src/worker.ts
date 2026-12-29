// The worker: a separate program that takes jobs out of the queue and does them.
// Run it in its own terminal:  npm run worker
import './config/dns';
import mongoose from 'mongoose';
import { Worker } from 'bullmq';
import { connectDB } from './config/db';
import { env } from './config/env';
import { initIndexes } from './config/indexes';
import { QUEUE_NAME, createConnection, queue } from './config/queue';
import { redis } from './config/redis';
import { processJob } from './jobs/handlers';
import { logger } from './config/logger';

async function main() {
  if (!env.REDIS_URL || !queue) {
    logger.fatal('REDIS_URL is not set. The worker needs Redis (without it, the API runs jobs itself).');
    process.exit(1);
  }
  await connectDB();
  await initIndexes();

  const worker = new Worker(QUEUE_NAME, (job) => processJob(job.name, job.data), {
    connection: createConnection(),
    concurrency: 5, // up to 5 jobs at the same time
  });

  worker.on('ready', () => logger.info('Worker ready, waiting for jobs'));
  worker.on('completed', (job) => logger.info({ job: job.name, jobId: job.id }, 'Job done'));
  worker.on('failed', (job, err) =>
    logger.error({ err, job: job?.name, jobId: job?.id, attempt: job?.attemptsMade }, 'Job failed'),
  );
  worker.on('error', (err) => logger.error({ err }, 'Worker error'));

  // A repeating job: BullMQ adds a "deadlines.scan" job every hour. Calling this again changes nothing.
  await queue.upsertJobScheduler('deadline-scan', { every: 60 * 60 * 1000 }, { name: 'deadlines.scan', data: {} });

  // "I am alive" signal for the admin stats endpoint: expires by itself if the worker stops
  const beat = () => redis?.set('worker:heartbeat', String(Date.now()), 'EX', 15).catch(() => undefined);
  beat();
  const timer = setInterval(beat, 5000);

  // On Ctrl+C: stop taking new jobs, let the running ones finish, then exit
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down, finishing running jobs');
    clearInterval(timer);
    await worker.close();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.fatal({ err }, 'Worker failed to start');
  process.exit(1);
});
