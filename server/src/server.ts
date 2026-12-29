import './config/dns';
import { app } from './app';
import { connectDB } from './config/db';
import { env } from './config/env';
import { initIndexes } from './config/indexes';
import dns from 'dns';
import { logger } from './config/logger';
dns.setServers(['8.8.8.8', '1.1.1.1']);

async function start() {
  await connectDB();
  await initIndexes();
  app.listen(env.PORT, () => logger.info({ port: env.PORT }, 'Server running'));
}

start().catch((err) => {
  logger.fatal({ err }, 'Failed to start server');
  process.exit(1);
});
