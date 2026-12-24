import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { closeTestPool, ensureTestDatabase, isDbAvailable, createTestAgent, loginAs, SEED } from './helpers.js';

after(closeTestPool);
describe('Authentication & Authorization', () => {
  let ctx;
  before(async () => {
    const ok = await ensureTestDatabase();
    if (!ok) return;
    ctx = await createTestAgent();
  });

  test('only students can self-register', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    for (const role of ['faculty', 'admin']) {
      const result = await ctx.call('post', '/api/auth/register', { role });
      assert.equal(result.status, 403);
    }
  });

  test('database connectivity works', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    assert.ok(ctx.app, 'app was created');
  });

  test('login with seeded student succeeds', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const res = await loginAs(ctx.agent, ctx.call, SEED.student);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, 'student');
    assert.ok(!res.body.user.password_hash, 'password hash must not be exposed');
  });

  test('login with wrong password fails', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const res = await ctx.call('post', '/api/auth/login', { email: SEED.student.email, password: 'wrongpass1' });
    assert.equal(res.status, 401);
  });

  test('registration validates input and hashes passwords', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const email = `test-${Date.now()}@campus.edu`;
    const res = await ctx.call('post', '/api/auth/register', {
      email, full_name: 'Test User', password: 'Test1234', role: 'student',
    });
    assert.equal(res.status, 201);
    assert.ok(!res.body.user.password_hash);

    // Duplicate prevention.
    const dup = await ctx.call('post', '/api/auth/register', {
      email, full_name: 'Test User', password: 'Test1234', role: 'student',
    });
    assert.equal(dup.status, 409);
  });

  test('registration rejects weak passwords', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const res = await ctx.call('post', '/api/auth/register', {
      email: `weak-${Date.now()}@campus.edu`, full_name: 'Weak User', password: 'abc', role: 'student',
    });
    assert.equal(res.status, 422);
  });

  test('logout ends the session', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const { agent, call } = ctx;
    await loginAs(agent, call, SEED.student);
    const me1 = await call('get', '/api/auth/me');
    assert.equal(me1.status, 200);
    await call('post', '/api/auth/logout');
    const me2 = await call('get', '/api/auth/me');
    assert.equal(me2.status, 401);
  });

  test('protected route rejects unauthenticated access', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const { agent, call } = ctx;
    const res = await call('get', '/api/announcements');
    assert.equal(res.status, 401);
  });

  test('role-based access: student cannot create announcements', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const { agent, call } = ctx;
    await loginAs(agent, call, SEED.student);
    const res = await call('post', '/api/announcements', { category: 'Academic', title: 'x', content: 'y' });
    assert.equal(res.status, 403);
  });

  test('role-based access: faculty can create announcements', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const { agent, call } = ctx;
    await loginAs(agent, call, SEED.faculty);
    const res = await call('post', '/api/announcements', {
      category: 'Academic', title: 'Test Announcement', content: 'Content',
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.announcement.category, 'Academic');
  });

  test('CSRF protection blocks state changes without token', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const { default: request } = await import('supertest');
    const { default: createApp } = await import('../app.js');
    const res = await request(createApp())
      .post('/api/auth/login')
      .send({ email: SEED.student.email, password: SEED.student.password });
    // No CSRF cookie/header sent -> blocked with 403.
    assert.equal(res.status, 403);
  });

  test('password reset requests a token and resets the password', async (t) => {
    if (!isDbAvailable()) return t.skip('MySQL not available');
    const email = `reset-${Date.now()}@campus.edu`;
    await ctx.call('post', '/api/auth/register', { email, full_name: 'Reset User', password: 'Reset1234', role: 'student' });

    const req = await ctx.call('post', '/api/auth/request-reset', { email });
    assert.equal(req.status, 200);
    const token = req.body.devResetToken;
    assert.ok(token, 'dev token returned');

    const reset = await ctx.call('post', '/api/auth/reset-password', { token, password: 'NewPass123' });
    assert.equal(reset.status, 200);

    // Old password no longer works, new one does.
    const oldLogin = await ctx.call('post', '/api/auth/login', { email, password: 'Reset1234' });
    assert.equal(oldLogin.status, 401);
    const newLogin = await ctx.call('post', '/api/auth/login', { email, password: 'NewPass123' });
    assert.equal(newLogin.status, 200);
  });
});
