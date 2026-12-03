const express = require('express');
const { authenticated } = require('./router/auth_users.js');
const { general } = require('./router/general.js');

const app = express();

app.use(express.json());
app.use('/customer', authenticated);
app.use('/', general);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Body must be valid JSON.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large.' });
  }
  if (error.status === 400) {
    return res.status(400).json({ message: 'Invalid request.' });
  }

  console.error(error);
  return res.status(500).json({ message: 'Internal server error.' });
});

if (require.main === module) {
  const port = Number(process.env.PORT || 5000);
  const server = app.listen(port, () => {
    console.log(`Bookshop listening on port ${server.address().port}`);
  });
}

module.exports = app;
