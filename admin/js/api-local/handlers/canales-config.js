// handlers/canales-config.js - Banderas de visibilidad de la página Canales (GET/PUT /api/admin/canales/config).

import { COLLECTIONS, canalesSettingsToDocs, docsToCanalesSettings } from '../../../../js/firebase/model.js';
import { badRequest, result, hasOwn } from '../http.js';
import { listAll, diffDocs, mutate } from '../store.js';

async function readConfig() {
    const docs = await listAll(COLLECTIONS.canalesConfig);
    const cfg = docsToCanalesSettings(docs);
    return { docs, cfg: { ...cfg, updatedAt: cfg.updatedAt || null, updatedBy: cfg.updatedBy || null } };
}

export async function get() {
    const { cfg } = await readConfig();
    return result({ success: true, config: cfg });
}

export async function update(ctx) {
    const body = await ctx.body();
    const hasProt = hasOwn(body, 'showProtocolos');
    const hasDash = hasOwn(body, 'showDashboardCnc');
    if (!hasProt && !hasDash) throw badRequest('Debe indicar al menos una opción de configuración (showProtocolos o showDashboardCnc).');
    if (hasProt && typeof body.showProtocolos !== 'boolean') throw badRequest('El parámetro "showProtocolos" debe ser un valor booleano.');
    if (hasDash && typeof body.showDashboardCnc !== 'boolean') throw badRequest('El parámetro "showDashboardCnc" debe ser un valor booleano.');

    const { docs, cfg: prev } = await readConfig();
    const next = {
        showProtocolos: hasProt ? body.showProtocolos : prev.showProtocolos,
        showDashboardCnc: hasDash ? body.showDashboardCnc : prev.showDashboardCnc,
        updatedAt: new Date().toISOString(),
        updatedBy: ctx.user.email
    };
    const ops = diffDocs({ [COLLECTIONS.canalesConfig]: docs }, canalesSettingsToDocs(next), [COLLECTIONS.canalesConfig]);
    const { publishPending } = await mutate({
        user: ctx.user, ops, bundles: ['canales_settings'],
        audit: {
            action: 'ACTUALIZACIÓN', module: 'canales', target: 'canales_settings (FIREBASE)', recordId: 'config',
            details: `Configuración de visibilidad pública de Canales actualizada (Protocolos: ${next.showProtocolos ? 'Visible' : 'Oculto'}, Dashboard CNC: ${next.showDashboardCnc ? 'Visible' : 'Oculto'})`
        }
    });
    return result({ success: true, config: next }, { publishPending });
}
