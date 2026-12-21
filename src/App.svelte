<script lang="ts">
  import { onMount } from 'svelte'
  import Explorer from './lib/Explorer.svelte'
  import PacketView from './lib/PacketView.svelte'
  import { spots } from './lib/geo'
  import type { Trip } from './lib/packets'
  import type { Hud, World } from './lib/scene/world'
  import { END, PLAY, captions } from './lib/story'

  let canvas: HTMLCanvasElement
  let pin: HTMLButtonElement
  let world = $state.raw<World>()
  let status = $state<'loading' | 'ready' | 'offline' | 'unsupported'>('loading')
  let t = $state(0)
  let open = $state.raw<Trip | null>(null)
  let tried = $state(false)

  let hud = $state.raw<Hud | null>(null)

  const places: { role?: string; name: string; at: [number, number]; el?: HTMLElement }[] = $state([
    { role: 'Oficina', name: 'Bogotá', at: spots.bogota },
    { role: 'Casa de Ana', name: 'Medellín', at: spots.medellin },
    { role: 'Cliente', name: 'Cali', at: spots.cali },
    { name: 'Cartagena', at: spots.cartagena },
    { name: 'Florida', at: spots.florida },
    { role: 'AWS', name: 'Virginia', at: spots.virginia },
  ])
  const number = (n: number, digits = 0) => n.toLocaleString('es-CO', { maximumFractionDigits: digits, minimumFractionDigits: digits })

  const show = (from: number, to: number) => Math.min(1, Math.max(0, Math.min((t - from) / 0.18, (to - t) / 0.18)))
  const playing = $derived(t > PLAY - 0.12)

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  /** Con mala conexión lo intenta tres veces antes de avisar. */
  async function load() {
    for (let i = 0; ; i++) {
      try { return await import('./lib/scene/world') } catch (e) {
        if (i === 2) throw e
        await wait(1000 * (i + 1))
      }
    }
  }

  let alive = true
  async function start() {
    // Los letreros usan esta letra, pero no vale la pena esperarla para siempre
    const font = Promise.race([document.fonts.load("650 84px 'Archivo Variable'").catch(() => {}), wait(6000)])
    let scene: Awaited<ReturnType<typeof load>>
    try { [scene] = await Promise.all([load(), font]) } catch (e) {
      console.error(e)
      if (alive) status = 'offline'
      return
    }
    if (!alive) return
    try {
      world = new scene.World(canvas, {
        pin,
        labels: places.map((p) => ({ el: p.el!, at: p.at })),
        tick: (now, h) => { const r = Math.round(now * 100) / 100; if (r !== t) t = r; if (h || hud) hud = h },
      })
      status = 'ready'
    } catch (e) {
      console.error(e)
      status = 'unsupported'
    }
  }

  onMount(() => {
    start()
    return () => { alive = false; world?.destroy() }
  })

  function openPacket() {
    if (!world?.trip) return
    tried = true
    open = world.trip
  }
</script>

<canvas bind:this={canvas} aria-hidden="true" class={{ ready: world }}></canvas>
<div class="shade" aria-hidden="true" style:opacity={open || playing ? 0 : 1}></div>

