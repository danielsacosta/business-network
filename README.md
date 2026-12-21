# Sigue el paquete

Viaje visual por una red empresarial: un cliente compra en PROD por internet, desarrollo entra a DEV y STAGING por la VPN, y gestión abre la nómina que se guarda en la oficina. La cámara acompaña al paquete por la fibra, el cable submarino y AWS, y se puede abrir para ver sus capas. Hecho con Svelte y Three.js.

Las ciudades son un supuesto (Cali, Medellín, Bogotá) y se cambian en `src/lib/geo.ts`. El trazado del cable es aproximado y las direcciones públicas son rangos de documentación.

```bash
npm install
npm run dev
npm run build
```

- `src/lib/story.ts`: frases, tramos del viaje y reglas de acceso de la prueba final.
- `src/lib/packets.ts`: qué lleva el paquete en cada tramo, con direcciones y tamaños.
- `src/lib/geo.ts`: ciudades, rutas y kilómetros.
- `src/lib/scene/sets.ts`: los escenarios (cliente, mapa, mar, AWS, oficina, casa).
- `src/lib/scene/passage.ts`: los pasos entre lugares (ventana, puerto, pantalla, agua y nubes).
- `src/lib/scene/screens.ts`: lo que se ve en las pantallas, incluido el navegador.
- `src/lib/scene/props.ts`: modelos de los equipos.
- `src/lib/scene/kit.ts`: materiales, luces de los equipos, letreros y pantallas.
- `src/lib/scene/packet.ts`: el paquete, una celda por byte.
- `src/lib/scene/world.ts`: cámara, túneles, permisos y animación ligada al scroll.
- `tools/mapa.mjs`: genera `src/lib/scene/mapa.json` con las costas de Natural Earth.

Se publica en Netlify desde la rama `main`; la configuración está en `netlify.toml`.
