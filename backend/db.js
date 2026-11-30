require("dotenv").config({
    path: require("path").join(__dirname, ".env")
});

const mysql = require("mysql2/promise");
const fs = require("fs");
const path = require("path");

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,

    ssl: {
        ca: fs.readFileSync(
            path.join(__dirname, "certs/global-bundle.pem")
        ),
        rejectUnauthorized: true,
        verifyIdentity: true
    }
});

module.exports = pool;
