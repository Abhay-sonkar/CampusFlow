// OpenAPI description, served at /api-docs. Request bodies are generated from the Zod schemas the
// routes validate with, so they cannot drift. tests/unit/openapi.test.ts fails if a route is missing.
import { z } from 'zod';
import { applySchema, updateApplicationSchema } from '../validators/application.schema';
import { loginSchema, registerSchema } from '../validators/auth.schema';
import { createBookingSchema, rejectSchema } from '../validators/booking.schema';
import * as complaint from '../validators/complaint.schema';
import { createDepartmentSchema, updateDepartmentSchema } from '../validators/department.schema';
import { createNoticeSchema, updateNoticeSchema } from '../validators/notice.schema';
import { createOpportunitySchema, updateOpportunitySchema } from '../validators/opportunity.schema';
import { createResourceSchema, updateResourceSchema } from '../validators/resource.schema';
import { updateProfileSchema } from '../validators/user.schema';

type Route = [method: 'get' | 'post' | 'patch' | 'delete', path: string, summary: string, body?: z.ZodType | 'file'];

export const ROUTES: Route[] = [
  ['post', '/auth/register', 'Create a STUDENT account', registerSchema],
  ['post', '/auth/login', 'Sign in', loginSchema],
  ['post', '/auth/refresh', 'New access token (cookie + X-Requested-With: CampusFlow)'],
  ['post', '/auth/logout', 'End this session (cookie + X-Requested-With: CampusFlow)'],
  ['get', '/auth/me', 'My account'],
  ['patch', '/users/me', 'Update my profile', updateProfileSchema],
  ['get', '/notices', 'My feed'],
  ['get', '/notices/manage', 'Notices I manage (staff)'],
  ['get', '/notices/{id}', 'One notice'],
  ['post', '/notices', 'Create a draft (staff)', createNoticeSchema],
  ['patch', '/notices/{id}', 'Edit (author or admin)', updateNoticeSchema],
  ['delete', '/notices/{id}', 'Delete (author or admin)'],
  ['post', '/notices/{id}/publish', 'Publish'],
  ['post', '/notices/{id}/unpublish', 'Unpublish'],
  ['post', '/notices/{id}/attachment', 'Attach a PDF', 'file'],
  ['get', '/departments', 'Active departments'],
  ['post', '/departments', 'Create (admin)', createDepartmentSchema],
  ['patch', '/departments/{id}', 'Update (admin)', updateDepartmentSchema],
  ['get', '/complaints', 'Complaints visible to me'],
  ['post', '/complaints', 'File a complaint', complaint.createComplaintSchema],
  ['get', '/complaints/{id}', 'One complaint'],
  ['post', '/complaints/{id}/assign', 'Assign (admin)', complaint.assignSchema],
  ['post', '/complaints/{id}/status', 'Move forward (staff)', complaint.statusSchema],
  ['post', '/complaints/{id}/confirm', 'Confirm resolution (creator)'],
  ['post', '/complaints/{id}/reopen', 'Reopen (creator)', complaint.reopenSchema],
  ['post', '/complaints/{id}/comments', 'Comment', complaint.commentSchema],
  ['post', '/complaints/{id}/evidence', 'Upload evidence', 'file'],
  ['get', '/resources', 'Bookable resources'],
  ['get', '/resources/{id}', 'One resource'],
  ['get', '/resources/{id}/availability', 'Taken slots'],
  ['post', '/resources', 'Create (admin)', createResourceSchema],
  ['patch', '/resources/{id}', 'Update (admin)', updateResourceSchema],
  ['post', '/bookings', 'Request a booking', createBookingSchema],
  ['get', '/bookings/mine', 'My bookings'],
  ['get', '/bookings', 'All bookings (admin)'],
  ['get', '/bookings/{id}', 'One booking'],
  ['post', '/bookings/{id}/approve', 'Approve (admin)'],
  ['post', '/bookings/{id}/reject', 'Reject (admin)', rejectSchema],
  ['post', '/bookings/{id}/cancel', 'Cancel (owner or admin)'],
  ['get', '/opportunities', 'Browse'],
  ['get', '/opportunities/recommended', 'Recommended for me'],
  ['get', '/opportunities/bookmarks', 'My bookmarks'],
  ['get', '/opportunities/{id}', 'One opportunity'],
  ['post', '/opportunities', 'Post (staff)', createOpportunitySchema],
  ['patch', '/opportunities/{id}', 'Edit', updateOpportunitySchema],
  ['delete', '/opportunities/{id}', 'Delete'],
  ['post', '/opportunities/{id}/bookmark', 'Bookmark'],
  ['delete', '/opportunities/{id}/bookmark', 'Remove bookmark'],
  ['post', '/opportunities/{id}/apply', 'Track an application', applySchema],
  ['get', '/applications', 'My applications'],
  ['patch', '/applications/{id}', 'Update my application', updateApplicationSchema],
  ['delete', '/applications/{id}', 'Remove my application'],
  ['get', '/notifications', 'My notifications'],
  ['get', '/notifications/unread-count', 'Unread count'],
  ['post', '/notifications/read-all', 'Mark all read'],
  ['post', '/notifications/{id}/read', 'Mark one read'],
  ['get', '/admin/jobs/stats', 'Queue statistics (admin)'],
  ['post', '/admin/jobs/deadline-scan', 'Run the deadline scan (admin)'],
];

const PUBLIC = ['/auth/register', '/auth/login', '/auth/refresh', '/auth/logout'];
const fileBody = {
  type: 'object',
  properties: { file: { type: 'string', format: 'binary' }, files: { type: 'string', format: 'binary' } },
};

const paths: Record<string, Record<string, unknown>> = {};
for (const [method, path, summary, body] of ROUTES) {
  const schema = body === 'file' ? fileBody : body && z.toJSONSchema(body, { io: 'input', unrepresentable: 'any' });
  (paths[path] ??= {})[method] = {
    tags: [path.split('/')[1]],
    summary,
    ...(PUBLIC.includes(path) && { security: [] }),
    ...(path.includes('{id}') && {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
    }),
    ...(schema && {
      requestBody: { content: { [body === 'file' ? 'multipart/form-data' : 'application/json']: { schema } } },
    }),
    responses: { '2XX': { description: 'Success' }, '4XX': { description: 'Error: { success: false, message }' } },
  };
}

export const openapiDocument = {
  openapi: '3.1.0',
  info: { title: 'CampusFlow API', version: '1.0.0' },
  servers: [{ url: '/api' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  security: [{ bearerAuth: [] }],
  paths,
};
