const express = require('express');
const path = require('node:path');
const { createSchoolDirectory, applicationStatuses } = require('./src/school-directory');
const { directoryPage } = require('./src/directory-page');
const { buildStateMap } = require('./src/state-map');

/** Creates the Express app with an optional data file for isolated tests. */
function createApp(dataFile = process.env.BRIEFCASES_DATA_FILE || path.join(__dirname, 'data', 'schools.json')) {
  const app = express();
  const directory = createSchoolDirectory(dataFile);

  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.use(express.static(path.join(__dirname, 'public')));
  app.use(express.urlencoded({ extended: false }));

  app.get('/', (request, response) => {
    response.render('directory', directoryPage(directory.searchSchools(), request.query));
  });

  app.get('/schools/new', (request, response) => {
    response.render('new-school', { school: {}, errors: [] });
  });

  app.post('/schools', (request, response) => {
    const { school, errors } = directory.addSchool(request.body || {});
    if (errors.length) {
      return response.status(400).render('new-school', { school, errors });
    }
    response.redirect(303, '/?added=' + encodeURIComponent(school.id));
  });
  app.get('/schools/:id', (request, response) => {
    const school = directory.findSchool(request.params.id);
    if (!school) return response.status(404).send('School not found.');
    response.render('school-details', { school, applicationStatuses, errors: [] });
  });

  app.post('/schools/:id/application', (request, response) => {
    const result = directory.updateApplication(request.params.id, request.body || {});
    if (!result) return response.status(404).send('School not found.');

    const { school, errors } = result;
    if (errors.length) {
      return response.status(400).render('school-details', { school, applicationStatuses, errors });
    }
    response.redirect(303, `/schools/${school.id}`);
  });

  app.get('/favorites', (request, response) => {
    response.render('favorites', directory.listFavorites());
  });

  app.post('/schools/:id/favorites/:type', (request, response) => {
    const result = directory.setFavorite(
      request.params.id,
      request.params.type,
      request.body?.saved
    );

    if (result.error === 'invalid') return response.status(400).send('Invalid favorite choice.');
    if (result.error === 'not-found') return response.status(404).send('School not found.');
    response.redirect(303, `/schools/${result.school.id}`);
  });

  app.get('/applications', (request, response) => {
    const status = applicationStatuses.includes(request.query.status) ? request.query.status : '';
    response.render('applications', { ...directory.listApplications(status), applicationStatuses });
  });

  app.get('/map', (request, response) => {
    response.render('state-map', buildStateMap(directory.searchSchools(), request.query.state));
  });
  return app;
}

if (require.main === module) {
  const port = process.env.PORT || 3000;
  createApp().listen(port, () => {
    console.log(`Briefcases is listening on port ${port}`);
  });
}

module.exports = { createApp };