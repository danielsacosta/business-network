<script lang="ts">
  import { destName, whoName, type Dest, type From, type Who } from './packets'
  import { plan } from './story'
  import type { World } from './scene/world'

  let { world, active }: { world?: World; active: boolean } = $props()
  let who = $state<Who>('dev')
  let place = $state<Exclude<From, 'calle'>>('oficina')
  let dest = $state<Dest>('dev')
  let mail = $state(false)
  let sending = $state(false)
  let result = $state<{ ok: boolean; says: string }>()
  const client = $derived(who === 'cliente')
  const clear = () => (result = undefined)

  function send() {
    const route = plan(who, client ? 'calle' : place, dest, !client && mail)
    result = undefined
    if (!world) { result = route; return }
    sending = true
    // Si la persona vuelve a subir, el viaje se corta y no hay resultado que contar.
    world.send(route, () => { sending = false; if (active) result = route })
  }
</script>

{#snippet options(name: string, legend: string, list: [string, string][], value: string, set: (v: string) => void, off = false)}
  <fieldset disabled={off}>
    <legend>{legend}</legend>
    {#each list as [id, label] (id)}
      <label><input type="radio" {name} value={id} checked={value === id && !off} onchange={() => { set(id); clear() }} /><span>{label}</span></label>
    {/each}
  </fieldset>
{/snippet}

<form class={{ active, sending }} inert={!active} onsubmit={(e) => { e.preventDefault(); send() }}>
  <p class={['result', result && (result.ok ? 'ok' : 'no')]} aria-live="polite">{result?.says ?? (sending ? '' : 'Ahora prueba tú')}</p>
  <div class="bar">
    {@render options('who', 'Quién', Object.entries(whoName), who, (v) => (who = v as Who))}
    {@render options('place', 'Desde', [['oficina', 'Oficina'], ['casa', 'Casa']], place, (v) => (place = v as typeof place), client)}
    {@render options('dest', 'Va a', Object.entries(destName), dest, (v) => (dest = v as Dest))}
    <label class={['vpn', { off: client }]}>
      <input type="checkbox" role="switch" bind:checked={() => mail && !client, (v) => { mail = v; clear() }} disabled={client} />
      <span class="track" aria-hidden="true"></span>VPN con correo
    </label>
    <button type="submit" disabled={sending}>Enviar</button>
  </div>
</form>

<style>
  form { position: fixed; z-index: 3; left: 50%; bottom: calc(1.5rem + env(safe-area-inset-bottom)); translate: -50% 0; width: max-content; max-width: calc(100% - 2rem); opacity: 0; transform: translateY(1rem); transition: opacity 0.5s, transform 0.5s; pointer-events: none; }
  .active { opacity: 1; transform: none; pointer-events: auto; }
  .result { margin: 0 0 1rem; text-align: center; font-size: clamp(1.6rem, 4vw, 3rem); font-weight: 720; font-stretch: 112%; letter-spacing: -0.02em; line-height: 1.1; min-height: 1.1em; text-wrap: balance; text-shadow: 0 0 30px #07090d, 0 0 10px #07090d; }
  .ok { color: #6df0a8; }
  .no { color: #ff7a6e; }
  .bar { display: grid; grid-template-columns: auto auto auto; align-items: center; gap: 0.4rem 1.75rem; padding: 0.8rem 0.9rem 0.8rem 1.5rem; border-radius: 1.9rem; background: #151a21; transition: opacity 0.3s; }
  .sending { pointer-events: none; }
  .sending .bar { opacity: 0; }
  fieldset { display: flex; align-items: center; border: 0; margin: 0; padding: 0; min-width: 0; transition: opacity 0.2s; }
  fieldset:disabled, .off { opacity: 0.35; }
  fieldset:disabled label, .off { cursor: default; }
  fieldset:nth-of-type(3) { grid-column: 1; }
  legend { float: left; padding: 0; margin-right: 0.5rem; width: 3.6rem; color: var(--soft); }
  label { position: relative; cursor: pointer; }
  input { position: absolute; opacity: 0; inset: 0; margin: 0; }
  fieldset span { display: block; padding: 0.65rem 0.95rem; border-radius: 999px; font-weight: 560; }
  fieldset:enabled label:hover span { background: rgb(255 255 255 / 0.07); }
  input:checked + span, fieldset:enabled label:hover input:checked + span { background: var(--text); color: #0c0f14; }
  input:focus-visible + span { outline: 3px solid var(--amber); outline-offset: 2px; }
  .vpn { display: flex; align-items: center; gap: 0.6rem; min-height: 3rem; font-weight: 560; white-space: nowrap; }
  .track, input:checked + .track { flex: none; width: 3rem; height: 1.75rem; border-radius: 1rem; background: #4a535f; position: relative; transition: background 0.2s; }
  input:checked + .track { background: #8b7bff; }
  .track::after { content: ''; position: absolute; inset: 3px auto 3px 3px; aspect-ratio: 1; border-radius: 50%; background: #fff; transition: transform 0.2s; }
  input:checked + .track::after { transform: translateX(1.25rem); }
  button { grid-column: 3; grid-row: 1 / 3; font: inherit; font-weight: 680; color: #1c1000; background: var(--amber); border: 0; border-radius: 999px; padding: 1.1rem 1.9rem; cursor: pointer; }
  button:hover { background: #ffc677; }
  @media (max-width: 900px) {
    form { width: calc(100% - 1.5rem); max-width: 30rem; bottom: calc(0.75rem + env(safe-area-inset-bottom)); }
    .result { margin-bottom: 0.7rem; }
    .bar { grid-template-columns: 1fr auto; gap: 0.25rem 0.75rem; border-radius: 1.6rem; padding: 0.8rem; }
    fieldset, fieldset:nth-of-type(3) { grid-column: 1 / -1; }
    legend { width: 3.4rem; margin: 0; font-size: 0.95rem; }
    fieldset label { flex: auto; text-align: center; }
    fieldset span { padding: 0.62rem 0.45rem; font-size: 0.95rem; }
    .vpn { padding-left: 0.2rem; }
    button { grid-column: 2; grid-row: auto; padding: 0.9rem 1.8rem; }
  }
</style>
