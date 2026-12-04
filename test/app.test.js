const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');
const app = require('../index');

test('the home page responds successfully', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const { port } = server.address();
  const response = await fetch(`http://127.0.0.1:${port}/`);

  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'Briefcases is running.');
});
