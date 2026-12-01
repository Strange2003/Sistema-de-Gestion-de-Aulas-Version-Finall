const mysql = require('mysql2');
require('dotenv').config();

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    ...(process.env.DB_SSL === 'true' && {
        ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true }
    })
});

if (process.env.DB_TIME_ZONE) {
    pool.on('connection', (connection) => {
        connection.query('SET time_zone = ?', [process.env.DB_TIME_ZONE], (err) => {
            if (err) console.error('Error al configurar time_zone:', err);
        });
    });
}

const promisePool = pool.promise();

module.exports = promisePool;