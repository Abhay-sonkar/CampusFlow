// Import this before anything from src/: it points the app at the test Redis (database 15 by convention)
process.env.REDIS_URL = process.env.TEST_REDIS_URL ?? '';
