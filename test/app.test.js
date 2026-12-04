const assert = require('node:assert/strict');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createApp } = require('../index');
const { createSchoolDirectory } = require('../src/school-directory');

async function startTestApp(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'briefcases-'));
  const dataFile = path.join(folder, 'schools.json');
  const server = createApp(dataFile).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(folder, { recursive: true, force: true });
  });
  return { url: `http://127.0.0.1:${server.address().port}`, dataFile };
}

test('the directory supports case-insensitive search and an empty result', async (t) => {
  const { url } = await startTestApp(t);
  const response = await fetch(`${url}/?q=%20eMoRy%20`);
  assert.equal(response.status, 200);
  const page = await response.text();
  assert.match(page, /Emory University School of Law/);
  assert.doesNotMatch(page, /Harvard Law School/);
  const empty = await fetch(`${url}/?q=not-a-law-school`);
  assert.match(await empty.text(), /No schools match your search/);
});

test('school details include admissions and unknown schools return 404', async (t) => {
  const { url } = await startTestApp(t);
  const details = await fetch(`${url}/schools/emory`);
  assert.equal(details.status, 200);
  assert.match(await details.text(), /https:\/\/law\.emory\.edu\/admission\/juris-doctor-jd\//);
  const missing = await fetch(`${url}/schools/unknown`);
  assert.equal(missing.status, 404);
  await missing.text();
});

test('a valid school immediately appears in the directory and stays saved', async (t) => {
  const { url, dataFile } = await startTestApp(t);
  const directory = await fetch(`${url}/schools`, {
    method: 'POST',
    body: new URLSearchParams({
      name: 'Example School of Law', city: 'Atlanta', state: 'ga', url: 'https://example.edu/admissions'
    })
  });
  assert.equal(directory.status, 200);
  assert.equal(new URL(directory.url).pathname, '/');
  assert.match(await directory.text(), /Example School of Law/);
  const reopenedDirectory = createSchoolDirectory(dataFile);
  assert.equal(reopenedDirectory.searchSchools('Example')[0].state, 'GA');
});

test('invalid school details return errors and the school is not saved', async (t) => {
  const { url, dataFile } = await startTestApp(t);
  const response = await fetch(`${url}/schools`, {
    method: 'POST',
    body: new URLSearchParams({
      name: 'Invalid School', city: 'Atlanta', state: 'XX', url: 'javascript:alert(1)'
    })
  });
  assert.equal(response.status, 400);
  const page = await response.text();
  assert.match(page, /valid two-letter state code/);
  assert.match(page, /Enter an admissions link/);
  assert.equal(fs.existsSync(dataFile), false);
});

test('application status and notes stay saved after the details page reloads', async (t) => {
  const { url, dataFile } = await startTestApp(t);
  const reopenedPage = await fetch(`${url}/schools/emory/application`, {
    method: 'POST',
    body: new URLSearchParams({ status: 'Applied', notes: 'Request transcript next week.' })
  });

  assert.equal(reopenedPage.status, 200);
  assert.equal(new URL(reopenedPage.url).pathname, '/schools/emory');
  const page = await reopenedPage.text();
  assert.match(page, /value="Applied" selected/);
  assert.match(page, /Request transcript next week/);

  const saved = createSchoolDirectory(dataFile).findSchool('emory');
  assert.equal(saved.status, 'Applied');
  assert.equal(saved.notes, 'Request transcript next week.');
});

test('invalid application updates leave the saved status and notes intact', async (t) => {
  const { url, dataFile } = await startTestApp(t);
  const directory = createSchoolDirectory(dataFile);
  directory.updateApplication('emory', { status: 'Applied', notes: 'Keep this note.' });

  const response = await fetch(`${url}/schools/emory/application`, {
    method: 'POST',
    body: new URLSearchParams({ status: 'Unknown', notes: 'x'.repeat(2001) })
  });

  assert.equal(response.status, 400);
  const page = await response.text();
  assert.match(page, /Choose a valid application status/);
  assert.match(page, /up to 2,000 characters/);
  const saved = directory.findSchool('emory');
  assert.equal(saved.status, 'Applied');
  assert.equal(saved.notes, 'Keep this note.');
});

test('school and application favorites save independently and show the current status', async (t) => {
  const { url, dataFile } = await startTestApp(t);

  async function saveFavorite(type, saved) {
    const response = await fetch(`${url}/schools/emory/favorites/${type}`, {
      method: 'POST',
      body: new URLSearchParams({ saved }),
      redirect: 'manual'
    });
    assert.equal(response.status, 303);
  }

  await saveFavorite('school', 'true');
  await saveFavorite('application', 'true');
  await saveFavorite('school', 'false');

  const reopened = createSchoolDirectory(dataFile);
  reopened.updateApplication('emory', { status: 'Waitlisted', notes: '' });
  const { favoriteSchools, favoriteApplications } = reopened.listFavorites();

  assert.deepEqual(favoriteSchools, []);
  assert.deepEqual(favoriteApplications.map((school) => school.id), ['emory']);

  const page = await fetch(`${url}/favorites`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /No favorite schools yet/);
  assert.match(html, /Emory University School of Law/);
  assert.match(html, /Waitlisted/);

  await saveFavorite('application', 'false');
  assert.deepEqual(reopened.listFavorites().favoriteApplications, []);
});

test('the map includes all 50 states and filters the school directory', async (t) => {
  const { buildStateMap } = require('../src/state-map');
  const { url } = await startTestApp(t);
  const map = buildStateMap([], 'hi');

  assert.equal(map.states.length, 50);
  assert.equal(map.selectedState.name, 'Hawaii');
  assert.ok(map.states.every((state) => state.outline && Number.isFinite(state.x) && Number.isFinite(state.y)));

  const response = await fetch(`${url}/map?state=GA`);
  assert.equal(response.status, 200);
  const page = await response.text();
  assert.match(page, /Law schools in Georgia/);
  assert.match(page, /Emory University School of Law/);
  assert.doesNotMatch(page, /Harvard Law School/);
});

test('a state without school listings shows an empty result', async (t) => {
  const { url } = await startTestApp(t);
  const response = await fetch(`${url}/map?state=AK`);
  assert.equal(response.status, 200);
  const page = await response.text();
  assert.match(page, /Law schools in Alaska/);
  assert.match(page, /No schools are listed for this state yet/);
});

test('the national catalog preserves an older saved application and filters by state', async (t) => {
  const { url, dataFile } = await startTestApp(t);
  fs.writeFileSync(dataFile, JSON.stringify([{
    id: 'emory', name: 'Emory University School of Law', city: 'Atlanta', state: 'GA',
    status: 'Applied', notes: 'Send transcript'
  }]));

  const directory = createSchoolDirectory(dataFile);
  const schools = directory.searchSchools();
  assert.equal(schools.length, 196);
  assert.equal(new Set(schools.map((school) => school.id)).size, schools.length);
  assert.equal(directory.findSchool('emory').notes, 'Send transcript');
  assert.match(directory.findSchool('emory').url, /^https:/);

  const filtered = await fetch(url + '/?state=HI');
  assert.equal(filtered.status, 200);
  const html = await filtered.text();
  assert.match(html, /Honolulu, HI/);
  assert.doesNotMatch(html, /Atlanta, GA/);
  const secondPage = await fetch(url + '/?page=2');
  assert.match(await secondPage.text(), /Page 2 of 9/);
});

test('the application dashboard filters saved notes and statuses', async (t) => {
  const { url, dataFile } = await startTestApp(t);
  const directory = createSchoolDirectory(dataFile);
  directory.updateApplication('emory', { status: 'Applied', notes: 'Request transcript' });
  directory.updateApplication('harvard', { status: 'Waitlisted', notes: 'Check deadline' });

  const response = await fetch(url + '/applications?status=Applied');
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Emory University School of Law/);
  assert.match(html, /Request transcript/);
  assert.doesNotMatch(html, /Harvard Law School/);
});