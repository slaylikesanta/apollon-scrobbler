<!--
  The owner's settings on one page, opening with a sentence (since when, how many listens), in sections with their own anchor (#profile, #players, #listen, #import,
  #instance): profile and language, ListenBrainz players (server address and tokens), a listen by hand,
  Last.fm import and JSON export, sign-up on the instance, sign out.
-->
<script lang="ts">
  import { Button, Switch, TextField } from "material/svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { goto, refreshAll } from "$app/navigation";
  import { api, type ApiKey, type InstanceSettings, type Me } from "../../api/index.ts";
  import { authClient } from "../../auth/index.ts";
  import { formatCount, formatDate } from "../../lib/format/index.ts";
  import { Choice, Icon, type IconName, LinkButton, PageHead } from "../../ui/kit/index.ts";
  import { toast } from "../../ui/snackbar/index.ts";
  import { settingsPath } from "../paths/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { getLocale, locales, setLocale } from "../../paraglide/runtime.js";
  import { NotALastFmExport, parseLastFmExport } from "../import/index.ts";
  import { validateScrobble, type FieldErrors } from "../scrobble/index.ts";
  import { keyName, keyPreview } from "../tokens/index.ts";
  import Copy from "./Copy.svelte";
  import { serverAddress, settingsStatement, splitWhen } from "./model.ts";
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
    { id: "profile", label: m.settings_profile(), icon: "user" },
    { id: "players", label: m.settings_players(), icon: "devices" },
    { id: "listen", label: m.settings_add_listen(), icon: "add" },
    { id: "import", label: m.settings_import_export(), icon: "transfer" },
    ...(instance ? [{ id: "instance", label: m.settings_instance(), icon: "server" as const }] : []),
  ]);

  // One section at a time, named by the address's #fragment. On a wide window the first one shows when
  // none is named; on a compact one the list of sections shows instead, and a section replaces it.
  /** The anchors' former French names still open their section. */
  const FORMER: Record<string, string> = { profil: "profile", lecteurs: "players", ecoute: "listen" };
  const anchor = () => {
    const name = location.hash.slice(1);
    return FORMER[name] ?? name;
  };
  let hash = $state("");
  $effect(() => {
    const read = () => {
      hash = anchor();
      window.scrollTo({ top: 0 });
    };
    hash = anchor();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  });
  const active = $derived(sections.some((s) => s.id === hash) ? hash : "profile");
  const open = $derived(sections.some((s) => s.id === hash));
  // The list marks the open section where it shows beside it.
  const beside = new MediaQuery("min-width: 840px");
  const chosen = $derived(open || beside.current ? active : null);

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
  let picker: HTMLInputElement | undefined = $state();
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
        (q) => api.listens.list(me.userName, { ...q, includeHidden: true }),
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


  const languageName = (locale: string) => (locale === "fr" ? m.language_fr() : m.language_en());
</script>

