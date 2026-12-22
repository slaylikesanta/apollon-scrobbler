<!--
  The owner's settings on one page, in sections with their own anchor (#profil, #lecteurs, #ecoute, #import,
  #instance): profile, theme and language, ListenBrainz players (server address and tokens), a listen by hand,
  Last.fm import and JSON export, sign-up on the instance, sign out.
-->
<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { Field, FieldLabel } from "@ui-sdk/svelte/field";
  import { Input } from "@ui-sdk/svelte/input";
    import { Switch, SwitchThumb } from "@ui-sdk/svelte/switch";
  import { toast } from "@ui-sdk/svelte/toast";
  import { goto, refreshAll } from "$app/navigation";
  import { api, type ApiKey, type InstanceSettings, type Me } from "../../api/index.ts";
  import { authClient } from "../../auth/index.ts";
  import { formatCount, formatDate } from "../../lib/format/index.ts";
  import { Icon, type IconName, PeriodSelect } from "../../ui/kit/index.ts";
  import { isTheme, THEMES } from "../../lib/theme.ts";
  import { themeName, useTheme } from "../theme/index.ts";
  import { settingsPath } from "../paths/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { getLocale, locales, setLocale } from "../../paraglide/runtime.js";
  import { NotALastFmExport, parseLastFmExport } from "../import/index.ts";
  import { validateScrobble, type FieldErrors } from "../scrobble/index.ts";
  import { keyName, keyPreview } from "../tokens/index.ts";
  import Copy from "./Copy.svelte";
  import { serverAddress, splitWhen } from "./model.ts";
  import Row from "./Row.svelte";
  import { collectListens, exportFileName, sendInBatches } from "./transfer.ts";

  interface Props {
    me: Me;
    keys: ApiKey[];
    instance: InstanceSettings | null;
    origin: string;
  }
  let { me, keys, instance, origin }: Props = $props();

  const sections: { id: string; label: string; icon: IconName }[] = $derived([
    { id: "profil", label: m.settings_profile(), icon: "user" },
    { id: "lecteurs", label: m.settings_players(), icon: "devices" },
    { id: "ecoute", label: m.settings_add_listen(), icon: "plus" },
    { id: "import", label: m.settings_import_export(), icon: "transfer" },
    ...(instance ? [{ id: "instance", label: m.settings_instance(), icon: "server" as const }] : []),
  ]);

  // One section at a time, named by the address's #fragment. On a computer the first one shows when
  // none is named; on a phone the list of sections shows instead, and a section opens over it.
  let hash = $state("");
  $effect(() => {
    const read = () => {
      hash = location.hash.slice(1);
      window.scrollTo({ top: 0 });
    };
    hash = location.hash.slice(1);
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  });
  const active = $derived(sections.some((s) => s.id === hash) ? hash : "profil");
  const open = $derived(sections.some((s) => s.id === hash));

  async function save(action: () => Promise<unknown>, done = m.settings_saved()) {
    try {
      await action();
      toast(done);
      await refreshAll();
      return true;
    } catch {
      toast.error(m.setting_failed());
      return false;
    }
  }

  // Tokens: a new key is shown once, then only its start.
  let newKey = $state<string | null>(null);
  async function createToken(event: SubmitEvent) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const name = String(new FormData(form).get("name") ?? "").trim();
    try {
      const created = await api.tokens.create(name);
      newKey = created.key;
      form.reset();
      toast(m.token_created());
      await refreshAll();
    } catch {
      toast.error(m.token_create_failed());
    }
  }

  // A listen by hand.
  let errors = $state<FieldErrors>({});
  async function addListen(event: SubmitEvent) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const f = new FormData(form);
    const text = (k: string) => String(f.get(k) ?? "");
    const check = validateScrobble({
      artist: text("artist"),
      track: text("track"),
      album: text("album"),
      duration: text("duration"),
      ...splitWhen(text("when")),
    });
    if ("errors" in check) {
      errors = check.errors;
      return;
    }
    errors = {};
    const { listen } = check;
    const ok = await save(
      () =>
        api.listens.submit([
          {
            artist: listen.artist,
            track: listen.track,
            album: listen.album,
            durationMs: listen.durationMs,
            listenedAt: listen.listenedAt,
          },
        ]),
      m.manual_added({ track: listen.track }),
    );
    if (ok) form.reset();
  }

  // Import and export.
  let progress = $state<string | null>(null);
  async function importFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    let parsed;
    try {
      parsed = parseLastFmExport(await file.text());
    } catch (e) {
      toast.error(e instanceof NotALastFmExport ? m.import_not_lastfm() : m.import_unreadable());
      return;
    }
    if (parsed.listens.length === 0) {
      toast.error(m.import_nothing());
      return;
    }
    const total = formatCount(parsed.listens.length);
    try {
      const result = await sendInBatches(
        parsed.listens,
        (batch) => api.listens.submit(batch),
        (sent) => (progress = m.import_sending({ sent: formatCount(sent), total })),
      );
      toast(m.import_done({ added: formatCount(result.inserted), skipped: formatCount(result.skipped) }));
      await refreshAll();
    } catch {
      toast.error(m.setting_failed());
    } finally {
      progress = null;
    }
  }

  async function exportAll() {
    try {
      const listens = await collectListens(
        (q) => api.listens.list(me.userName, q),
        (count) => (progress = m.export_progress({ count: formatCount(count) })),
      );
      const blob = new Blob([JSON.stringify(listens, null, 2)], { type: "application/json" });
      const link = Object.assign(document.createElement("a"), {
        href: URL.createObjectURL(blob),
        download: exportFileName(me.userName),
      });
      link.click();
      URL.revokeObjectURL(link.href);
      toast(m.export_done({ count: formatCount(listens.length) }));
    } catch {
      toast.error(m.export_failed());
    } finally {
      progress = null;
    }
  }

  async function signOut() {
    await authClient.signOut();
    await goto("/", { refreshAll: true });
  }

  const theme = useTheme();

  const languageName = (locale: string) => (locale === "fr" ? m.language_fr() : m.language_en());
