<script lang="ts">
  import { tick } from 'svelte'
  import type { World } from './iso/world'
  import { ask, devices, type Dest, type DeviceId, type Who } from './net'

  let { world, active, onpick }: { world?: World; active: boolean; onpick: (id: DeviceId) => void } = $props()

  type Word = 'who' | 'dest' | 'vpn'
  const choices: Record<Word, { name: string; list: [string, string][] }> = {
    who: { name: 'Quién', list: [['pc1', 'la oficina'], ['ana', 'Ana'], ['carlos', 'Carlos']] },
    dest: { name: 'Qué abre', list: [['dev', 'DEV'], ['stg', 'STAGING'], ['srv', 'la intranet']] },
    vpn: { name: 'VPN', list: [['no', 'sin VPN'], ['si', 'con VPN']] },
  }
  const host: Record<Dest, string> = { dev: 'dev.empresa.com', stg: 'staging.empresa.com', srv: 'intranet.empresa.com' }
  let picked = $state<Record<Word, string>>({ who: 'pc1', dest: 'dev', vpn: 'no' })
  let menu = $state<Word>()
  let left = $state(0)
  let sending = $state(false)
  let result = $state<ReturnType<typeof ask>>()
  let form: HTMLFormElement
  let list: HTMLElement | undefined = $state()
  const words: Partial<Record<Word, HTMLButtonElement>> = {}
  const name = (w: Word) => choices[w].list.find(([v]) => v === picked[w])![1]

  $effect(() => { if (!active) menu = undefined })

  async function toggle(word: Word) {
    if (menu === word) return close()
    menu = word
    await tick()
    // Las opciones salen justo encima de la palabra, sin pasarse del borde
    const el = words[word]!
    left = Math.max(0, Math.min(el.offsetLeft, form.clientWidth - list!.offsetWidth))
    list!.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true })
  }
  function close(focus = true) {
    if (menu && focus) words[menu]?.focus({ preventScroll: true })
    menu = undefined
  }
  function pick(id: string) {
    picked[menu!] = id
    result = undefined
    close()
  }
  function keys(e: KeyboardEvent) {
    if (!menu) return
    if (e.key === 'Escape') { e.preventDefault(); close() }
    const move = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!move) return
    e.preventDefault()
    const all = [...list!.querySelectorAll('button')], i = all.indexOf(document.activeElement as HTMLButtonElement)
    all[(i + move + all.length) % all.length].focus({ preventScroll: true })
  }
  function send() {
    const a = ask(picked.who as Who, picked.dest as Dest, picked.vpn === 'si')
    close(false)
    result = undefined
    if (!world) { result = a; return }
    sending = true
    world.send(a.path, picked.who as Who, host[picked.dest as Dest], picked.vpn === 'si', a.ok, () => { sending = false; result = a })
  }
</script>

<svelte:window onkeydown={keys} onpointerdown={(e) => { if (menu && !form.contains(e.target as Node)) close(false) }} />

