/**
 * Shared test harness: REAL Cordis `Context`, REAL `SessionStore`/`Session`
 * rooted in a per-mount temp workspace, the REAL storage seam (dsh-storage +
 * in-memory backend + the REAL DomainFacility), the REAL ToolRuntime, the
 * REAL LocalJobRegistry, and a structural systemPrompt stub. Nothing here is
 * a hand-written mock of a service the plugin consumes; the network layer is
 * replaced only by loading fixture bytes through the plugin's own parsers.
 * @module dsh-fund-research/test/harness
 */

import { Context } from '@deepseek-ai/cordis'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { buildSessionHeader, checkSessionLog, SessionId } from '@deepseek-ai/dsh-session'
import type { Session, SessionEvent, SessionHeader, SessionHeaderMeta, SessionLogOffset } from '@deepseek-ai/dsh-session'
import { ArraySessionData } from '@deepseek-ai/dsh-session-data'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionStore from '@deepseek-ai/dsh-session-store'
import Storage from '@deepseek-ai/dsh-storage'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import LocalJobRegistry from '@deepseek-ai/dsh-jobs-local'
import { DomainFacility } from '@deepseek-ai/dsh-storage-domain'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { MemoryStorageBackend } from './helpers/memory-backend.ts'

/** Optional seed/header knobs for {@link createLiveSession}. */
export interface LiveSessionOptions {
  /** Full header to use instead of building one from `meta`. */
  readonly header?: SessionHeader
  /** Storage fields for the generated header (e.g. the session cwd). */
  readonly meta?: SessionHeaderMeta
  /** Seed events for a new session. */
  readonly seed?: readonly SessionEvent[]
  /** Inherited cut when `seed` is a fork image. */
  readonly inheritedEventCount?: SessionLogOffset
}

/**
 * Create a store-owned session from array-backed data, preserving the removed
 * synchronous `ctx.sessions.create` contract (synchronous return,
 * `session/created` announced). Alpha.4 has no store-create method: the
 * supported in-memory test path is `ArraySessionData` + `ctx.sessions.prepare`,
 * then enter/announce inside one effect that also releases the store entry.
 * @param ctx - context owning the mounted `SessionStore`.
 * @param id - explicit session id (the new API mints none).
 * @param options - optional header, seed, and inherited cut.
 * @returns the entered and announced session.
 */
export function createLiveSession(ctx: Context, id: SessionId, options: LiveSessionOptions = {}): Session {
  const header = options.header ?? buildSessionHeader(id, options.meta)
  // 0.3.0: array data binds the `sessionData` service that creates it.
  const data = new ArraySessionData(checkSessionLog(id, header, options.seed, options.inheritedEventCount, 'snapshot'), ctx.sessionData)
  const session = ctx.sessions.prepare(data, { mode: 'create' })
  ctx.effect(function* () {
    const detach = ctx.sessions.enter(session)
    try {
      ctx.sessions.announce(session)
    } catch (error) {
      detach()
      throw error
    }
    yield async () => {
      await data.close()
      detach()
    }
  }, 'test: createLiveSession')
  return session
}

/** Everything a mounted base hands back to a test. */
export interface BaseHarness {
  /** The mounting context (sessions + storage domain + tools + jobs). */
  readonly ctx: Context
  /** A real session created on the mounted store, cwd = the temp workspace. */
  readonly session: Session
  /** A structurally complete agent pointing at the session. */
  readonly agent: Agent
  /** The temp workspace root (owned by the caller; deleted on teardown). */
  readonly workspace: string
  /** The in-memory storage backend. */
  readonly backend: MemoryStorageBackend
}

