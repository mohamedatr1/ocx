/**
 * Ghost-text prompt completion and n-gram prediction are adapted from
 * opencode-quill (https://github.com/ozandogrultan/opencode-quill), MIT.
 * See LICENSE and LICENSE-WORDS in this directory.
 */
/** @jsxImportSource @opentui/solid */
import { Plugin } from "@opencode/plugin/tui"
import { redact } from "@opencode/ocx/security/redact"
import { InputRenderable, TextareaRenderable, type BoxRenderable, type Renderable } from "@opentui/core"
import { createEffect, createRoot, createSignal, onCleanup, untrack } from "solid-js"
import { unwrap } from "solid-js/store"
import { completionQuery, proseGrammar, type Grammar } from "./prose"
import { createCompletionStore, learningAllowed } from "./learning-store"
import { ComposerGhost, dimGhostColor, findComposer } from "./ghost"
import { completionLayer } from "./keymap"
import { parseCompletionCommand, resolveOptions } from "./options"
import { emptySnapshot, PersonalModel, WordPredictor } from "./predictor"
import { shellGrammar } from "./shell"
import { nextPromptSuggestion, type PromptMessage } from "./suggest"
import { developerFrequencies } from "./developer"
import { withPhrasePrior } from "./phrases"
import { frequencies } from "./words"

function promptTraits(value: object): { owner?: string; role?: string } {
  const owner = "owner" in value && typeof value.owner === "string" ? value.owner : undefined
  const role = "role" in value && typeof value.role === "string" ? value.role : undefined
  return { owner, role }
}

function isPromptEditor(node: Renderable): node is TextareaRenderable {
  if (!(node instanceof TextareaRenderable) || node instanceof InputRenderable) return false
  const traits = promptTraits(node.traits)
  if (traits.owner === "opencode" && traits.role === "prompt") return true
  return traits.role === undefined && "getClipboardText" in node && typeof node.getClipboardText === "function"
}

