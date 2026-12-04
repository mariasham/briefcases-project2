const express = require('express');
const path = require('node:path');
const { searchSchools } = require('./src/school-directory');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (request, response) => {
  const query = typeof request.query.q === 'string' ? request.query.q : '';
  response.render('directory', { query, schools: searchSchools(query) });
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Briefcases is listening on port ${port}`);
  });
}

module.exports = app;
