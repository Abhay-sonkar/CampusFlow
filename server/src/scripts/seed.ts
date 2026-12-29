// Creates test users, departments and resources. Safe to run again.
//   local:  npm run seed
//   Docker: docker compose exec api node dist/scripts/seed.js
import '../config/dns';
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import { env } from '../config/env';
import { initIndexes } from '../config/indexes';
import { logger } from '../config/logger';
import { Department } from '../models/Department';
import { Resource } from '../models/Resource';
import { User } from '../models/User';

const PASSWORD = 'Test@1234';

const USERS = [
  { name: 'College Admin', email: 'abhay@test.com', role: 'COLLEGE_ADMIN', branch: 'CSE', year: 3 },
  { name: 'Cse Student', email: 'cse@test.com', role: 'STUDENT', branch: 'CSE', year: 3 },
  { name: 'Ece Student', email: 'ece@test.com', role: 'STUDENT', branch: 'ECE', year: 2 },
  { name: 'Staff Member', email: 'staff@test.com', role: 'FACULTY' },
] as const;

async function main() {
  // These accounts share a public password, so they must never exist on a real deployment
  if (env.NODE_ENV === 'production') throw new Error('Refusing to seed test accounts in production');

  await connectDB();
  await initIndexes();

  for (const user of USERS) {
    // create() (not upsert) so the password hashing hook runs
    if (await User.exists({ email: user.email })) continue;
    await User.create({ ...user, password: PASSWORD });
  }
  for (const name of ['IT Services', 'Hostel', 'Maintenance']) {
    await Department.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true });
  }
  for (const resource of [
    { name: 'Seminar Hall', type: 'SEMINAR_HALL', capacity: 120 },
    { name: 'Computer Lab 1', type: 'LAB', capacity: 60 },
  ]) {
    await Resource.updateOne({ name: resource.name }, { $setOnInsert: resource }, { upsert: true });
  }

  logger.info({ users: USERS.map((u) => u.email), password: PASSWORD }, 'Seed complete');
  await mongoose.disconnect();
}

main().catch((err) => {
  logger.fatal({ err }, 'Seed failed');
  process.exit(1);
});
