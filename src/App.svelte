<script lang="ts">
  import { onMount } from 'svelte'
  import Card, { type Subject } from './lib/Card.svelte'
  import Explorer from './lib/Explorer.svelte'
  import { END, PLAY } from './lib/iso/script'
  import type { World } from './lib/iso/world'
  import { devices, type DeviceId } from './lib/net'

  let canvas: HTMLCanvasElement
  let tag: HTMLElement
  let world = $state.raw<World>()
  let status = $state<'loading' | 'ready' | 'offline' | 'unsupported'>('loading')
  let t = $state(0)
  let over = $state<DeviceId | null>(null)
  let subject = $state.raw<Subject | null>(null)
  const playing = $derived(t > PLAY - 0.15)

  const story = [
    'Un computador de la oficina quiere abrir DEV. El paquete pasa por el switch y llega al router de la empresa.',
    'El router lo envía por el enlace privado, pero la entrada de la nube está cerrada: nadie se ha identificado y el paquete se devuelve.',
    'La persona entra a la VPN con su correo. El mini servidor revisa el correo y lo acepta.',
    'Se tiende un túnel cifrado hasta el router. El paquete viaja cerrado, el router lo abre y ahora la nube lo deja pasar hasta DEV.',
    'Ana y Carlos hacen lo mismo desde sus casas: el túnel cruza internet y llega al mismo router.',
  ]

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
  /** Con mala conexión lo intenta tres veces antes de avisar. */
  async function load() {
    for (let i = 0; ; i++) {
      try { return await import('./lib/iso/world') } catch (e) {
        if (i === 2) throw e
        await wait(1000 * (i + 1))
      }
    }
  }
  let alive = true
  async function start() {
    // Los letreros usan esta letra, pero no vale la pena esperarla para siempre
    const font = Promise.race([document.fonts.load("700 88px 'Archivo Variable'").catch(() => {}), wait(6000)])
    let scene: Awaited<ReturnType<typeof load>>
    try { [scene] = await Promise.all([load(), font]) } catch (e) {
      console.error(e)
      if (alive) status = 'offline'
      return
    }
    if (!alive) return
    try {
      world = new scene.World(canvas, {
        tick: (now) => { const r = Math.round(now * 50) / 50; if (r !== t) t = r },
        tag: (id, x, y) => { over = id; if (id) tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)` },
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

  // La ficha se cierra al seguir bajando o subiendo
  let openedAt = 0
  function show(s: Subject | null) {
    subject = s
    openedAt = scrollY
    world?.pick(s ? ('device' in s ? s.device : 'packet') : null)
  }
  function tap(e: MouseEvent) {
    const what = world?.hit(e.clientX, e.clientY)
    if (!what) return show(null)
    if (what === 'packet') show(world!.trip && { packet: world!.trip })
    else show({ device: what })
  }
</script>

<svelte:window onscroll={() => { over = null; if (subject && Math.abs(scrollY - openedAt) > innerHeight * 0.12) show(null) }} onkeydown={(e) => { if (e.key === 'Escape' && subject) show(null) }} />

<canvas bind:this={canvas} class={{ ready: world }} aria-hidden="true" onclick={tap}></canvas>

<main style:height="calc({END + 1} * 100svh)">
  <div class="hero" style:opacity={Math.max(0, 1 - t / 0.5)}>
    <h1 class="big">Sigue el paquete</h1>
    <p role="status">
      {#if status === 'loading'}<span class="wait">Armando la red</span>
      {:else if status === 'ready'}Desliza y toca lo que quieras abrir
      {:else if status === 'offline'}Se cortó la conexión. <button class="retry" onclick={() => location.reload()}>Intentar de nuevo</button>
      {:else}Tu navegador no pudo mostrar la animación. <a class="retry" href="/red-empresarial.pkt" download>Descargar la red de Packet Tracer</a>{/if}
    </p>
  </div>
  <ol class="sr">{#each story as s (s)}<li>{s}</li>{/each}</ol>
</main>

<span class={['tag', { on: over && !subject }]} bind:this={tag} aria-hidden="true">{over ? devices[over].name : ''}</span>

<Explorer {world} active={playing && !subject} onpick={(device) => show({ device })} />
{#if subject}<Card {subject} onclose={() => show(null)} onpick={(device) => show({ device })} />{/if}

<div class="line" aria-hidden="true" style:scale="{t / END} 1"></div>

<style>
  canvas { position: fixed; inset: 0; width: 100%; height: 100lvh; display: block; opacity: 0; transition: opacity 0.6s; }
  .ready { opacity: 1; }
  main { position: relative; pointer-events: none; }
  .hero { position: fixed; left: clamp(1.25rem, 5vw, 5rem); top: 50%; translate: 0 -50%; max-width: 40vw; }
  h1 { margin: 0; font-size: clamp(3.2rem, 8.2vw, 8.5rem); line-height: 0.88; }
  .hero p { margin: 1.4rem 0 0; text-wrap: balance; font-size: 1.2rem; font-weight: 560; }
  .wait { animation: wait 1.6s ease-in-out infinite; }
  @keyframes wait { 50% { opacity: 0.4; } }
  .retry { font: inherit; font-weight: 700; padding: 0; border: 0; background: none; color: inherit; text-decoration: underline 2px var(--hot); text-underline-offset: 0.2em; cursor: pointer; pointer-events: auto; }
  .tag { position: fixed; z-index: 2; top: 0; left: 0; pointer-events: none; padding: 0.25rem 0.6rem; border-radius: 0.35rem; background: var(--ink); color: var(--paper); font-size: 0.95rem; font-weight: 650; white-space: nowrap; opacity: 0; transition: opacity 0.12s; }
  .tag.on { opacity: 1; }
  .line { position: fixed; z-index: 4; top: 0; left: 0; right: 0; height: 4px; background: var(--hot); transform-origin: 0 0; pointer-events: none; }
  @media (max-aspect-ratio: 9/10) {
    .hero { top: calc(2.6rem + env(safe-area-inset-top)); translate: none; max-width: none; right: 1.25rem; }
    h1 { font-size: clamp(3.4rem, 17.5vw, 8rem); }
    .hero p { margin-top: 1rem; font-size: 1.125rem; }
  }
</style>
