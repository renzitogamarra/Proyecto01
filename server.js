const express = require('express');
const path = require('path');
const { pool, init, checkPassword } = require('./db');
const { crearCookie, borrarCookie, leerSesion, requerirSesion } = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;
app.set('trust proxy', 1); // Railway está detrás de un proxy HTTPS
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Cursos que se ofrecen en la academia (edítalos a tu gusto)
const CURSOS = ['Matemática', 'Comunicación', 'Ciencias', 'Inglés', 'Preuniversitario'];
const ESTADOS = ['Activo', 'Inactivo', 'Egresado'];

const esc = (s) => String(s).replace(/[\\'"<>]/g, ' ');
const aviso = (msg, destino) => `<script>alert('${esc(msg)}');window.location.href='${destino}';</script>`;

/* ---------- Login ---------- */
const intentos = new Map(); // ip -> {n, hasta}
app.post('/login', async (req, res, next) => {
  try {
    const ip = req.ip;
    const reg = intentos.get(ip);
    if (reg && reg.n >= 5 && reg.hasta > Date.now())
      return res.send(aviso('Demasiados intentos. Espera unos minutos.', '/login.html'));

    const usuario = String(req.body.usuario || '').trim();
    const password = String(req.body.password || '');
    const [rows] = await pool.query('SELECT password FROM academia WHERE usuario = ? LIMIT 1', [usuario]);

    if (rows.length && checkPassword(password, rows[0].password)) {
      intentos.delete(ip);
      res.setHeader('Set-Cookie', crearCookie(usuario, req.secure));
      return res.redirect('/alumnos');
    }
    const n = (reg && reg.hasta > Date.now() ? reg.n : 0) + 1;
    intentos.set(ip, { n, hasta: Date.now() + 15 * 60 * 1000 });
    res.send(aviso('Usuario o contraseña incorrectos', '/login.html'));
  } catch (e) { next(e); }
});

app.get('/logout', (req, res) => {
  res.setHeader('Set-Cookie', borrarCookie());
  res.redirect('/login.html');
});

/* ---------- Formulario de contacto ---------- */
app.post('/contacto', async (req, res, next) => {
  try {
    const nombres = String(req.body.nombres || '').trim();
    const correo = String(req.body.correo || '').trim();
    if (!nombres || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo))
      return res.send(aviso('Completa tu nombre y un correo válido', '/contactos.html'));
    await pool.query(
      'INSERT INTO datos (nombres, direccion, correo, comentarios) VALUES (?, ?, ?, ?)',
      [nombres, String(req.body.direction || '').trim(), correo, String(req.body.comentarios || '').trim()]);
    res.send(aviso('Datos enviados correctamente', '/index.html'));
  } catch (e) { next(e); }
});

/* ---------- Sistema de alumnos (protegido) ---------- */
app.get('/alumnos', requerirSesion, (req, res) => res.sendFile(path.join(__dirname, 'private', 'alumnos.html')));

function validar(b) {
  const a = {
    dni: String(b.dni || '').trim(),
    nombres: String(b.nombres || '').trim().replace(/\s+/g, ' '),
    correo: String(b.correo || '').trim().toLowerCase(),
    celular: String(b.celular || '').trim(),
    curso: String(b.curso || '').trim(),
    estado: String(b.estado || 'Activo').trim(),
  };
  const e = {};
  if (!/^\d{8}$/.test(a.dni)) e.dni = 'El DNI debe tener 8 dígitos.';
  if (a.nombres.length < 3) e.nombres = 'Escribe el nombre completo del alumno.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(a.correo)) e.correo = 'Escribe un correo válido.';
  if (!/^9\d{8}$/.test(a.celular)) e.celular = 'El celular debe tener 9 dígitos y empezar con 9.';
  if (!CURSOS.includes(a.curso)) e.curso = 'Elige un curso de la lista.';
  if (!ESTADOS.includes(a.estado)) e.estado = 'Estado no válido.';
  return { a, e };
}
const dup = (err, res) => err.code === 'ER_DUP_ENTRY' &&
  res.status(409).json({ errores: { dni: 'Ya existe un alumno con ese DNI.' } });

app.get('/api/config', requerirSesion, (req, res) => res.json({ cursos: CURSOS, estados: ESTADOS, usuario: req.usuario }));

app.get('/api/alumnos', requerirSesion, async (req, res, next) => {
  try { const [rows] = await pool.query('SELECT id, dni, nombres, correo, celular, curso, estado, creado FROM alumnos ORDER BY id DESC'); res.json(rows); }
  catch (e) { next(e); }
});

app.post('/api/alumnos', requerirSesion, async (req, res, next) => {
  const { a, e } = validar(req.body);
  if (Object.keys(e).length) return res.status(400).json({ errores: e });
  try {
    const [r] = await pool.query(
      'INSERT INTO alumnos (dni, nombres, correo, celular, curso, estado) VALUES (?,?,?,?,?,?)',
      [a.dni, a.nombres, a.correo, a.celular, a.curso, a.estado]);
    res.status(201).json({ id: r.insertId, ...a });
  } catch (err) { dup(err, res) || next(err); }
});

app.put('/api/alumnos/:id', requerirSesion, async (req, res, next) => {
  const { a, e } = validar(req.body);
  if (Object.keys(e).length) return res.status(400).json({ errores: e });
  try {
    const [r] = await pool.query(
      'UPDATE alumnos SET dni=?, nombres=?, correo=?, celular=?, curso=?, estado=? WHERE id=?',
      [a.dni, a.nombres, a.correo, a.celular, a.curso, a.estado, Number(req.params.id)]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Alumno no encontrado.' });
    res.json({ id: Number(req.params.id), ...a });
  } catch (err) { dup(err, res) || next(err); }
});

app.delete('/api/alumnos/:id', requerirSesion, async (req, res, next) => {
  try {
    const [r] = await pool.query('DELETE FROM alumnos WHERE id = ?', [Number(req.params.id)]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Alumno no encontrado.' });
    res.status(204).end();
  } catch (e) { next(e); }
});

/* ---------- Sitio público ---------- */
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.send('ok'));

app.use((req, res) => res.status(404).send('Página no encontrada'));
app.use((err, req, res, next) => {
  console.error(err);
  if (req.path.startsWith('/api/')) return res.status(500).json({ error: 'Error interno del servidor.' });
  res.status(500).send('Error interno del servidor');
});

init()
  .then(() => app.listen(PORT, '0.0.0.0', () => console.log(`Academia Triunfadores en puerto ${PORT}`)))
  .catch((e) => { console.error('No se pudo conectar a MySQL:', e.message); process.exit(1); });
