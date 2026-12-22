<script lang="ts">
  import { tick } from 'svelte'
  import type { Dest, From, Who } from './packets'
  import { plan, say, type CurveId } from './story'
  import type { World } from './scene/world'

  let { world, active, choosing = $bindable(false) }: { world?: World; active: boolean; choosing?: boolean } = $props()

  type Word = 'who' | 'dest' | 'place' | 'vpn'
  const choices: Record<Word, { name: string; list: [string, string][] }> = {
    who: { name: 'Quién', list: [['cliente', 'un cliente'], ['dev', 'desarrollo'], ['gestion', 'gestión']] },
    dest: { name: 'Qué abre', list: [['prod', 'PROD'], ['stg', 'STAGING'], ['dev', 'DEV'], ['ges', 'la nómina']] },
    place: { name: 'Desde dónde', list: [['oficina', 'la oficina'], ['casa', 'la casa']] },
    vpn: { name: 'VPN', list: [['no', 'sin VPN'], ['si', 'con VPN']] },
  }
  let picked = $state<Record<Word, string>>({ who: 'dev', dest: 'dev', place: 'oficina', vpn: 'no' })
  let menu = $state<Word>()
  let left = $state(0)
  let sending = $state(false)
  let phrase = $state('')
  let result = $state<{ ok: boolean; says: string }>()

  let form: HTMLFormElement
  let list: HTMLElement | undefined = $state()
  const words: Partial<Record<Word, HTMLButtonElement>> = {}

  const client = $derived(picked.who === 'cliente')
  const mail = $derived(!client && picked.vpn === 'si')
  const route = $derived(plan(picked.who as Who, (client ? 'calle' : picked.place) as From, picked.dest as Dest, mail))
  /** La palabra que decidió el resultado. */
  const cause = $derived<Word | undefined>(result && (result.ok || client || mail ? 'dest' : 'vpn'))

  // El paquete espera en su punto de partida, ya armado con lo que se escogió
  $effect(() => {
    const curve: CurveId = client ? 'gCli' : picked.place === 'casa' ? 'gAna' : 'gOfi'
    world?.wait({ curve, trip: route.legs[0].trip, mood: route.legs[0].mood })
  })
  $effect(() => { if (!active) menu = undefined })
  $effect(() => { choosing = !!menu })

  async function toggle(word: Word) {
    if (menu === word) return close()
    menu = word
    await tick()
    // Las opciones salen justo encima de la palabra, sin pasarse del borde
    const el = words[word]!, room = form.clientWidth - list!.offsetWidth
    left = Math.max(0, Math.min(el.offsetLeft, room))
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
    const { ok, says, legs } = route
    close(false)
    result = undefined
    if (!world) { result = { ok, says }; return }
    sending = true
    phrase = ''
    // Si la persona vuelve a subir, el viaje se corta y no hay resultado que contar.
    world.send({ legs, ok }, () => { sending = false; if (active) result = { ok, says } }, (leg) => (phrase = say(leg)))
  }
</script>

<svelte:window onkeydown={keys} onpointerdown={(e) => { if (menu && !form.contains(e.target as Node)) close(false) }} />

