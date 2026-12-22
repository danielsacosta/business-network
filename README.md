# Sigue el paquete

Viaje isométrico por una red empresarial hecha en Cisco Packet Tracer. Al bajar, la cámara acompaña al paquete: sale de un computador de la oficina, la nube lo rechaza, la persona entra a la VPN, se tiende el túnel y ahora sí llega a DEV. Ana y Carlos hacen lo mismo desde sus casas. Cualquier equipo se puede tocar para abrirlo y ver sus puertos y direcciones, y el paquete muestra sus capas.

Los equipos, modelos, puertos, direcciones y permisos son los del archivo `public/red-empresarial.pkt`, que también se descarga desde la página y se abre con Cisco Packet Tracer 9.

Hecho con Svelte y Three.js.

```bash
npm install
npm run dev
npm run build
```

- `src/lib/net.ts`: la red de Packet Tracer (equipos, cables, direcciones) y qué responde a cada intento.
- `src/lib/packets.ts`: qué lleva el paquete en cada tramo, con direcciones y tamaños.
- `src/lib/iso/script.ts`: el guion, qué pasa en cada punto del scroll.
- `src/lib/iso/places.ts`: oficina, INTERNET, casas y nube, y por dónde va cada cable.
- `src/lib/iso/props.ts`: modelos de los equipos y los muebles.
- `src/lib/iso/kit.ts`: tinta, contornos, cables, túneles, letreros y pantallas.
- `src/lib/iso/tones.ts`: la paleta.
- `src/lib/iso/world.ts`: cámara, paquetes, prueba libre y toques.

Se publica en Netlify desde la rama `main`; la configuración está en `netlify.toml`.
