import '../helpers/useRedis';
import { Job, Worker } from 'bullmq';
import { QUEUE_NAME, createConnection, queue, queueConnection } from '../../src/config/queue';
import { redis } from '../../src/config/redis';
import { processJob } from '../../src/jobs/handlers';
import { Notification } from '../../src/models/Notification';
import { TestUser, api, auth, makeUser } from '../helpers/api';
import { startTestDb, stopTestDb } from '../helpers/db';

// Needs a real Redis: TEST_REDIS_URL=redis://localhost:6379/15 npm test (CI always sets it)
const describeWithRedis = process.env.TEST_REDIS_URL ? describe : describe.skip;

describeWithRedis('with a real Redis', () => {
  let admin: TestUser;
  let student: TestUser;
  let worker: Worker;
  let workerConnection: ReturnType<typeof createConnection>;
  const finished: Job[] = [];

  beforeAll(async () => {
    await startTestDb();
    if (redis!.status !== 'ready') await new Promise((resolve) => redis!.once('ready', resolve));
    await redis!.flushdb();

    workerConnection = createConnection();
    worker = new Worker(QUEUE_NAME, (job) => processJob(job.name, job.data), { connection: workerConnection });
    worker.on('completed', (job) => finished.push(job));
    await worker.waitUntilReady();

    admin = await makeUser('redis-admin@test.com', 'COLLEGE_ADMIN');
    student = await makeUser('redis-student@test.com');
  });

  afterAll(async () => {
    await worker.close();
    await queue!.close();
    queueConnection!.disconnect(); // BullMQ leaves connections we created ourselves open
    workerConnection.disconnect();
    await redis!.flushdb();
    redis!.disconnect();
    await stopTestDb();
  });

  const feed = () => api().get('/api/notices').set(auth(student.token));

  it('caches the feed, then publishing invalidates it and the worker notifies the student', async () => {
    expect((await feed()).headers['x-cache']).toBe('MISS');
    expect((await feed()).headers['x-cache']).toBe('HIT');

    const created = await api()
      .post('/api/notices')
      .set(auth(admin.token))
      .send({ title: 'Lab closed', content: 'The lab is closed on Friday.' });
    const id = created.body.notice._id;
    await api().post(`/api/notices/${id}/publish`).set(auth(admin.token));

    const after = await feed();
    expect(after.headers['x-cache']).toBe('MISS');
    expect(after.body.items).toHaveLength(1);

    const deadline = Date.now() + 10_000;
    while (!finished.some((job) => job.name === 'notice.published') && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(await Notification.countDocuments({ user: student.id, dedupeKey: `notice:${id}` })).toBe(1);
  });

  it('locks one account after 10 wrong passwords without locking another on the same IP', async () => {
    const login = (email: string) => api().post('/api/auth/login').send({ email, password: 'wrong-password' });
    for (let i = 0; i < 10; i++) expect((await login('victim@test.com')).status).toBe(401);
    expect((await login('victim@test.com')).status).toBe(429);
    expect((await login('classmate@test.com')).status).toBe(401);
  });
});
