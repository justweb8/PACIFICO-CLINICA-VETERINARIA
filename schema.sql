-- Base de datos del panel (Cloudflare D1). Se aplica con:
--   npx wrangler d1 execute vetcan --local --file=schema.sql    (en tu PC)
--   npx wrangler d1 execute vetcan --remote --file=schema.sql   (en Cloudflare)

-- Contenido publicado (una sola fila).
CREATE TABLE IF NOT EXISTS contenido (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  datos TEXT NOT NULL,
  version INTEGER NOT NULL,
  actualizado TEXT NOT NULL
);

-- Copia de cada versión guardada, para poder volver atrás.
CREATE TABLE IF NOT EXISTS versiones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL,
  datos TEXT NOT NULL,
  creado TEXT NOT NULL,
  autor TEXT
);

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  hash TEXT NOT NULL,
  sal TEXT NOT NULL,
  creado TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sesiones (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL,
  expira INTEGER NOT NULL
);

-- Límite de intentos (login, activación, reclamos).
CREATE TABLE IF NOT EXISTS intentos (
  clave TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  hasta INTEGER NOT NULL
);

-- Libro de Reclamaciones.
CREATE TABLE IF NOT EXISTS reclamos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL,
  datos TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente',
  respuesta TEXT,
  creado TEXT NOT NULL,
  respondido TEXT
);