{#snippet word(id: Word)}
  <button type="button" bind:this={words[id]} aria-haspopup="menu" aria-expanded={menu === id} aria-label="{choices[id].name}: {name(id)}"
    class={['word', { on: menu === id, cause: result?.cause === id, bad: result && !result.ok }]} onclick={() => toggle(id)}>{name(id)}</button>
{/snippet}

<form bind:this={form} class={{ active: active && !sending, choosing: menu }} inert={!active || sending} onsubmit={(e) => { e.preventDefault(); send() }}>
  <p class={['answer', { big: result }]} aria-live="polite">{#if result}<svg viewBox="0 0 24 24" class={{ bad: !result.ok }} aria-hidden="true"><path d={result.ok ? 'M5 12.5l4.5 4.5L19 7.5' : 'M7 7l10 10M17 7L7 17'} /></svg>{result.says}{/if}</p>
  <div class="line">
    <p class="question big">¿Puede {@render word('who')} abrir {@render word('dest')} <span class="tail">{@render word('vpn')}?</span></p>
    {#if menu}
      <div class="menu big" role="menu" aria-label={choices[menu].name} bind:this={list} style:left="{left}px">
        {#each choices[menu].list as [id, label] (id)}<button type="button" role="menuitemradio" aria-checked={picked[menu] === id} onclick={() => pick(id)}>{label}</button>{/each}
      </div>
    {/if}
  </div>
  <div class="acts">
    <button class="btn hot" type="submit">Envíalo</button>
    <a class="btn" href="/red-empresarial.pkt" download="Red empresarial.pkt">Descargar la red de Packet Tracer</a>
  </div>
  <!-- Para quien usa teclado: los mismos equipos que se pueden tocar en la escena -->
  <div class="keys">{#each Object.entries(devices) as [id, d] (id)}<button type="button" onclick={() => onpick(id as DeviceId)}>{d.name}</button>{/each}</div>
</form>

<style>
  form { position: fixed; z-index: 3; left: clamp(1.25rem, 4vw, 4rem); bottom: calc(clamp(1.5rem, 5vh, 3rem) + env(safe-area-inset-bottom)); max-width: min(38rem, 41vw); opacity: 0; visibility: hidden; transform: translateY(1rem); transition: opacity 0.4s, transform 0.4s, visibility 0.4s; pointer-events: none; }
  .active { opacity: 1; visibility: visible; transform: none; }
  .active :is(button, a) { pointer-events: auto; }
  p { margin: 0; }
  .answer.big { display: flex; align-items: center; gap: 0.7rem; margin-bottom: 0.9rem; font-size: clamp(1.35rem, 2.2vw, 1.9rem); letter-spacing: -0.02em; }
  .answer svg { flex: none; width: 2.1em; padding: 0.3em; border: 2px solid var(--ink); border-radius: 0.35em; background: var(--blue); stroke: #fff; stroke-width: 3.6; fill: none; stroke-linecap: round; stroke-linejoin: round; }
  .answer svg.bad { background: var(--hot); stroke: var(--ink); }
  .line { position: relative; }
  .question, .menu { font-size: clamp(1.4rem, 3vw, 3rem); line-height: 1.22; }
  .tail { white-space: nowrap; }
  .word, .menu button { font: inherit; font-stretch: inherit; letter-spacing: inherit; padding: 0; border: 0; border-radius: 0.12em; background: none; color: inherit; cursor: pointer; }
  .word { text-decoration: underline 0.09em var(--hot); text-underline-offset: 0.16em; transition: opacity 0.2s, text-decoration-thickness 0.2s; }
  .word:hover, .word.on { text-decoration-thickness: 0.17em; }
  .word.cause { background: var(--blue); color: #fff; padding: 0 0.16em; margin: 0 -0.04em; text-decoration: none; }
  .word.cause.bad { background: var(--hot); color: var(--ink); }
  .choosing .question { color: rgb(10 18 48 / 0.35); }
  .choosing .word:not(.on) { opacity: 0.4; }
  .choosing .word.on { color: var(--ink); }
  .choosing .answer { visibility: hidden; }
  .menu { position: absolute; z-index: 1; bottom: calc(100% + 0.5rem); display: grid; padding: 0.3rem; background: var(--paper); border: 2px solid var(--ink); border-radius: 0.7rem; box-shadow: 0 5px 0 var(--ink); white-space: nowrap; animation: rise 0.22s both; }
  .menu button { padding: 0.08em 0.4em; text-align: left; }
  .menu button:hover, .menu button:focus-visible { background: #dfe8ff; outline: 0; }
  .menu button[aria-checked='true'] { background: var(--ink); color: var(--paper); }
  @keyframes rise { from { opacity: 0; transform: translateY(0.5rem); } }
  .acts { display: flex; flex-wrap: wrap; gap: 0.9rem; margin-top: 1.4rem; }
  .keys { display: flex; flex-wrap: wrap; gap: 0.4rem; position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; }
  .keys:focus-within { position: static; clip-path: none; width: auto; height: auto; overflow: visible; margin-top: 1rem; }
  .keys button { font: inherit; font-size: 0.95rem; padding: 0.3rem 0.6rem; border: 2px solid var(--ink); border-radius: 0.4rem; background: var(--paper); color: inherit; }
  @media (max-height: 30rem) and (min-aspect-ratio: 9/10) {
    form { max-width: 43vw; bottom: 1rem; }
    .acts { gap: 0.5rem; margin-top: 0.8rem; }
    .btn { padding: 0.5rem 0.7rem; font-size: 0.82rem; }
  }
  @media (max-aspect-ratio: 9/10) {
    form { right: 1.25rem; max-width: none; bottom: calc(1.4rem + env(safe-area-inset-bottom)); }
    .question, .menu { font-size: clamp(1.7rem, 5vw, 2.8rem); }
    .acts { gap: 0.7rem; margin-top: 1.1rem; }
    .btn { padding: 0.75rem 1rem; font-size: 1rem; }
  }
</style>
