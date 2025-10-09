const express = require('express');
const app = express();
app.use(express.json());

const userRoutes = require('./routes/userRoutes');
app.use('/api/users', userRoutes);

const detect = require('detect-port');
const DEFAULT_PORT = process.env.PORT || 5002;

detect(DEFAULT_PORT).then(_port => {
  if (DEFAULT_PORT == _port) {
    app.listen(DEFAULT_PORT, () => {
      console.log(`Server running on port ${DEFAULT_PORT}`);
    });
  } else {
    app.listen(_port, () => {
      console.log(`Port ${DEFAULT_PORT} is busy, server running on port ${_port}`);
    });
  }
});

module.exports = app;