// Sesión simple con cookie firmada (HMAC). Sin dependencias extra.
const crypto = require('crypto');
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const DURACION = 8 * 60 * 60 * 1000; // 8 horas

const firmar = (txt) => crypto.createHmac('sha256', SECRET).update(txt).digest('base64url');

function crearCookie(usuario, seguro) {
  const datos = Buffer.from(JSON.stringify({ u: usuario, exp: Date.now() + DURACION })).toString('base64url');
  return `sid=${datos}.${firmar(datos)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DURACION / 1000}${seguro ? '; Secure' : ''}`;
}
const borrarCookie = () => 'sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';

function leerSesion(req) {
  const m = /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie || '');
  if (!m) return null;
  const [datos, firma] = m[1].split('.');
  if (!datos || !firma) return null;
  const esperada = firmar(datos);
  if (firma.length !== esperada.length || !crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))) return null;
  try {
    const s = JSON.parse(Buffer.from(datos, 'base64url').toString());
    return s.exp > Date.now() ? s : null;
  } catch { return null; }
}

function requerirSesion(req, res, next) {
  const s = leerSesion(req);
  if (s) { req.usuario = s.u; return next(); }
  if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Sesión expirada. Vuelve a ingresar.' });
  res.redirect('/login.html');
}

module.exports = { crearCookie, borrarCookie, leerSesion, requerirSesion };
