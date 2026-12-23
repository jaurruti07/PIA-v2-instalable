import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type pg from 'pg';
import { cuentasConPermisosDeMas } from '../../src/bd/permisos';
import { baseMigrada, baseVacia, poolDeGrupo } from './base-pruebas';

describe('cuentas de la base al arrancar', () => {
  let bd: pg.Pool;
  let publico: pg.Pool;
  let panel: pg.Pool;
  before(async () => {
    bd = await baseMigrada();
    publico = poolDeGrupo('pia_lectura_publica');
    panel = poolDeGrupo('pia_panel');
  });
  after(async () => { await Promise.all([publico.end(), panel.end()]); await bd.end(); });

  it('con las cuentas previstas no hay nada que señalar', async () => {
    assert.deepEqual(await cuentasConPermisosDeMas({ PIA_BD_PUBLICO_URL: publico, PIA_BD_ADMIN_URL: panel }), []);
  });

  it('señala al dueño de la base, y a la cuenta del panel puesta en el sitio público', async () => {
    assert.deepEqual(await cuentasConPermisosDeMas({ PIA_BD_PUBLICO_URL: bd, PIA_BD_ADMIN_URL: bd }), ['PIA_BD_PUBLICO_URL', 'PIA_BD_ADMIN_URL']);
    assert.deepEqual(await cuentasConPermisosDeMas({ PIA_BD_PUBLICO_URL: panel, PIA_BD_ADMIN_URL: panel }), ['PIA_BD_PUBLICO_URL']);
  });

  it('basta un permiso agregado a mano', async () => {
    await bd.query('GRANT DELETE ON pia_audit_logs TO pia_panel');
    assert.deepEqual(await cuentasConPermisosDeMas({ PIA_BD_PUBLICO_URL: publico, PIA_BD_ADMIN_URL: panel }), ['PIA_BD_ADMIN_URL']);
    await bd.query('REVOKE DELETE ON pia_audit_logs FROM pia_panel');
  });

  it('sin migrar, lanza', async () => {
    const vacia = await baseVacia();
    await assert.rejects(cuentasConPermisosDeMas({ PIA_BD_PUBLICO_URL: vacia, PIA_BD_ADMIN_URL: vacia }));
    await vacia.end();
  });
});
