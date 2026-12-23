-- Grupos de permisos del PIA. Lo corre TI UNA vez por servidor PostgreSQL, con una cuenta que pueda
-- crear roles (p. ej. postgres). Se puede repetir sin daño. Los permisos de cada grupo los da la
-- migración 001; aquí solo se crean los grupos.
--
--   psql -U postgres -f roles.sql
--
-- Después, TI crea la base y las tres cuentas de conexión (nombres sugeridos; en psql, `\password <cuenta>`
-- pide la contraseña sin dejarla en el historial):
--
--   CREATE ROLE pia_dueno LOGIN;                                 -- PIA_BD_MIGRACIONES_URL
--   CREATE ROLE pia_publico LOGIN IN ROLE pia_lectura_publica;   -- PIA_BD_PUBLICO_URL
--   CREATE ROLE pia_admin LOGIN IN ROLE pia_panel;               -- PIA_BD_ADMIN_URL
--   CREATE DATABASE pia OWNER pia_dueno ENCODING 'UTF8' TEMPLATE template0;
--   REVOKE CONNECT, TEMPORARY ON DATABASE pia FROM PUBLIC;
--   GRANT CONNECT ON DATABASE pia TO pia_lectura_publica, pia_panel;
--
-- pia_publico y pia_admin NO deben ser superusuarios ni dueños de la base: la bitácora solo es inalterable
-- para una cuenta que no sea dueña de las tablas.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pia_lectura_publica') THEN
    CREATE ROLE pia_lectura_publica NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pia_panel') THEN
    CREATE ROLE pia_panel NOLOGIN;
  END IF;
END
$$;

COMMENT ON ROLE pia_lectura_publica IS 'PIA: servidor público (paquetes publicados, consulta de placas y registro de visitas)';
COMMENT ON ROLE pia_panel IS 'PIA: servidor del panel de administración';
