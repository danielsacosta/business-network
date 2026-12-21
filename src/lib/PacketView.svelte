<script lang="ts">
  import { onMount } from 'svelte'
  import { layersOf, totalBytes, type Trip } from './packets'
  import { PER_ROW, rowsOf } from './scene/packet'
  import type { World } from './scene/world'

  let { world, trip, onclose }: { world: World; trip: Trip; onclose: () => void } = $props()

  let dialog: HTMLDialogElement
  let slots: HTMLElement[] = $state([])
  let unlocked = $state(false)
  let focus = $state(-1)

  const layers = $derived(layersOf(trip, unlocked))
  const total = $derived(totalBytes(layers))
  // El inicio de sesión sigue cerrado: su contenido no se muestra ni con la llave.
  const canUnlock = $derived(!unlocked && trip.kind === 'http' && layers.some((l) => l.sealed))

  $effect(() => world.setParts(layers))

  onMount(() => {
    dialog.showModal()
    world.open(() => ({ rows: slots.slice(0, layers.length).filter(Boolean), focus }))
    const root = document.documentElement
    root.style.overflow = 'hidden'
    return () => { root.style.overflow = ''; world.close() }
  })

  function unlock() {
    focus = -1
    unlocked = true
  }
</script>

<dialog bind:this={dialog} aria-label="Paquete por dentro" onclose={onclose} onclick={(e) => { if (e.target === dialog) dialog.close() }}>
  <div class="sheet">
    <header>
      <h2>{total ? `${total} bytes` : 'Por dentro'}</h2>
      <button class="close" onclick={() => dialog.close()} aria-label="Cerrar">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
      </button>
    </header>
    <ol>
      {#each layers as l, i (i)}
        <li style:--c={l.color} style:--rows={rowsOf(l)} class={{ dim: focus >= 0 && focus !== i, medium: l.medium }}>
          <button class="row" aria-expanded={focus === i} onclick={() => (focus = focus === i ? -1 : i)}>
            <span class="slot" bind:this={slots[i]}></span>
            <span class="info">
              <span class="name"><strong>{l.name}</strong>{#if l.bytes}<span class="bytes">{l.bytes} bytes</span>{/if}</span>
              {#each l.fields as [k, v] (k)}
                <span class="field"><span>{k}</span> <b>{v}</b></span>
              {/each}
              {#if focus === i}<span class="note">{l.note}</span>{/if}
            </span>
          </button>
        </li>
      {/each}
    </ol>
    <footer>
      {#if canUnlock}<button class="key" onclick={unlock}>Abrir con la llave</button>{/if}
      <p>Cada cuadrito es un byte. Hay {PER_ROW} por fila.</p>
    </footer>
  </div>
</dialog>

<style>
  dialog {
    position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0;
    background: none; color: var(--text); overflow-y: auto; overscroll-behavior: contain; animation: in 0.45s 0.12s both;
    --cell: 15px;
  }
  dialog::backdrop { background: none; }
  @keyframes in { from { opacity: 0 } }
  .sheet { width: min(44rem, 100%); min-height: 100%; margin: 0 auto; padding: 1.5rem 1.5rem calc(1.5rem + env(safe-area-inset-bottom)); display: flex; flex-direction: column; justify-content: center; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 0.75rem; }
  h2 { margin: 0; font-size: clamp(1.7rem, 4vw, 2.6rem); font-weight: 700; font-stretch: 112%; letter-spacing: -0.02em; line-height: 1.05; }
  .close { flex: none; width: 3rem; height: 3rem; border-radius: 50%; border: 0; background: rgb(255 255 255 / 0.1); color: inherit; cursor: pointer; display: grid; place-items: center; }
  .close:hover { background: rgb(255 255 255 / 0.2); }
  .close svg { width: 1.25rem; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; fill: none; }
  ol { list-style: none; margin: 0; padding: 0; }
  li { transition: opacity 0.25s; }
  .dim { opacity: 0.6; }
  .row { display: grid; grid-template-columns: calc(var(--cell) * 11.8) 1fr; gap: clamp(1rem, 4vw, 2.5rem); align-items: center; width: 100%; padding: 0.55rem 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: 10px; }
  .slot { display: block; height: calc(var(--rows) * var(--cell) + var(--cell) * 2.4); }
  .info { display: block; }
  .name { display: flex; align-items: baseline; gap: 0.8rem; font-size: 1.2rem; line-height: 1.3; }
  .name strong { font-weight: 680; color: var(--c); }
  .bytes { font-size: 0.95rem; color: var(--soft); font-variant-numeric: tabular-nums; }
  .field { display: inline-block; margin-right: 1.1rem; color: var(--soft); }
  .field b { font-weight: 560; color: var(--text); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .note { display: block; margin-top: 0.35rem; max-width: 52ch; text-wrap: pretty; }
  footer { margin-top: 1rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1.5rem; }
  .medium { opacity: 0.85; }
  footer p { margin: 0; color: var(--soft); font-size: 0.95rem; }
  .key { font: inherit; font-weight: 650; color: #120d2e; background: #a99cff; border: 0; border-radius: 999px; padding: 0.8rem 1.5rem; cursor: pointer; }
  .key:hover { background: #c3b9ff; }
  @media (max-width: 640px) {
    dialog { --cell: 10.5px; }
    .sheet { padding-inline: 1.25rem; }
    .row { padding: 0.3rem 0; font-size: 0.95rem; }
    .field { display: block; margin: 0; }
  }
</style>
