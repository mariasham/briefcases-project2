const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');
const app = require('../index');
const { searchSchools } = require('../src/school-directory');

test('search handles blank searches, partial names, capitalization, and no matches', () => {
  assert.equal(searchSchools('  ').length, 5);
  assert.deepEqual(searchSchools(' eMoRy ').map((school) => school.id), ['emory']);
  assert.deepEqual(searchSchools('no matching school'), []);
});

test('the directory renders schools and filters them using the search form', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const url = `http://127.0.0.1:${server.address().port}`;
  const directory = await fetch(url);
  assert.equal(directory.status, 200);
  assert.match(await directory.text(), /Emory University School of Law/);

  const results = await fetch(`${url}/?q=harvard`);
  const page = await results.text();
  assert.equal(results.status, 200);
  assert.match(page, /Harvard Law School/);
  assert.doesNotMatch(page, /Emory University School of Law/);
});
