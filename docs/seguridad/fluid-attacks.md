# Escáneres de Fluid Attacks

Cómo correr los escáneres gratuitos de Fluid Attacks sobre el portal y qué dieron en esta versión. No emiten ninguna
certificación. La revisión manual está en [`owasp-top10.md`](owasp-top10.md).

## Resultados en la versión autoalojada (22 de diciembre de 2026)

| Escáner | Qué revisa | Resultado |
|---|---|---|
| SAST | Código fuente e instalador | **2 hallazgos, severidad baja (0.6)**, aceptados |
| SCA | Dependencias con vulnerabilidades conocidas | **0** en 801 paquetes |
| DAST | Encabezados y respuestas del servidor funcionando | **6, severidad baja**, contra una instancia local sin TLS |
| SS | Secretos en el código | **No se ejecutó.** Se hizo una búsqueda manual: solo contraseñas de prueba y de ejemplo |

Para confirmar que los escáneres sí detectan, se les dio un proyecto con fallas puestas a propósito: el SAST marcó 4 y el
SCA, 5.

Se corrieron antes de los últimos cambios de esa noche: los del instalador (nginx, `crear-base.sh`) y las huellas que se
agregaron a `package-lock.json`, sin cambiar versiones. Conviene repetirlos sobre la entrega final.

### Los hallazgos

| Código | Qué dice | Cant. | Decisión |
|---|---|---|---|
| F120 (SAST) | Las imágenes de `Dockerfile` y `compose.yml` van por etiqueta y no por huella | 2 | **Aceptado**: por etiqueta, `--pull` trae los parches. La guía de instalación anota las huellas probadas |
| F043 (DAST) | Falta `script-src` en la política de contenido | 3 | **Falso positivo**: está en cada página, con la huella de sus scripts. El escáner solo lee el encabezado |
| F372 (DAST) | Contenido sin cifrar | 3 | **Propio de la prueba local**, sin TLS. En el servidor cifra el proxy y no debe aparecer |

La versión Firebase tuvo su propia corrida, el 18 de diciembre de 2026. Esos resultados no se trasladan a esta: cambiaron
el código, las dependencias y el servidor.

## Cómo correrlos

Requieren Docker. Desde la raíz del repositorio; los resultados quedan en `resultados-fluid/`:

```bash
mkdir -p resultados-fluid
docker run --rm --network none -v "$PWD:/repo" -w /repo fluidattacks/sast:latest sast scan /repo/.fluidattacks/sast.yaml
docker run --rm -v "$PWD:/repo" -w /repo fluidattacks/sca:latest sca scan /repo/.fluidattacks/sca.yaml
```

- El SAST funciona sin red. El SCA la necesita: descarga la base pública de vulnerabilidades.
- Salen con código 1 solo si hay algo de severidad alta o crítica. Lo demás queda en el archivo de resultados.
- Córralos sobre una copia sin `pia.env` ni otros archivos con contraseñas.

El **DAST** hace pocas solicitudes, pero son reales. Antes cambie en `.fluidattacks/dast.yaml` los nombres de ejemplo por
los del servidor de **pruebas**, ya con TLS. Contra producción, solo con autorización escrita.

```bash
docker run --rm -v "$PWD:/repo" -w /repo fluidattacks/dast:latest dast scan /repo/.fluidattacks/dast.yaml
```

El de secretos (SS) se usa como acción de GitHub (`fluidattacks/ss-action`) con `.fluidattacks/ss.yaml`. No se ha probado
con esta versión.

Fluid Attacks solo publica la etiqueta `latest`. Estas son las imágenes que se usaron:

| Imagen | Huella |
|---|---|
| `fluidattacks/sast` | `sha256:c47657d6be7b06ed9a6ab8bc2f45f78b836df5e9d437e78e72d05ca52a0d99b4` |
| `fluidattacks/sca` | `sha256:d1ebdee3f439cd5a3aeb3a7fa8befed38e6c54894b64946ccfbdbe7e10119eb1` |
| `fluidattacks/dast` | `sha256:98f8563fbf50e6ee38fc607d0ece159381b2f4c76b328fe4960f9502bb0ed327` |

## Excepciones

Van en `.fluidattacks.yaml`, cada una con su razón. Solo se excluye lo que no se puede corregir en este repositorio.
**Hoy no hay ninguna**: los hallazgos aceptados siguen a la vista. La clave del DAST se escribe en minúsculas (`dast:`);
la documentación de Fluid Attacks la muestra en mayúsculas, pero así el escáner no la lee.

## Qué no ven

Los escáneres gratuitos no entienden permisos, sesiones, la lógica del panel ni la bitácora. Los defectos S-01 a S-08 de
[`owasp-top10.md`](owasp-top10.md) salieron de la revisión manual; ningún escáner los señaló. Si la CNC necesita un
informe de un tercero, debe contratar una prueba de penetración.
