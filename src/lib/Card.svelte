<script module lang="ts">
  import type { DeviceId } from './net'
  import type { Trip } from './packets'
  export type Subject = { device: DeviceId } | { packet: Trip }
</script>

<script lang="ts">
  import { tones } from './iso/tones'
  import { devices } from './net'
  import { layersOf, totalBytes } from './packets'

  let { subject, onclose, onpick }: { subject: Subject; onclose: () => void; onpick: (id: DeviceId) => void } = $props()
  const device = $derived('device' in subject ? devices[subject.device] : null)
  let unlocked = $state(false)
  let focus = $state(0)
  $effect.pre(() => { subject; unlocked = false; focus = 0 })
  const trip = $derived('packet' in subject ? subject.packet : null)
  const layers = $derived(trip ? layersOf({ ...trip, sealed: trip.sealed && !unlocked }) : [])
  const total = $derived(totalBytes(layers))

  // Pila isométrica: la altura de cada capa crece con sus bytes
  const W = 62, H = W / Math.sqrt(3)
  const stack = $derived.by(() => {
    let y = 0
    const rows = [...layers].reverse().map((l, n) => {
      const h = 9 + Math.min(100, l.bytes ?? 40) * 0.42
      const r = { l, h, y, i: layers.length - 1 - n, c: tones[l.tone] }
      y += h + 13
      return r
    })
    return { rows, height: y + H * 2 }
  })
  const pts = (...p: number[][]) => p.map((q) => q.join(',')).join(' ')
</script>

<aside aria-label={device ? device.name : 'Paquete por dentro'}>
  <button class="close" onclick={onclose} aria-label="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
  {#if device}
    <h2 class="big">{device.name.replaceAll('-', '\u2011')}</h2>
    <p class="model">{device.model}</p>
    <p>{device.what}</p>
    <ul>
      {#each device.ports as p (p.name)}
        <li><button onclick={() => p.to && onpick(p.to)}><b>{p.name}</b><span>{p.ip ?? p.note}</span><i>{p.to ? devices[p.to].name : ''}</i></button></li>
      {/each}
    </ul>
  {:else}
    <h2 class="big">{total ? `${total} bytes` : 'Por dentro'}</h2>
    <div class="packet">
      <svg viewBox="-{W + 3} -3 {W * 2 + 6} {stack.height + 6}" aria-hidden="true">
        {#each [...stack.rows].reverse() as { l, h, y, i, c } (l.name)}
          <g class={{ off: focus !== i }} transform="translate({focus === i ? 5 : 0} {y})">
            <polygon points={pts([-W, H], [0, 2 * H], [0, 2 * H + h], [-W, H + h])} fill={c[1]} />
            <polygon points={pts([W, H], [0, 2 * H], [0, 2 * H + h], [W, H + h])} fill={c[2]} />
            <polygon points={pts([0, 0], [W, H], [0, 2 * H], [-W, H])} fill={c[0]} />
          </g>
        {/each}
      </svg>
      <ol>
        {#each stack.rows as { l, i } (l.name)}
          <li class={{ on: focus === i }}><button aria-expanded={focus === i} onclick={() => (focus = i)}><b>{l.name}</b>{#if l.bytes}<span>{l.bytes}</span>{/if}</button></li>
        {/each}
      </ol>
    </div>
    {#if layers[focus]}
      <dl>{#each layers[focus].fields as [k, v] (k)}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}</dl>
      <p>{layers[focus].note}</p>
    {/if}
    {#if trip?.sealed && trip.kind === 'http' && !unlocked}<button class="btn" onclick={() => { unlocked = true; focus = 0 }}>Abrir con la llave</button>{/if}
  {/if}
</aside>

<style>
  aside { position: fixed; z-index: 5; right: clamp(1.25rem, 4vw, 4rem); top: 50%; translate: 0 -50%; width: min(25rem, 38vw); max-height: calc(100svh - 3rem); overflow-y: auto; overscroll-behavior: contain; padding: 1.6rem 1.7rem 1.7rem; background: var(--paper); border: 2px solid var(--ink); border-radius: 0.9rem; box-shadow: 0 7px 0 var(--ink); animation: in 0.35s both; }
  @keyframes in { from { opacity: 0; transform: translateY(1rem); } }
  h2 { margin: 0; padding-right: 2.6rem; font-size: clamp(1.3rem, 1.9vw, 1.7rem); line-height: 1.05; overflow-wrap: anywhere; }
  p { margin: 0.8rem 0 0; text-wrap: pretty; }
  .model { margin-top: 0.25rem; color: var(--soft); font-weight: 560; }
  .close { position: absolute; top: 1rem; right: 1rem; width: 2.75rem; height: 2.75rem; display: grid; place-items: center; border: 0; border-radius: 0.5rem; background: none; color: inherit; cursor: pointer; }
  .close:hover { background: #dfe8ff; }
  .close svg { width: 1.3rem; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; fill: none; }
  ul, ol { list-style: none; margin: 1.1rem 0 0; padding: 0; }
  ul button { display: grid; grid-template-columns: 5rem 1fr; gap: 0 0.6rem; width: 100%; padding: 0.55rem 0.6rem; margin: 0 -0.6rem; box-sizing: content-box; border: 0; border-radius: 0.5rem; background: none; font: inherit; color: inherit; text-align: left; cursor: pointer; }
  ul button:hover { background: #dfe8ff; }
  ul b { font-weight: 700; grid-row: span 2; }
  ul span { font-variant-numeric: tabular-nums; font-weight: 560; }
  i { font-style: normal; font-size: 0.95rem; color: var(--soft); }
  .packet { display: grid; grid-template-columns: 8.2rem 1fr; gap: 1.1rem; align-items: center; margin-top: 1rem; }
  svg { width: 100%; overflow: visible; }
  polygon { stroke: var(--ink); stroke-width: 1.8; stroke-linejoin: round; }
  g { transition: transform 0.25s; }
  ol { margin: 0; }
  ol button { display: flex; justify-content: space-between; gap: 0.5rem; width: 100%; padding: 0.6rem 0.7rem; border: 0; border-radius: 0.5rem; background: none; font: inherit; font-size: 1rem; color: var(--soft); text-align: left; cursor: pointer; font-variant-numeric: tabular-nums; }
  ol button:hover { background: #dfe8ff; }
  ol b { font-weight: 650; }
  .on button { background: var(--ink); color: var(--paper); }
  dl { margin: 1.1rem 0 0; }
  dl div { display: flex; gap: 0.6rem; }
  dt { min-width: 5rem; color: var(--soft); }
  dd { margin: 0; font-weight: 650; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
  .btn { margin-top: 1.2rem; }
  @media (max-aspect-ratio: 9/10) {
    aside { left: 0.75rem; right: 0.75rem; top: auto; bottom: calc(1.1rem + env(safe-area-inset-bottom)); translate: none; width: auto; max-width: 34rem; margin: 0 auto; max-height: 52svh; padding: 1.2rem 1.3rem 1.3rem; }
    h2 { font-size: 1.32rem; }
    .packet { grid-template-columns: 6.6rem 1fr; }
  }
</style>