{#snippet word(id: Word)}
  <button type="button" bind:this={words[id]} aria-haspopup="menu" aria-expanded={menu === id} aria-label="{choices[id].name}: {choices[id].list.find(([v]) => v === picked[id])![1]}"
    class={['word', { on: menu === id, sealed: id === 'vpn' && mail, ok: cause === id && result?.ok, no: cause === id && !result?.ok }]} onclick={() => toggle(id)}>{choices[id].list.find(([v]) => v === picked[id])![1]}</button>
{/snippet}

{#key phrase}
  <p class={['phrase', 'say', { shown: active && sending }]} aria-live="polite">{phrase}</p>
{/key}

<form bind:this={form} class={{ active: active && !sending, choosing: menu }} inert={!active || sending} onsubmit={(e) => { e.preventDefault(); send() }}>
  <div class="ask">
    <p class={['answer', result && ['phrase', result.ok ? 'ok' : 'no']]} aria-live="polite">{result?.says ?? 'Ahora prueba tú. Toca una palabra para cambiarla.'}</p>
    <div class="line">
    <p class="question">¿Puede {@render word('who')} abrir {@render word('dest')} {#if client}por internet?{:else}desde {@render word('place')}, <span class="tail">{@render word('vpn')}?</span>{/if}</p>
    {#if menu}
      <div class="menu" role="menu" aria-label={choices[menu].name} bind:this={list} style:left="{left}px">
        {#each choices[menu].list as [id, label], i (id)}
          <button type="button" role="menuitemradio" aria-checked={picked[menu] === id} style:--i={choices[menu].list.length - i} onclick={() => pick(id)}>{label}</button>
        {/each}
      </div>
    {/if}
    </div>
  </div>
  <button class="send" type="submit">Envíalo</button>
</form>

<style>
  form, .say { position: fixed; z-index: 3; left: clamp(1.25rem, 5vw, 5rem); right: clamp(1.25rem, 5vw, 5rem); bottom: calc(clamp(2rem, 7vh, 4.5rem) + env(safe-area-inset-bottom)); margin: 0; pointer-events: none; }
  form { display: flex; align-items: flex-end; justify-content: space-between; gap: 1.5rem 3rem; opacity: 0; visibility: hidden; transform: translateY(1rem); transition: opacity 0.5s, transform 0.5s, visibility 0.5s; }
  .active { opacity: 1; visibility: visible; transform: none; }
  .active button { pointer-events: auto; }
  .say { opacity: 0; }
  .shown { animation: say 0.45s both; }
  @keyframes say { from { opacity: 0; transform: translateY(0.5rem); } to { opacity: 1; transform: none; } }

  .ask { min-width: 0; }
  .line { position: relative; }
  .answer { margin: 0 0 0.9rem; font-size: 1.25rem; transition: opacity 0.2s; }
  .answer.phrase { max-width: 22ch; margin-bottom: 1.1rem; font-size: clamp(2rem, 4.4vw, 4.2rem); }
  .question { margin: 0; max-width: 24ch; font-size: clamp(1.75rem, 3.1vw, 3rem); font-weight: 640; font-stretch: 112%; letter-spacing: -0.025em; line-height: 1.32; color: var(--soft); transition: color 0.2s; }
  .tail { white-space: nowrap; }
  .word, .menu button { font: inherit; font-stretch: inherit; letter-spacing: inherit; padding: 0; border: 0; border-radius: 0.15em; background: none; cursor: pointer; color: var(--text); }
  .word { text-decoration: underline 0.07em var(--amber); text-underline-offset: 0.17em; transition: color 0.2s, opacity 0.2s, text-decoration-thickness 0.2s; }
  .word:hover, .word.on { text-decoration-thickness: 0.13em; }
  .word.sealed { color: #a99cff; text-decoration-color: currentColor; }
  .ok, .word.ok { color: #6df0a8; }
  .no, .word.no { color: #ff7a6e; }
  .word.ok, .word.no { text-decoration-color: currentColor; }

  .choosing .answer { opacity: 0; }
  .choosing .question { color: rgb(169 175 184 / 0.4); }
  .choosing .word:not(.on) { opacity: 0.4; }
  .menu { position: absolute; bottom: 100%; margin-bottom: 0.4rem; display: grid; justify-items: start; font-size: clamp(1.75rem, 3.1vw, 3rem); font-weight: 640; font-stretch: 112%; letter-spacing: -0.025em; line-height: 1.2; white-space: nowrap; }
  .menu button { padding: 0.12em 0; color: var(--soft); transition: color 0.15s, translate 0.2s; animation: rise 0.3s calc(var(--i) * 35ms) both; }
  .menu button:hover, .menu button:focus-visible { color: var(--text); translate: 0.2em 0; }
  .menu button[aria-checked='true'] { color: var(--amber); }
  @keyframes rise { from { opacity: 0; transform: translateY(0.6em); } }

  .send { flex: none; font: inherit; font-size: 1.25rem; font-weight: 680; color: #1c1000; background: var(--amber); border: 0; border-radius: 999px; padding: 0.95rem 1.9rem; cursor: pointer; transition: background 0.2s, opacity 0.2s; }
  .send:hover { background: #ffc677; }
  .choosing .send { opacity: 0.25; }
  @media (max-width: 900px) {
    form { flex-direction: column; align-items: flex-start; bottom: calc(1.5rem + env(safe-area-inset-bottom)); }
    .send { padding: 0.8rem 1.7rem; font-size: 1.125rem; }
  }
</style>
