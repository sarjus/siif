import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const loadModule = async (path, mocks = {}) => {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const exports = {};
  new Function('exports', 'require', compiled)(exports, (name) => mocks[name] ?? require(name));
  return exports;
};

test('decodes application options returned as JSON text by MariaDB, including reviewer assignments', async (t) => {
  for (const key of ['MYSQL_HOST', 'MYSQL_USER', 'MYSQL_DATABASE']) {
    const original = process.env[key];
    process.env[key] = 'test';
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
  }

  const columns = {
    applications: ['id', 'business_name', 'sector_domain', 'services_expected'],
    application_assignments: ['id', 'application_id', 'reviewer_id', 'assigned_at', 'review_status'],
  };
  const pool = {
    async execute(sql, params) {
      if (sql.includes('INFORMATION_SCHEMA.COLUMNS')) {
        return [columns[params[0]].map((name) => ({ COLUMN_NAME: name, DATA_TYPE: 'longtext' }))];
      }
      if (sql.includes('JOIN `applications`')) {
        return [[{
          __main__id: 'test-assignment',
          __main__review_status: 'pending',
          __rel0__id: 'test-application',
          __rel0__business_name: 'Test startup',
          __rel0__sector_domain: '["Software","Education"]',
        }]];
      }
      return [[{
        __main__id: 'test-application',
        __main__business_name: 'Test startup',
        __main__sector_domain: ['Software', 'Education'],
        __main__services_expected: '["Lab access"]',
      }]];
    },
  };

  const mysqlClient = await loadModule('../src/lib/mysql-client.ts');
  const { createMysqlClient } = await loadModule('../src/lib/mysql.ts', {
    'server-only': {},
    '@/lib/mysql-client': mysqlClient,
    'mysql2/promise': { createPool: () => pool },
  });
  const database = createMysqlClient();
  const assignment = await database.from('application_assignments')
    .select('*, applications(business_name, sector_domain)').single();
  assert.equal(assignment.error, null);
  assert.equal(assignment.data.applications.sector_domain.join(', '), 'Software, Education');
  const application = await database.from('applications').select('*').single();
  assert.equal(application.error, null);
  assert.deepEqual(application.data.sector_domain, ['Software', 'Education']);
  assert.deepEqual(application.data.services_expected, ['Lab access']);
});

test('creates, updates, and submits a draft using the same application ID and MySQL-managed timestamps', async (t) => {
  const mysqlClient = await loadModule('../src/lib/mysql-client.ts');
  const { incubationApi } = await loadModule('../src/lib/database.ts', {
    '@/lib/auth-client': { authClient: {} },
    '@/lib/mysql-client': mysqlClient,
  });
  const id = '69521645-bc8e-476b-825d-1c175e9c6578';
  const formData = { business_name: 'Test startup', lead_name: 'Test founder', mobile_phone: '5551234567' };
  const queries = [];
  t.mock.method(globalThis, 'fetch', async (url, request) => {
    assert.equal(url, '/api/db/query');
    const query = JSON.parse(request.body);
    queries.push(query);
    return Response.json({ data: [{ id }], error: null });
  });

  const [draft] = await incubationApi.saveDraft(formData);
  assert.equal(draft.id, id);
  await incubationApi.saveDraft({ ...formData, competitors: 'Example competitor' }, draft.id);
  await incubationApi.submitApplication({ ...formData, status: 'submitted' }, draft.id);

  assert.deepEqual(queries.map(({ action }) => action), ['insert', 'update', 'update']);
  assert.deepEqual(queries[0].values, [{ ...formData, status: 'draft' }]);
  assert.deepEqual(queries[1].values, { ...formData, competitors: 'Example competitor', status: 'draft' });
  assert.deepEqual(queries[2].values, { ...formData, status: 'submitted' });
  for (const query of queries.slice(1)) {
    assert.deepEqual(query.filters, [{ column: 'id', operator: 'eq', value: id }]);
  }
});

test('reports SMTP authentication failure without returning the provider error to the browser', async (t) => {
  t.mock.method(console, 'error', () => {});
  for (const [key, value] of Object.entries({
    SMTP_HOST: 'smtp.example.test',
    SMTP_PORT: '465',
    SMTP_USER: 'sender@example.test',
    SMTP_PASS: 'test-password',
  })) {
    const previous = process.env[key];
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
    process.env[key] = value;
  }
  const { POST } = await loadModule('../src/app/api/notifications/application-email/route.ts', {
    'next/server': { NextResponse: Response },
    nodemailer: {
      createTransport: () => ({
        sendMail: async () => { throw new Error('535 SMTP authentication failed'); },
      }),
    },
  });
  const response = await POST(new Request('http://localhost/api/notifications/application-email', {
    method: 'POST',
    body: JSON.stringify({
      email: 'founder@example.test',
      leadName: 'Test founder',
      businessName: 'Test startup',
      applicationNumber: 'SIIF-175E9C6578',
      status: 'draft',
    }),
  }));
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Unable to send application email.' });
});
