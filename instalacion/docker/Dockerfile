# Imagen del servidor PIA. No compila nada: copia los sitios y el servidor ya compilados que trae la entrega
# (dist/publico, dist-admin y dist-servidor), que solo necesitan Node.js 22.
#
# Se construye desde la raíz de la entrega: docker compose -f instalacion/docker/compose.yml build
FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /opt/pia

# Cuenta propia, sin contraseña ni intérprete de comandos. El número es fijo para poder dar permisos sobre las
# carpetas del equipo anfitrión.
RUN groupadd --gid 10001 pia && useradd --uid 10001 --gid pia --no-create-home --shell /usr/sbin/nologin pia

# Los archivos quedan de root: el proceso no puede modificar su propio programa.
COPY dist/publico ./dist/publico
COPY dist-admin ./dist-admin
COPY dist-servidor ./dist-servidor
COPY --chmod=0755 instalacion/docker/comando.sh /usr/local/bin/pia-comando

USER pia
EXPOSE 8080 8081

# El servidor responde y llega a su base (la imagen no trae curl).
HEALTHCHECK --interval=30s --timeout=6s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8080/api/salud').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", "--env-file=/etc/pia/pia.env", "dist-servidor/servidor.mjs"]
