'use strict';

require('dotenv').config();
const pool = require('./config/db');
const createApp = require('./app');
const { connectMongo, closeMongo, reportsCollection } = require('./config/mongo');


const app = createApp({ pool, reportsCollection });

const PORT = Number(process.env.PORT || 3000);

async function start() {
  await pool.query('SELECT 1');
  await connectMongo();
  return app.listen(PORT, () => {
    console.log(`NordicRent API is running at http://localhost:${PORT}/api/health`);
  });
}


start().catch(async (error) => {
  console.error('Startup failed:', error.code || error.message);
  await pool.end();
  await closeMongo().catch(() => {});
  process.exitCode = 1;
});