</script>

<div class={["page", { open }]}>
  <aside class="menu">
    <h1>{m.nav_settings()}</h1>
    <p class="lead num">
      {m.settings_member({ date: formatDate(me.createdAt), count: formatCount(me.listenCount) })}
    </p>
    <nav aria-label={m.nav_settings()}>
      <ul>
        {#each sections as s (s.id)}
          <li>
            <a href="#{s.id}" aria-current={active === s.id ? "page" : undefined}>
              <Icon name={s.icon} size={18} />
              <span>{s.label}</span>
              <span class="go"><Icon name="chevron" size={16} /></span>
            </a>
          </li>
        {/each}
        <li>
          <button type="button" class="signout" onclick={signOut}>
            <Icon name="logout" size={18} />
            <span>{m.signout()}</span>
          </button>
        </li>
      </ul>
    </nav>
  </aside>

  <div class="panel">
  <a class="back" href={settingsPath()}><Icon name="back" size={16} />{m.nav_settings()}</a>
  <section id="profil" hidden={active !== "profil"}>
    <h2>{m.settings_profile()}</h2>
    <Row label={m.private_profile()} help={m.private_help()}>
      <Switch
        aria-label={m.private_profile()}
        checked={me.private}
        onCheckedChange={(next: boolean) => save(() => api.me.update({ private: next }))}
      >
        <SwitchThumb />
      </Switch>
    </Row>
    <Row label={m.theme()} help={m.theme_help()}>
      <PeriodSelect
        label={m.theme()}
        value={theme.current}
        options={THEMES.map((t) => ({ value: t, label: themeName(t) }))}
        onchange={(v) => {
          if (isTheme(v)) theme.choose(v);
        }}
      />
    </Row>
    <Row label={m.language()}>
      <PeriodSelect
        label={m.language()}
        value={getLocale()}
        options={locales.map((l) => ({ value: l, label: languageName(l) }))}
        onchange={(v) => {
          const next = locales.find((l) => l === v);
          if (next && next !== getLocale()) setLocale(next);
        }}
      />
    </Row>
    <Row label={m.settings_account()} help={m.settings_signed_in_as({ name: me.userName })}>
      <span class="value">{me.userName}</span>
    </Row>
  </section>

  <section id="lecteurs" hidden={active !== "lecteurs"}>
    <h2>{m.settings_players()}</h2>
    <Row label={m.settings_server()} help={m.token_paste_help()} stacked>
      <Copy value={serverAddress(origin)} label={m.settings_server()} />
    </Row>
    {#if newKey}
      <Row label={m.settings_new_key()} help={m.settings_key_once()} stacked>
        <Copy value={newKey} label={m.settings_new_key()} />
      </Row>
    {/if}
    <Row label={m.settings_tokens()} stacked>
      <form class="inline" onsubmit={createToken}>
        <Input
          name="name"
          aria-label={m.token_name()}
          placeholder={m.token_name_placeholder()}
          maxlength={32}
        />
        <Button type="submit">{m.token_create()}</Button>
      </form>
    </Row>
    {#if keys.length === 0}
      <p class="empty">{m.settings_no_tokens()}</p>
    {:else}
      <ul class="keys">
        {#each keys as key (key.id)}
          <li>
            <span class="key-text">
              <span class="key-name">{keyName(key)}</span>
              <span class="key-meta num">
                <code>{keyPreview(key)}</code>
                {" · "}{m.key_created({ date: formatDate(Date.parse(key.createdAt) / 1000) })}
                {#if key.lastRequest}{" · "}{m.key_used({ date: formatDate(Date.parse(key.lastRequest) / 1000) })}{/if}
              </span>
            </span>
            <Button
              type="button"
              data-variant="danger"
              onclick={() => save(() => api.tokens.delete(key.id), m.key_revoked())}>{m.key_revoke()}</Button
            >
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <section id="ecoute" hidden={active !== "ecoute"}>
    <h2>{m.settings_add_listen()}</h2>
    <p class="intro">{m.settings_add_listen_help()}</p>
    <form class="listen" onsubmit={addListen} novalidate>
      <Field invalid={errors.artist ? true : undefined}>
        <FieldLabel>{m.field_artist()}</FieldLabel>
        <Input name="artist" autocomplete="off" />
        {#if errors.artist}<span class="field-error">{errors.artist}</span>{/if}
      </Field>
      <Field invalid={errors.track ? true : undefined}>
        <FieldLabel>{m.field_track()}</FieldLabel>
        <Input name="track" autocomplete="off" />
        {#if errors.track}<span class="field-error">{errors.track}</span>{/if}
      </Field>
      <Field>
        <FieldLabel>{m.field_album()}</FieldLabel>
        <Input name="album" autocomplete="off" />
      </Field>
      <Field invalid={errors.duration ? true : undefined}>
        <FieldLabel>{m.field_duration()}</FieldLabel>
        <Input name="duration" inputmode="numeric" placeholder={m.field_duration_placeholder()} />
        {#if errors.duration}<span class="field-error">{errors.duration}</span>{/if}
      </Field>
      <Field invalid={errors.date ? true : undefined}>
        <FieldLabel>{m.manual_when()}</FieldLabel>
        <Input name="when" type="datetime-local" />
        <span class="hint">{errors.date ?? m.manual_when_hint()}</span>
      </Field>
      <div class="submit"><Button type="submit">{m.add_listen_submit()}</Button></div>
    </form>
  </section>

  <section id="import" hidden={active !== "import"}>
    <h2>{m.settings_import_export()}</h2>
    <Row label={m.import_choose()} help={m.import_intro()}>
      <label class="file">
        <input type="file" accept=".csv,text/csv" onchange={importFile} disabled={progress !== null} />
        <span>{m.import_choose_short()}</span>
      </label>
    </Row>
    <Row label={m.export_all({ count: formatCount(me.listenCount) })} help={m.settings_export_help()}>
      <Button type="button" data-variant="quiet" disabled={progress !== null} onclick={exportAll}
        >{m.export_short()}</Button
      >
    </Row>
    {#if progress}<p class="progress num" role="status">{progress}</p>{/if}
  </section>

  {#if instance}
    <section id="instance" hidden={active !== "instance"}>
      <h2>{m.settings_instance()}</h2>
      <Row label={m.signup_open()} help={m.signup_open_help()}>
        <Switch
          aria-label={m.signup_open()}
          checked={instance.signupOpen}
          onCheckedChange={(next: boolean) => save(() => api.instance.update({ signupOpen: next }))}
        >
          <SwitchThumb />
        </Switch>
      </Row>
    </section>
  {/if}
  </div>
</div>

<style>
  /* Phone: the list of sections, or one open section with a way back. Computer: both side by side. */
  .page {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-6);
    padding: var(--space-4) var(--page-x) 64px;
  }
  .page.open .menu,
  .page:not(.open) .panel {
    display: none;
  }
  @media (min-width: 1024px) {
    .page {
      grid-template-columns: 260px minmax(0, 720px);
      gap: 56px;
      align-items: start;
      padding-top: var(--space-5);
    }
    .page.open .menu,
    .page:not(.open) .panel {
      display: grid;
    }
    .menu {
      position: sticky;
      top: 84px;
    }
    .back,
    .go {
      display: none !important;
    }
  }
  .menu {
    display: grid;
    align-content: start;
    gap: 4px;
  }
  h1 {
    font-size: var(--text-page);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }
  .lead {
    margin-bottom: var(--space-4);
    color: var(--muted);
    font-size: var(--text-m);
  }
  nav ul {
    display: grid;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  nav li:last-child {
    margin-top: var(--space-3);
    padding-top: var(--space-3);
    border-top: 1px solid var(--line);
  }
  nav a,
  .signout {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    height: 44px;
    padding: 0 12px;
    border: 0;
    border-radius: var(--radius-m);
    background: none;
    color: var(--muted);
    font: inherit;
    font-size: var(--text-l);
    font-weight: 500;
    text-align: left;
    transition:
      background-color 120ms,
      color 120ms;
  }
  nav a span:not(.go) {
    flex: 1;
  }
  nav a:hover,
  .signout:hover {
    background: var(--chip);
    color: var(--ink);
  }
  nav a[aria-current="page"] {
    background: var(--chip);
    color: var(--ink);
    font-weight: 600;
  }
  .signout {
    color: var(--danger);
  }
  .signout:hover {
    color: var(--danger);
  }
  .go {
    display: flex;
    color: var(--faint);
  }
  /* On a phone the open section is not marked: the list is a plain list. */
  @media (max-width: 1023px) {
    nav a[aria-current="page"] {
      background: none;
      color: var(--muted);
      font-weight: 500;
    }
  }
  .panel {
    display: grid;
    align-content: start;
    gap: var(--space-4);
    min-width: 0;
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    justify-self: start;
    color: var(--muted);
    font-size: var(--text-m);
    font-weight: 600;
  }
  .back:hover {
    color: var(--ink);
  }
  .value {
    color: var(--muted);
    font-size: var(--text-l);
  }
  section {
    display: grid;
  }
  section[hidden] {
    display: none;
  }
  h2 {
    padding-bottom: 12px;
    border-bottom: 1px solid var(--line);
    font-size: var(--text-section);
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .intro,
  .empty {
    padding: 14px 0;
    color: var(--muted);
    font-size: var(--text-m);
  }
  .inline :global([data-slot="button"]) {
    flex: none;
    height: 44px;
  }
  .inline :global([data-slot="input"]) {
    flex: 1;
    min-width: 0;
  }
  .inline {
    display: flex;
    gap: var(--space-2);
    width: 100%;
  }
  .keys {
    padding: 0;
    list-style: none;
  }
  .keys li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 56px;
    border-bottom: 1px solid var(--line-row);
  }
  .key-text {
    display: grid;
    min-width: 0;
  }
  .key-name {
    font-size: var(--text-m);
    font-weight: 600;
  }
  .key-meta {
    overflow: hidden;
    color: var(--muted);
    font-size: var(--text-s);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .key-meta code {
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
  }
  .listen {
    display: grid;
    gap: var(--space-4);
    padding-top: var(--space-2);
  }
  @media (min-width: 700px) {
    .listen {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .hint {
    font-size: var(--text-s);
  }
  .hint {
    color: var(--faint);
  }
  :global([data-slot="field"][data-invalid]) .hint {
    color: var(--danger);
  }
  .submit {
    grid-column: 1 / -1;
  }
  .file {
    position: relative;
    display: inline-flex;
    align-items: center;
    height: 36px;
    padding: 0 18px;
    border-radius: 999px;
    background: var(--chip);
    font-size: var(--text-m);
    font-weight: 600;
    cursor: pointer;
  }
  .file:hover {
    background: var(--chip-hover);
  }
  .file:has(input:focus-visible) {
    outline: 1px solid var(--focus-ring);
    outline-offset: 2px;
  }
  .file:has(input:disabled) {
    background: var(--disabled);
    color: var(--disabled-ink);
  }
  .file input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
  }
  .progress {
    padding-top: var(--space-3);
    color: var(--muted);
    font-size: var(--text-m);
  }
</style>
