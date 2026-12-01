# Academia Triunfadores · sitio + CRUD de alumnos

Node.js + Express + MySQL (Railway). Mismas variables de conexión que `projectperu`
(`MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`, `MYSQLPASSWORD`, `MYSQLDATABASE`).

- Sitio público: inicio, nosotros, galería, contactos (el formulario guarda en la tabla `datos`).
- Login (`/login.html`) → entra a **/alumnos**, el CRUD protegido.
- Las tablas `academia` (usuarios), `datos` y `alumnos` se crean solas al arrancar.

## Variables en Railway (servicio web → Variables)
| Variable | Valor |
|---|---|
| MYSQLHOST | `${{MySQL.MYSQLHOST}}` |
| MYSQLPORT | `${{MySQL.MYSQLPORT}}` |
| MYSQLUSER | `${{MySQL.MYSQLUSER}}` |
| MYSQLPASSWORD | `${{MySQL.MYSQLPASSWORD}}` |
| MYSQLDATABASE | `${{MySQL.MYSQLDATABASE}}` |
| ADMIN_USER | el usuario que quieras (ej. `admin`) |
| ADMIN_PASSWORD | una clave tuya (por defecto sería `admin123`) |
| SESSION_SECRET | un texto largo cualquiera |

(Si tu base MySQL no se llama `MySQL` en Railway, cambia ese nombre dentro de `${{ }}`.)
Pon `ADMIN_PASSWORD` **antes** del primer despliegue: el administrador se crea solo la primera vez.

## Probar en tu PC
Necesitas MySQL local (XAMPP sirve). Crea una base y ejecuta:
```
set MYSQLDATABASE=academia   (Windows)   /  export MYSQLDATABASE=academia  (Linux/Mac)
npm install
npm start
```
Abre http://localhost:3000

## Cambiar los cursos
`server.js` → constante `CURSOS`.