<main style:height="calc({END + 1} * 100svh)">
  <div class={['words', { hidden: open }]}>
    <div class="hero" style:opacity={Math.max(0, 1 - t / 0.55)}>
      <h1>Sigue el paquete</h1>
      <p role="status">
        {#if status === 'loading'}<span class="wait">Preparando el viaje</span>
        {:else if status === 'ready'}Desliza para viajar con él
        {:else if status === 'offline'}Se cortó la conexión. <button class="retry" onclick={() => location.reload()}>Intentar de nuevo</button>
        {:else}Tu navegador no pudo mostrar la animación en 3D.{/if}
      </p>
    </div>
    {#each captions as c (c.from)}
      <p class="caption" style:opacity={show(c.from, c.to)}>{c.text}</p>
    {/each}
  </div>
</main>

<div class="places" aria-hidden="true">
  {#each places as p (p.name)}<span bind:this={p.el}>{#if p.role}<b>{p.role}</b>{/if}{p.name}</span>{/each}
</div>

<p class={['hud', { on: hud && !open }]} aria-hidden="true">
  <b>{number(hud ? Math.round(hud.km / 10) * 10 : 0)} km</b>
  <span>{number(hud?.ms ?? 0, 1)} ms a la velocidad de la luz en fibra</span>
</p>

<button class={['pin', { tried }]} bind:this={pin} tabindex="-1" data-on="0" onclick={openPacket} aria-label="Abrir el paquete">
  <span>Ábrelo</span>
</button>

<Explorer {world} active={playing && !open} />

{#if open && world}
  <PacketView {world} trip={open} onclose={() => (open = null)} />
{/if}

<div class="line" aria-hidden="true" style:scale="{t / END} 1"></div>

<style>
  canvas { position: fixed; inset: 0; width: 100%; height: 100lvh; display: block; opacity: 0; transition: opacity 1.2s; }
  .ready { opacity: 1; }
  .shade { position: fixed; inset: auto 0 0; height: 45lvh; pointer-events: none; transition: opacity 0.4s; background: radial-gradient(120% 130% at 0 100%, rgb(7 9 13 / 0.88), transparent 70%); }
  main { position: relative; pointer-events: none; }
  .words { position: fixed; inset: 0; transition: opacity 0.3s; }
  .hidden { opacity: 0; }
  .hero, .caption { position: absolute; left: clamp(1.25rem, 5vw, 5rem); right: clamp(1.25rem, 5vw, 5rem); bottom: calc(clamp(2rem, 7vh, 4.5rem) + env(safe-area-inset-bottom)); margin: 0; }
  h1 { margin: 0; font-size: clamp(3.4rem, 11.5vw, 11rem); font-weight: 760; font-stretch: 118%; letter-spacing: -0.045em; line-height: 0.9; text-wrap: balance; }
  .hero p { margin: 1.2rem 0 0; font-size: 1.25rem; }
  .wait { animation: wait 1.8s ease-in-out infinite; }
  @keyframes wait { 50% { opacity: 0.45; } }
  .retry { font: inherit; font-weight: 650; padding: 0; border: 0; background: none; color: var(--amber); text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; pointer-events: auto; }
  .caption { max-width: 18ch; font-size: clamp(2rem, 4.4vw, 4.2rem); font-weight: 700; font-stretch: 112%; letter-spacing: -0.03em; line-height: 1; text-wrap: balance; }

  .hud { position: fixed; z-index: 1; margin: 0; right: clamp(1.25rem, 5vw, 5rem); bottom: calc(clamp(2rem, 7vh, 4.5rem) + env(safe-area-inset-bottom)); text-align: right; opacity: 0; transition: opacity 0.35s; pointer-events: none; font-variant-numeric: tabular-nums; }
  .hud.on { opacity: 1; }
  .hud b { display: block; font-size: clamp(1.7rem, 3vw, 2.9rem); font-weight: 700; font-stretch: 112%; letter-spacing: -0.02em; line-height: 1.1; }
  .hud b, .hud span { text-shadow: 0 0 14px #07090d, 0 0 5px #07090d; }
  .hud span { color: var(--text); }
  @media (max-width: 900px) { .hud { right: auto; left: 1.25rem; top: calc(1.4rem + env(safe-area-inset-top)); bottom: auto; text-align: left; } }
  .places b { display: block; font-weight: 700; font-size: 1.1em; }
  .places span { text-align: center; line-height: 1.2; position: fixed; top: 0; left: 0; opacity: 0; pointer-events: none; font-weight: 620; white-space: nowrap; text-shadow: 0 0 12px #07090d, 0 0 4px #07090d; }

  .pin { position: fixed; z-index: 2; top: 0; left: 0; width: var(--d, 64px); height: var(--d, 64px); padding: 0; border: 0; border-radius: 50%; background: none; color: var(--text); font: inherit; cursor: pointer; opacity: 0; visibility: hidden; transition: opacity 0.25s, visibility 0.25s; }
  .pin:global([data-on='1']) { opacity: 1; visibility: visible; }
  .pin::before { content: ''; position: absolute; inset: 0; border-radius: 50%; border: 2px solid rgb(255 255 255 / 0.75); transition: scale 0.2s, border-color 0.2s; }
  .pin:hover::before { scale: 1.08; border-color: #fff; }
  .pin:not(.tried)::before { animation: beat 1.6s ease-in-out infinite; }
  @keyframes beat { 50% { scale: 1.12; } }
  .pin span { position: absolute; left: 50%; bottom: calc(100% + 0.5rem); translate: -50% 0; font-weight: 650; padding: 0.3rem 0.8rem; border-radius: 999px; background: var(--text); color: #0c0f14; }
  .tried span { display: none; }
  .line { position: fixed; z-index: 2; top: 0; left: 0; right: 0; height: 3px; background: var(--amber); transform-origin: 0 0; }
</style>