<div class={["page", { open }]}>
  <div class="intro"><PageHead statement={settingsStatement(me)} /></div>

  <nav class="mtrl-list mtrl-list--segmented mtrl-list--tone-surface-container" aria-label={m.nav_settings()}>
    <ul class="mtrl-list__content">
      {#each sections as s (s.id)}
        <li class={["mtrl-list__item mtrl-list__item--one-line", { "mtrl-list__item--selected": chosen === s.id }]}>
          <a class="mtrl-list__action" href="#{s.id}" aria-labelledby="menu-{s.id}" aria-current={chosen === s.id ? "page" : undefined}></a>
          <span class="mtrl-list__leading mtrl-list__leading--icon"><Icon name={s.icon} /></span>
          <span class="mtrl-list__text"><span class="mtrl-list__headline" id="menu-{s.id}">{s.label}</span></span>
        </li>
      {/each}
      <li class="mtrl-list__item mtrl-list__item--one-line">
        <button type="button" class="mtrl-list__action" aria-labelledby="menu-signout" onclick={signOut}></button>
        <span class="mtrl-list__leading mtrl-list__leading--icon"><Icon name="logout" /></span>
        <span class="mtrl-list__text"><span class="mtrl-list__headline" id="menu-signout">{m.signout()}</span></span>
      </li>
    </ul>
  </nav>

  <div class="panel">
    <div class="back"><LinkButton href={settingsPath()}>{m.nav_settings()}</LinkButton></div>

    <section id="profile" hidden={active !== "profile"}>
      <h2 class="mtrl-headline-small">{m.settings_profile()}</h2>
      <Row label={m.private_profile()} help={m.private_help()}>
        <Switch
          ariaLabel={m.private_profile()}
          checked={me.private}
          onchange={(event: CustomEvent<{ checked: boolean }>) => save(() => api.me.update({ private: event.detail.checked }))}
        />
      </Row>
      <Row label={m.language()}>
        <Choice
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
        <span class="mtrl-body-large quiet">{me.userName}</span>
      </Row>
    </section>

    <section id="players" hidden={active !== "players"}>
      <h2 class="mtrl-headline-small">{m.settings_players()}</h2>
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
          <TextField
            variant="outlined"
            name="name"
            label={m.token_name()}
            placeholder={m.token_name_placeholder()}
            maxlength={32}
          />
          <Button type="submit" size="m">{m.token_create()}</Button>
        </form>
      </Row>
      {#if keys.length === 0}
        <p class="mtrl-body-medium quiet">{m.settings_no_tokens()}</p>
      {:else}
        <div class="mtrl-list mtrl-list--segmented mtrl-list--tone-surface-container">
          <ul class="mtrl-list__content">
            {#each keys as key (key.id)}
              <li class="mtrl-list__item mtrl-list__item--two-line">
                <span class="mtrl-list__text">
                  <span class="mtrl-list__headline">{keyName(key)}</span>
                  <span class="mtrl-list__supporting num">
                    <code>{keyPreview(key)}</code>
                    {" · "}{m.key_created({ date: formatDate(Date.parse(key.createdAt) / 1000) })}
                    {#if key.lastRequest}{" · "}{m.key_used({ date: formatDate(Date.parse(key.lastRequest) / 1000) })}{/if}
                  </span>
                </span>
                <span class="mtrl-list__trailing" data-list-control>
                  <Button variant="text" onclick={() => save(() => api.tokens.delete(key.id), m.key_revoked())}
                    >{m.key_revoke()}</Button
                  >
                </span>
              </li>
            {/each}
          </ul>
        </div>
      {/if}
    </section>

    <section id="listen" hidden={active !== "listen"}>
      <h2 class="mtrl-headline-small">{m.settings_add_listen()}</h2>
      <p class="mtrl-body-medium quiet">{m.settings_add_listen_help()}</p>
      <form class="listen" onsubmit={addListen} novalidate>
        <TextField
          variant="outlined"
          name="artist"
          label={m.field_artist()}
          autocomplete="off"
          error={Boolean(errors.artist)}
          supportingText={errors.artist}
        />
        <TextField
          variant="outlined"
          name="track"
          label={m.field_track()}
          autocomplete="off"
          error={Boolean(errors.track)}
          supportingText={errors.track}
        />
        <TextField variant="outlined" name="album" label={m.field_album()} autocomplete="off" />
        <TextField
          variant="outlined"
          name="duration"
          label={m.field_duration()}
          inputmode="numeric"
          placeholder={m.field_duration_placeholder()}
          error={Boolean(errors.duration)}
          supportingText={errors.duration}
        />
        <TextField
          variant="outlined"
          name="when"
          type="datetime-local"
          label={m.manual_when()}
          error={Boolean(errors.date)}
          supportingText={errors.date ?? m.manual_when_hint()}
        />
        <div class="submit"><Button type="submit">{m.add_listen_submit()}</Button></div>
      </form>
    </section>

    <section id="import" hidden={active !== "import"}>
      <h2 class="mtrl-headline-small">{m.settings_import_export()}</h2>
      <Row label={m.import_choose()} help={m.import_intro()}>
        <input bind:this={picker} type="file" accept=".csv,text/csv" onchange={importFile} hidden />
        <Button variant="tonal" disabled={progress !== null} onclick={() => picker?.click()}>{m.import_choose_short()}</Button>
      </Row>
      <Row label={m.export_all({ count: formatCount(me.listenCount) })} help={m.settings_export_help()}>
        <Button variant="tonal" disabled={progress !== null} onclick={exportAll}>{m.export_short()}</Button>
      </Row>
      {#if progress}<p class="mtrl-body-medium quiet num" role="status">{progress}</p>{/if}
    </section>

    {#if instance}
      <section id="instance" hidden={active !== "instance"}>
        <h2 class="mtrl-headline-small">{m.settings_instance()}</h2>
        <Row label={m.signup_open()} help={m.signup_open_help()}>
          <Switch
            ariaLabel={m.signup_open()}
            checked={instance.signupOpen}
            onchange={(event: CustomEvent<{ checked: boolean }>) => save(() => api.instance.update({ signupOpen: event.detail.checked }))}
          />
        </Row>
      </section>
    {/if}
  </div>
</div>

<style>
  /*
    Material's list-detail layout. Compact and medium windows: the sentence and the list of sections, or one open
    section with a way back. Expanded: the list beside the open section.
  */
  .page.open .intro,
  .page.open nav,
  .page:not(.open) .panel {
    display: none;
  }
  @media (min-width: 840px) {
    .page {
      grid-template-columns: 300px minmax(0, 720px);
      align-items: start;
    }
    .page.open .intro,
    .page:not(.open) .intro {
      display: block;
      grid-column: 1 / -1;
    }
    .page.open nav,
    .page:not(.open) .panel {
      display: grid;
    }
    nav {
      position: sticky;
      top: var(--mtrl-space-300);
    }
    .back {
      display: none;
    }
  }
  .mtrl-list__headline {
    display: block;
  }
  .panel {
    display: grid;
    align-content: start;
    gap: var(--mtrl-space-100);
    min-width: 0;
  }
  .back {
    margin-left: calc(-1 * var(--mtrl-space-150));
  }
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--mtrl-space-300);
  }
  section[hidden] {
    display: none;
  }
  .inline {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    gap: var(--mtrl-space-200);
  }
  .listen {
    display: grid;
    gap: var(--mtrl-space-200);
  }
  @media (min-width: 600px) {
    .listen {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .submit {
    grid-column: 1 / -1;
  }
</style>
