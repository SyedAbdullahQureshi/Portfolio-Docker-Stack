import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { closeTestPool, ensureTestDatabase, isDbAvailable, createTestAgent, loginAs, SEED } from './helpers.js';

after(closeTestPool);
describe('Core API — CRUD, community, events, uploads, messaging', () => {
  let env;
  before(async () => {
    const ok = await ensureTestDatabase();
    if (ok) env = { student: await makeAgent(), faculty: await makeAgent(), admin: await makeAgent() };
  });

  async function makeAgent() {
    const ctx = await createTestAgent();
    return ctx;
  }

  test('announcements: list, search, filter by category', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const { call } = await makeAgent();
    await loginAs(env.student.agent, env.student.call, SEED.student);
    const res = await env.student.call('get', '/api/announcements');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.announcements));
    assert.ok(res.body.announcements.length > 0, 'seeded announcements present');

    const search = await env.student.call('get', '/api/announcements?search=Registration');
    assert.ok(search.body.announcements.every((a) =>
      a.title.toLowerCase().includes('registration') || a.content.toLowerCase().includes('registration')));

    const filtered = await env.student.call('get', '/api/announcements?category=Academic');
    assert.ok(filtered.body.announcements.every((a) => a.category === 'Academic'));
  });

  test('announcements: faculty can create, edit, delete', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    await loginAs(env.faculty.agent, env.faculty.call, SEED.faculty);
    const create = await env.faculty.call('post', '/api/announcements', { category: 'Examination', title: 'Test Exam Notice', content: 'Body' });
    assert.equal(create.status, 201);
    const id = create.body.announcement.id;

    const update = await env.faculty.call('put', `/api/announcements/${id}`, { title: 'Updated Title', content: 'Updated', category: 'Examination' });
    assert.equal(update.status, 200);
    assert.equal(update.body.announcement.title, 'Updated Title');

    const del = await env.faculty.call('delete', `/api/announcements/${id}`);
    assert.equal(del.status, 200);
  });

  test('posts: create, comment, like, report, ownership enforcement', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    await loginAs(env.student.agent, env.student.call, SEED.student);
    const create = await env.student.call('post', '/api/posts', { title: 'Test Post', content: 'Hello community' });
    assert.equal(create.status, 201);
    const id = create.body.post.id;

    const like = await env.student.call('post', `/api/posts/${id}/like`);
    assert.equal(like.status, 200);
    assert.ok(like.body.like_count >= 1);

    const comment = await env.student.call('post', `/api/posts/${id}/comments`, { content: 'Nice post' });
    assert.equal(comment.status, 201);

    const report = await env.student.call('post', `/api/posts/${id}/report`, { reason: 'Spam' });
    assert.equal(report.status, 201);

    // Another student cannot delete the post.
    const other = await makeAgent();
    await loginAs(other.agent, other.call, SEED.faculty);
    const forbidden = await other.call('delete', `/api/posts/${id}`);
    assert.equal(forbidden.status, 403);

    // Owner can delete.
    const del = await env.student.call('delete', `/api/posts/${id}`);
    assert.equal(del.status, 200);
  });

  test('events: create, register, capacity enforcement, participants', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    await loginAs(env.faculty.agent, env.faculty.call, SEED.faculty);
    const future = new Date(Date.now() + 86400000).toISOString().slice(0, 19).replace('T', ' ');
    const create = await env.faculty.call('post', '/api/events', {
      category: 'Workshop', title: 'Test Workshop', description: 'desc', location: 'Lab', event_date: future, capacity: 1,
    });
    assert.equal(create.status, 201);
    const id = create.body.event.id;

    const reg1 = await env.student.call('post', `/api/events/${id}/register`);
    assert.equal(reg1.status, 201);

    // Capacity is 1; second registration from another user should fail.
    const other = await makeAgent();
    await loginAs(other.agent, other.call, SEED.faculty);
    const reg2 = await other.call('post', `/api/events/${id}/register`);
    assert.equal(reg2.status, 409);

    const participants = await env.student.call('get', `/api/events/${id}/participants`);
    assert.equal(participants.status, 200);
    assert.equal(participants.body.participants.length, 1);
  });

  test('materials: upload, download, delete', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    await loginAs(env.faculty.agent, env.faculty.call, SEED.faculty);
    const pdf = Buffer.from('%PDF-1.4 fake content for testing');
    const res = await env.faculty.agent
      .post('/api/materials')
      .set('X-CSRF-Token', env.faculty.csrf())
      .field('title', 'Test Notes')
      .field('subject', 'Testing')
      .attach('file', pdf, 'notes.pdf');
    assert.equal(res.status, 201);
    const id = res.body.material.id;

    const download = await env.student.call('get', `/api/materials/${id}/download`);
    assert.equal(download.status, 200);

    const del = await env.faculty.call('delete', `/api/materials/${id}`);
    assert.equal(del.status, 200);
  });

  test('materials: rejects invalid file type', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    await loginAs(env.faculty.agent, env.faculty.call, SEED.faculty);
    const bad = Buffer.from('not really an executable');
    const res = await env.faculty.agent
      .post('/api/materials')
      .set('X-CSRF-Token', env.faculty.csrf())
      .field('title', 'Bad')
      .field('subject', 'Testing')
      .attach('file', bad, 'evil.exe');
    assert.equal(res.status, 400);
  });

  test('messaging: start conversation, send, authorization enforced', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    // Student starts a conversation with the faculty user.
    await loginAs(env.student.agent, env.student.call, SEED.student);
    const facultyUser = await env.student.call('get', '/api/messages/users');
    const staff = await loginAs(env.faculty.agent, env.faculty.call, SEED.faculty);
    const faculty = facultyUser.body.users.find((u) => u.id === staff.body.user.id);
    assert.ok(faculty, 'faculty user is chatable');

    const conv = await env.student.call('post', '/api/messages/conversations', { userId: faculty.id });
    assert.equal(conv.status, 201);
    const convId = conv.body.conversation.id;

    const send = await env.student.call('post', `/api/messages/conversations/${convId}/messages`, { content: 'Hello!' });
    assert.equal(send.status, 201);

    // Faculty can read the conversation and history.
    await loginAs(env.faculty.agent, env.faculty.call, SEED.faculty);
    const history = await env.faculty.call('get', `/api/messages/conversations/${convId}`);
    assert.equal(history.status, 200);
    assert.ok(history.body.messages.length >= 1);

    // A third user cannot access the conversation.
    const other = await makeAgent();
    await loginAs(other.agent, other.call, SEED.admin);
    const denied = await other.call('get', `/api/messages/conversations/${convId}`);
    assert.equal(denied.status, 403);
  });

  test('notifications: created on announcement, listable, mark read', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    await loginAs(env.student.agent, env.student.call, SEED.student);
    const list = await env.student.call('get', '/api/notifications');
    assert.equal(list.status, 200);
    assert.ok('unreadCount' in list.body);
    const first = list.body.notifications[0];
    if (first) {
      const read = await env.student.call('post', `/api/notifications/${first.id}/read`);
      assert.equal(read.status, 200);
    }
  });

  test('admin: stats, user management, departments, reports', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    await loginAs(env.admin.agent, env.admin.call, SEED.admin);

    const stats = await env.admin.call('get', '/api/admin/stats');
    assert.equal(stats.status, 200);
    assert.ok(stats.body.stats.students >= 1);
    assert.ok(stats.body.stats.faculty >= 1);

    // Non-admin cannot access admin endpoints.
    const denied = await env.student.call('get', '/api/admin/stats');
    assert.equal(denied.status, 403);

    const dept = await env.admin.call('post', '/api/admin/departments', { name: 'Physics', code: 'PHYS' });
    assert.equal(dept.status, 201);
    const deptId = dept.body.department.id;
    const delDept = await env.admin.call('delete', `/api/admin/departments/${deptId}`);
    assert.equal(delDept.status, 200);

    // Pending reports exist from earlier post-report test.
    const reports = await env.admin.call('get', '/api/reports?status=pending');
    assert.equal(reports.status, 200);
    assert.ok(reports.body.reports.length >= 1);
    const resolve = await env.admin.call('patch', `/api/reports/${reports.body.reports[0].id}`, { status: 'resolved' });
    assert.equal(resolve.status, 200);
  });
});
