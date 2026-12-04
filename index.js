const express = require('express');

const app = express();

app.get('/', (request, response) => {
  response.send('Briefcases is running.');
});

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Briefcases is listening on port ${port}`);
  });
}

module.exports = app;