export const completionPlugin = Plugin.define({
  id: "ocx.complete",
  setup(context) {
    const options = resolveOptions(context.options)
    const [settings, setSettings] = createCompletionStore(
      "settings",
      { enabled: options.enabled, shell: options.completeShell, pausedAt: undefined as number | undefined, resumeAt: undefined as number | undefined },
      context.app.channel,
    )
    const [learning, setLearning] = createCompletionStore("learning", { snapshot: emptySnapshot() }, context.app.channel, (state) => ({
      snapshot: new PersonalModel(state.snapshot, proseGrammar).snapshot(),
    }))
    const [shellLearning, setShellLearning] = createCompletionStore("shell", { snapshot: emptySnapshot() }, context.app.channel, (state) => ({
      snapshot: new PersonalModel(state.snapshot, shellGrammar).snapshot(),
    }))
    const predictor = new WordPredictor([...frequencies, ...developerFrequencies], proseGrammar, options.minSuggestedWordLength)
    predictor.setPersonal(withPhrasePrior(unwrap(learning.snapshot)))
    // JIT and allocate the hot maps once at startup rather than on the first keystroke.
    for (const sample of ["impl", "I want ", "run the "]) {
      const query = completionQuery(sample, sample.length)
      if (query) predictor.candidates(query, 3)
    }
    const shellPredictor = new WordPredictor([], shellGrammar, options.minSuggestedWordLength)
    const composers = new Map<string, { marker: BoxRenderable; mode: () => "normal" | "shell" }>()
    const nextSuggestions = new Map<string, string>()
    const inFlight = new Map<string, { pending: boolean; announce: boolean; suggest: boolean }>()
    const [revision, setRevision] = createSignal(0)
    let ghost: ComposerGhost | undefined
    let predictorTimer: ReturnType<typeof setTimeout> | undefined
    let disposed = false
    let warned = false
    let resetVersion = 0
    let learningEffectReady = false

    const routeKey = () => {
      const route = context.ui.router.current()
      return route.type === "home" ? "home" : route.type === "session" ? route.sessionID : undefined
    }

    let found: { marker: BoxRenderable; editor: TextareaRenderable | undefined } | undefined
    let nextDiscovery = 0
    const currentEditor = () => {
      const key = routeKey()
      const composer = key && composers.get(key)
      if (!composer) return
      const cached = found?.marker === composer.marker && found.editor
      if (cached && !cached.isDestroyed && !composer.marker.isDestroyed && cached.parent && !cached.parent.isDestroyed) return cached
      // Walking the scene every frame is visible when the composer cannot be
      // found (for example during startup). Retry a few times per second instead.
      if (Date.now() < nextDiscovery) return
      const editor = findComposer(composer.marker, isPromptEditor)
      found = { marker: composer.marker, editor }
      nextDiscovery = editor ? 0 : Date.now() + 250
      return editor
    }

    const syncEditor = () => {
      if (disposed) return
      const editor = currentEditor()
      if (ghost?.editor === editor) return
      ghost?.dispose()
      ghost = editor && new ComposerGhost(editor, predictor, () => {
        const key = routeKey()
        const shell = !!key && composers.get(key)?.mode() === "shell"
        return {
          editor,
          normal: !!key && composers.has(key),
          focused: context.renderer.currentFocusedEditor,
          mode: context.keymap.mode.current(),
          shell,
          selected: context.renderer.hasSelection,
          enabled: !disposed && settings.enabled && (!shell || settings.shell !== false) && currentEditor() === editor,
        }
      }, () => dimGhostColor(context.theme.text.muted), context.renderer, options.completeAtLineEnd, shellPredictor, () => {
        const key = routeKey()
        if (!key || composers.get(key)?.mode() === "shell") return
        return nextSuggestions.get(key)
      })
    }

    const sessionInfo = (sessionID: string) =>
      context.data.session.get?.(sessionID) ?? context.data.session.list().find((session) => session.id === sessionID)

    const updateSuggestion = (sessionID: string, messages: readonly PromptMessage[]) => {
      const suggestion = nextPromptSuggestion(messages)
      const previous = nextSuggestions.get(sessionID)
      if (suggestion === previous) return
      if (suggestion) nextSuggestions.set(sessionID, suggestion)
      else nextSuggestions.delete(sessionID)
      ghost?.invalidate()
    }

    const learn = async (sessionID: string, announce = true, suggest = false) => {
      if (disposed || !settings.enabled) return
      if (sessionInfo(sessionID)?.parentID) return
      const active = inFlight.get(sessionID)
      if (active) {
        active.suggest ||= suggest
        if (announce) {
          active.pending = true
          active.announce = true
        }
        return
      }
      const state = { pending: false, announce, suggest }
      inFlight.set(sessionID, state)
      try {
        do {
          state.pending = false
          const version = resetVersion
          const shouldAnnounce = state.announce
          const shouldSuggest = state.suggest
          state.announce = false
          state.suggest = false
          try {
            await Promise.all([context.data.session.sync?.(sessionID), context.data.session.message.sync(sessionID)])
            if (disposed || !settings.enabled) return
            if (sessionInfo(sessionID)?.parentID) return
            if (version !== resetVersion) continue
            const messages = context.data.session.message.list(sessionID)
            if (shouldSuggest) updateSuggestion(sessionID, messages)
            const absorb = async (store: typeof learning, update: typeof setLearning, grammar: Grammar, candidates: { id: string; text: string; created?: number }[]) => {
              const promptsFor = (clearedAt: number | undefined) => candidates
                .filter((prompt) => learningAllowed(prompt.created, clearedAt, settings.pausedAt, settings.resumeAt))
                .filter((prompt) => redact(prompt.text) === prompt.text)
                .map(({ id, text }) => ({ id, text }))
              const snapshot = unwrap(store.snapshot)
              const seen = new Set(snapshot.seen)
              const prompts = promptsFor(snapshot.clearedAt)
              if (!prompts.some((prompt) => !seen.has(prompt.id))) return
              const model = new PersonalModel(snapshot, grammar)
              if (!model.observe(prompts)) return
              await update((draft) => {
                if (disposed || !settings.enabled || version !== resetVersion) return
                const session = sessionInfo(sessionID)
                if (!session || session.parentID) return
                const latest = new PersonalModel(unwrap(draft.snapshot), grammar)
                if (latest.observe(promptsFor(latest.clearedAt))) draft.snapshot = latest.snapshot()
              })
            }
            await absorb(learning, setLearning, proseGrammar, messages
              .filter((message) => message.type === "user")
              .slice(-200)
              .map((message) => ({ id: `${sessionID}:${message.id}`, text: message.text, created: message.time?.created })))
            if (settings.shell !== false) {
              await absorb(shellLearning, setShellLearning, shellGrammar, messages
                .flatMap((message) => message.type === "shell" ? [{ id: `${sessionID}:${message.id}`, text: message.command, created: message.time.created }] : [])
                .slice(-200))
            }
          } catch (error) {
            if (shouldAnnounce && !disposed && version === resetVersion && !warned) {
              warned = true
              context.ui.toast.show({ title: "Prompt completion", message: `History learning unavailable (${sessionID}: ${error instanceof Error ? error.message : String(error)}); vocabulary completion is still active.`, variant: "warning" })
            }
          }
        } while (state.pending && !disposed && settings.enabled)
      } finally {
        inFlight.delete(sessionID)
      }
    }

    const clearHistory = async () => {
      resetVersion++
      for (const state of inFlight.values()) {
        state.pending = false
        state.announce = false
      }
      const cleared = { ...emptySnapshot(), clearedAt: Date.now() }
      nextSuggestions.clear()
      await setSettings((draft) => { draft.pausedAt = undefined; draft.resumeAt = undefined })
      predictor.setPersonal(withPhrasePrior(cleared))
      shellPredictor.setPersonal(cleared)
      await setLearning((draft) => { draft.snapshot = cleared })
      await setShellLearning((draft) => { draft.snapshot = cleared })
      ghost?.reset()
      context.ui.toast.show({ title: "Prompt completion", message: "Learned prompt words and word pairs cleared." })
    }

    const clearCasing = async () => {
      const next = new PersonalModel({ ...unwrap(learning.snapshot), forms: [] }, proseGrammar).snapshot()
      predictor.setPersonal(withPhrasePrior(next))
      await setLearning((draft) => { draft.snapshot = next })
      ghost?.invalidate()
      context.ui.toast.show({ title: "Prompt completion", message: "Learned word casing cleared." })
    }

    const disposeEffects = createRoot((dispose) => {
      createEffect(() => {
        const snapshot = learning.snapshot
        snapshot.seen.length
        snapshot.seen.at(-1)
        if (!learningEffectReady) {
          learningEffectReady = true
          return
        }
        clearTimeout(predictorTimer)
        predictorTimer = setTimeout(() => {
          predictorTimer = undefined
          if (disposed) return
          predictor.setPersonal(withPhrasePrior(unwrap(snapshot)))
          ghost?.invalidate()
        }, 80)
      })
      createEffect(() => {
        const snapshot = shellLearning.snapshot
        snapshot.seen.length
        snapshot.seen.at(-1)
        shellPredictor.setPersonal(unwrap(snapshot))
        ghost?.invalidate()
      })
      createEffect(() => {
        revision()
        routeKey()
        settings.enabled
        settings.shell
        context.keymap.mode.current()
        syncEditor()
        ghost?.invalidate()
      })
      createEffect(() => {
        if (!settings.enabled) return
        const route = context.ui.router.current()
        if (route.type === "session") untrack(() => { void learn(route.sessionID, false) })
      })
      return dispose
    })

    const beforeRender = async () => {
      syncEditor()
      const key = routeKey()
      if (key && currentEditor()?.plainText.length) nextSuggestions.delete(key)
    }
    context.renderer.setFrameCallback(beforeRender)
    const offStarted = context.data.on("session.execution.started", (event) => {
      nextSuggestions.delete(event.data.sessionID)
      ghost?.invalidate()
      void learn(event.data.sessionID)
    })
    const offSucceeded = context.data.on("session.execution.succeeded", (event) => {
      void learn(event.data.sessionID, true, true)
    })
    const offDelivered = context.data.on("session.inbox.delivered", (event) => {
      nextSuggestions.delete(event.data.sessionID)
      ghost?.invalidate()
      void learn(event.data.sessionID)
    })

    context.keymap.layer(() => completionLayer(options, () => ghost))
    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "ocx.complete.toggle",
          title: `Prompt completion: ${settings.enabled ? "on" : "off"}`,
          description: "Toggle local ghost-text word suggestions",
          group: "OCX",
          palette: true,
          slash: { name: "complete", arguments: true },
          run: async (input) => {
            const command = parseCompletionCommand(input)
            if (command.type === "clear") {
              await clearHistory()
              return
            }
            if (command.type === "casing") {
              await clearCasing()
              return
            }
            if (command.type === "status") {
              const key = routeKey()
              const editor = currentEditor()
              const learned = unwrap(learning.snapshot)
              await context.ui.dialog.alert({
                title: "Prompt completion",
                message: [
                  `Enabled: ${settings.enabled ? "yes" : "no"}`,
                  `Shell completion: ${settings.shell !== false ? "yes" : "no"}`,
                  `Composer: ${editor ? "detected" : "not detected"}`,
                  `Focused: ${editor?.focused ? "yes" : "no"}`,
                  `Mode: ${context.keymap.mode.current()}`,
                  `Composer text: ${editor?.plainText.length ?? 0} characters`,
                  `Learned words: ${learned.words.length}`,
                  `Learned word pairs: ${learned.bigrams.length + learned.trigrams.length}`,
                  `Next move: ${key ? nextSuggestions.get(key) ?? "none" : "none"}`,
                ].join("\n"),
              })
              return
            }
            if (command.type === "shell") {
              await setSettings((draft) => { draft.shell = command.value })
              ghost?.invalidate()
              context.ui.toast.show({ title: "Prompt completion", message: `Shell completion: ${command.value ? "on" : "off"}` })
              return
            }
            if (command.type === "invalid") {
              context.ui.toast.show({ title: "Prompt completion", message: "Use /complete, /complete on, /complete off, /complete shell on, /complete shell off, /complete clear, /complete clear casing, or /complete status", variant: "warning" })
              return
            }
            const enabled = command.type === "enable" ? command.value : !settings.enabled
            await setSettings((draft) => {
              if (!enabled && draft.enabled) draft.pausedAt = Date.now()
              if (enabled && !draft.enabled) draft.resumeAt = Date.now()
              draft.enabled = enabled
            })
            ghost?.invalidate()
            context.ui.toast.show({ title: "Prompt completion", message: `Prompt completion: ${enabled ? "on" : "off"}` })
          },
        },
        {
          id: "ocx.complete.clear",
          title: "Clear prompt completion history",
          description: "Reset learned words, word pairs and prompt transitions",
          group: "OCX",
          palette: true,
          run: clearHistory,
        },
      ],
    }))

    const offComposer = context.ui.slot({
      append: "prompt.footer",
      render(input) {
        const [marker, setMarker] = createSignal<BoxRenderable>()
        createEffect(() => {
          const key = input.sessionID ?? "home"
          const node = marker()
          if (!node) return
          composers.set(key, { marker: node, mode: () => input.mode })
          setRevision((value) => value + 1)
          onCleanup(() => {
            if (composers.get(key)?.marker !== node) return
            composers.delete(key)
            setRevision((value) => value + 1)
          })
        })
        return <box width={0} height={0} ref={setMarker} />
      },
    })

    return () => {
      disposed = true
      clearTimeout(predictorTimer)
      context.renderer.removeFrameCallback(beforeRender)
      disposeEffects()
      offStarted()
      offSucceeded()
      offDelivered()
      offComposer()
      ghost?.dispose()
      composers.clear()
    }
  },
})