/** Build a structurally complete fake agent over a real session. */
function makeAgent(session: Session, scopeCtx: Context): Agent {
  // 0.1.5-alpha.1 keeps the concrete inbox loop-internal and exposes only the
  // `Inbox` interface, so the stub is the contract itself (the shape of
  // `unsupportedInbox()` in the official agent-loop-testkit): empty pending
  // lists and mutation methods that throw, so a test that ever reaches for an
  // Inbox mutation fails loudly instead of silently doing nothing.
  const rejectInboxMutation = (): never => {
    throw new Error('this test Agent does not support Inbox mutations')
  }
  const fake = {
    id: session.id,
    options: { provider: 'deepseek', model: 'demo-model' },
    session,
    inbox: {
      nextTurn: [],
      nextStep: [],
      clear: rejectInboxMutation,
      append: rejectInboxMutation,
      prepend: rejectInboxMutation,
      replace: rejectInboxMutation,
      remove: rejectInboxMutation,
      splice: rejectInboxMutation,
    },
    status: 'idle' as const,
    ctx: scopeCtx,
    send: () => undefined,
    followup: () => undefined,
    steer: () => ({ outcome: Promise.resolve({ status: 'rejected' as const }) }),
    inject: () => undefined,
    cancel: () => undefined,
    runMaintenance: async <T>(task: (signal: AbortSignal) => Promise<T>) => task(new AbortController().signal),
    whenIdle: async () => undefined,
  }
  return fake as unknown as Agent
}

/**
 * Mount the real services the plugin consumes, plus a real session and agent
 * scoped to a fresh temp workspace.
 * @param sessionId - session id to create.
 * @param options - `jobs: false` omits the job registry (for the review-skip path).
 * @returns the mounted base.
 */
export async function mountBase(sessionId = 'fund-harness', options: { jobs?: boolean } = {}): Promise<BaseHarness> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  // 0.3.0: `SessionProjectionRegistry` statically injects `sessionData`; the
  // provider mounts before it (and before the first SessionData) so the
  // registry activates and every state read has a backing service.
  await ctx.plugin(PersistedSessionDataService)
  const workspace = await mkdtemp(path.join(tmpdir(), 'fund-test-'))
  const session = createLiveSession(ctx, SessionId(sessionId), { meta: { cwd: workspace } })
  await ctx.plugin(Storage)
  const backend = new MemoryStorageBackend()
  ctx.storage.backend.register('memory', backend)
  const facility = new DomainFacility(ctx, { backend: 'memory', routes: {} })
  ctx.storage.mount('domain', facility)
  ctx.provide('storageDomain', facility)
  // SystemPrompt (real or structural) consumes `sessionProjections` on
  // 0.2.3-alpha.4, so the registry must be mounted before the prompt seam.
  await ctx.plugin(SessionProjectionRegistry)
  ctx.provide('systemPrompt', { tools: () => () => undefined, section: () => () => undefined, context: () => () => undefined } as never)
  await ctx.plugin(ToolRuntime)
  // 0.2.3-alpha.4: tools resolve through a root registry; the native root is
  // the deployment default that keeps `ctx.tools.get()`/`getAll()` dispatchable.
  await ctx.plugin(NativeToolRegistry)
  await ctx.plugin(AgentRegistry)
  if (options.jobs !== false) {
    await ctx.plugin(LocalJobRegistry)
    ctx.jobs.attachController('test-harness')
  }
  const agentCtx = ctx.plugin(() => {}).ctx
  const agent = makeAgent(session, agentCtx)
  ctx.agents.register(agent)
  return { ctx, session, agent, workspace, backend }
}

/**
 * The text one job read exposes. The 0.1.7 `JobRead` is a chunk ring plus the
 * settled producer's one-shot `result`, where the pre-0.1.7 line exposed a single
 * `text`; tests render both into the one string they assert on.
 * @param read - one `JobRegistry.read` result.
 * @returns the chunks' text followed by the settled result, when present.
 */
export function readJobText(read: { chunks: readonly { text: string }[], result?: string }): string {
  return read.chunks.map(chunk => chunk.text).join('') + (read.result ?? '')
}

/** Remove the temp workspace a base was mounted on (only own mkdtemp dirs). */
export async function unmountBase(base: BaseHarness): Promise<void> {
  const expected = path.join(tmpdir(), 'fund-test-')
  const resolved = path.resolve(base.workspace)
  if (!resolved.toLowerCase().startsWith(path.resolve(expected).toLowerCase())) {
    throw new Error(`refusing to remove non-harness dir: ${base.workspace}`)
  }
  // The async fund-review job appends review-note.md after the report seals,
  // racing teardown: its O_CREAT append can re-create a file between the
  // recursive unlink pass and the final rmdir (ENOTEMPTY on Linux). Retry
  // briefly to close that window.
  for (let attempt = 0; ; attempt++) {
    try {
      await rm(resolved, { recursive: true, force: true })
      return
    } catch (error) {
      if (attempt >= 20) throw error
      await new Promise(resolve => setTimeout(resolve, 25))
    }
  }
}
