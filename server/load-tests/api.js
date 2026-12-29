// k6 load test. See load-tests/README.md for how to run it.
import { check } from 'k6';
import exec from 'k6/execution';
import http from 'k6/http';
import { Counter } from 'k6/metrics';

const BASE = __ENV.BASE_URL || 'http://localhost:5000';
const VUS = Number(__ENV.VUS || 50);
const DURATION = __ENV.DURATION || '30s';
const SEED_SIZE = 200;

const bookingsCreated = new Counter('bookings_created');
const bookingConflicts = new Counter('booking_conflicts');

export const options = {
  setupTimeout: '120s',
  summaryTrendStats: ['avg', 'med', 'p(95)', 'p(99)', 'max'],
  scenarios: {
    reads: { executor: 'constant-vus', vus: VUS, duration: DURATION, exec: 'reads' },
    // After the read test: VUS users all ask for the same room and time at once
    bookingRace: { executor: 'per-vu-iterations', vus: VUS, iterations: 1, exec: 'bookingRace', startTime: DURATION },
  },
  thresholds: {
    checks: ['rate>0.99'],
    'http_req_failed{scenario:reads}': ['rate<0.01'],
    'http_req_duration{scenario:reads}': ['p(95)<500'],
    'http_req_duration{name:feed}': ['max>=0'], // these four only make k6 print each endpoint separately
    'http_req_duration{name:opportunities}': ['max>=0'],
    'http_req_duration{name:recommended}': ['max>=0'],
    'http_req_duration{name:unread}': ['max>=0'],
    bookings_created: ['count==1'], // the double-booking guarantee
    booking_conflicts: [`count==${VUS - 1}`],
  },
};

const json = (token) => ({ headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } });
const inDays = (days) => new Date(Date.now() + days * 86400000);

function login(email) {
  const res = http.post(`${BASE}/api/auth/login`, JSON.stringify({ email, password: 'Test@1234' }), {
    headers: { 'Content-Type': 'application/json' },
  });
  if (res.status !== 200) exec.test.abort(`Login failed for ${email} (${res.status}). Run "npm run seed" first.`);
  return res.json('accessToken');
}

export function setup() {
  const admin = login('abhay@test.com');
  const student = login('cse@test.com');

  const existing = http.get(`${BASE}/api/opportunities?limit=1`, json(admin)).json('pagination.total');
  for (let i = existing; i < SEED_SIZE; i++) {
    const notice = http.post(
      `${BASE}/api/notices`,
      JSON.stringify({ title: `Load test notice ${i}`, content: 'Sample content for load testing.' }),
      json(admin),
    );
    http.post(`${BASE}/api/notices/${notice.json('notice._id')}/publish`, null, json(admin));
    http.post(
      `${BASE}/api/opportunities`,
      JSON.stringify({
        title: `Load test internship ${i}`,
        description: 'Sample opportunity for load testing.',
        category: 'INTERNSHIP',
        organization: 'Acme',
        deadline: inDays(5 + (i % 60)).toISOString(),
        skills: ['react', 'node'],
      }),
      json(admin),
    );
  }

  const resource = http.get(`${BASE}/api/resources`, json(student)).json('items.0._id');
  // A random day within the booking window, so a second run does not find the slot already taken
  const start = inDays(2 + Math.floor(Math.random() * 25));
  start.setUTCHours(Math.floor(Math.random() * 20), 0, 0, 0);
  const slot = { resource, start: start.toISOString(), end: new Date(start.getTime() + 3600000).toISOString() };
  return { student, slot };
}

const ENDPOINTS = [
  ['feed', '/api/notices'],
  ['opportunities', '/api/opportunities'],
  ['recommended', '/api/opportunities/recommended'],
  ['unread', '/api/notifications/unread-count'],
];

export function reads({ student }) {
  const [name, path] = ENDPOINTS[__ITER % ENDPOINTS.length];
  const res = http.get(`${BASE}${path}`, { ...json(student), tags: { name } });
  check(res, { 'status is 200': (r) => r.status === 200 });
}

export function bookingRace({ student, slot }) {
  const res = http.post(`${BASE}/api/bookings`, JSON.stringify({ ...slot, purpose: 'Load test' }), {
    ...json(student),
    responseCallback: http.expectedStatuses(201, 409),
  });
  if (res.status === 201) bookingsCreated.add(1);
  if (res.status === 409) bookingConflicts.add(1);
  check(res, { 'booked or cleanly refused': (r) => r.status === 201 || r.status === 409 });
}
