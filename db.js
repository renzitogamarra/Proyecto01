// Conexión a MySQL (Railway). Usa las mismas variables que projectperu: MYSQLHOST, MYSQLPORT, ...
const mysql = require('mysql2/promise');
const crypto = require('crypto');

const pool = process.env.MYSQL_URL
  ? mysql.createPool(process.env.MYSQL_URL)
  : mysql.createPool({
      host: process.env.MYSQLHOST || '127.0.0.1',
      port: Number(process.env.MYSQLPORT) || 3306,
      user: process.env.MYSQLUSER || 'root',
      password: process.env.MYSQLPASSWORD || '',
      database: process.env.MYSQLDATABASE || 'academia',
      waitForConnections: true,
      connectionLimit: 10,
      charset: 'utf8mb4',
    });

/* Contraseñas con hash (scrypt, incluido en Node) */
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt$${salt}$${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
}
function checkPassword(pw, stored) {
  if (!stored) return false;
  if (!stored.startsWith('scrypt$')) { // usuarios antiguos en texto plano
    const a = Buffer.from(pw), b = Buffer.from(stored);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const [, salt, hash] = stored.split('$');
  const test = crypto.scryptSync(pw, salt, 64);
  return crypto.timingSafeEqual(test, Buffer.from(hash, 'hex'));
}

/* Crea las tablas si no existen (no hace falta ejecutar SQL a mano) */
async function init() {
  await pool.query(`CREATE TABLE IF NOT EXISTS academia (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario VARCHAR(60) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL
  ) CHARACTER SET utf8mb4`);

  await pool.query(`CREATE TABLE IF NOT EXISTS datos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombres VARCHAR(150) NOT NULL,
    direccion VARCHAR(200),
    correo VARCHAR(120) NOT NULL,
    comentarios TEXT,
    creado TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) CHARACTER SET utf8mb4`);

  await pool.query(`CREATE TABLE IF NOT EXISTS alumnos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dni CHAR(8) NOT NULL UNIQUE,
    nombres VARCHAR(120) NOT NULL,
    correo VARCHAR(120) NOT NULL,
    celular CHAR(9) NOT NULL,
    curso VARCHAR(80) NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'Activo',
    creado TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) CHARACTER SET utf8mb4`);

  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM academia');
  if (n === 0) {
    const user = process.env.ADMIN_USER || 'admin';
    const pass = process.env.ADMIN_PASSWORD || 'admin123';
    await pool.query('INSERT INTO academia (usuario, password) VALUES (?, ?)', [user, hashPassword(pass)]);
    console.log(`Usuario administrador creado: "${user}"` + (process.env.ADMIN_PASSWORD ? '' : ' (clave por defecto: admin123, cámbiala con ADMIN_PASSWORD)'));
  }
}

module.exports = { pool, init, checkPassword };
