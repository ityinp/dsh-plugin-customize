/**
 * Host half of the Git workspace toolbox.
 *
 * The browser face calls the same-origin `/api/dsh-plugin-customize-git` route.
 * The route inherits DSH's cookie authentication and additionally accepts
 * only the local owner principal, same-origin JSON POST requests.
 */

import { GitToolError, getRepoStatus, listLocalBranches, switchBranch } from './git-core.js'

const ROUTE = '/api/dsh-plugin-customize-git'
const MAX_BODY_BYTES = 16 * 1024

export const inject = ['webServer', 'workspaceRegistry']

const ERROR_STATUS = {
  INVALID_REQUEST: 400,
  INVALID_BRANCH: 400,
  BRANCH_NOT_FOUND: 404,
  WORKSPACE_NOT_FOUND: 404,
  NOT_REPO: 400,
  GIT_NOT_FOUND: 503,
  GIT_UNAVAILABLE: 502,
  STATUS_FAILED: 500,
  BRANCHES_FAILED: 500,
  SWITCH_FAILED: 409,
}

function sendJson(res, status, payload) {
  if (res.writableEnded || res.destroyed) return
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': String(body.length),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  res.end(body)
}

function sendError(res, status, code, message, extra = {}) {
  sendJson(res, status, {
    ok: false,
    error: { code, message, ...(extra.errorFields ?? {}) },
    ...(extra.payload ?? {}),
  })
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let finished = false
    const fail = (status, code, message) => {
      if (finished) return
      finished = true
      const error = new Error(message)
      error.status = status
      error.code = code
      reject(error)
    }
    req.on('data', (chunk) => {
      if (finished) return
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        fail(413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.')
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (finished) return
      finished = true
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        const value = text === '' ? {} : JSON.parse(text)
        if (value === null || typeof value !== 'object' || Array.isArray(value)) {
          const error = new Error('The request body must be a JSON object.')
          error.status = 400
          error.code = 'BAD_JSON'
          reject(error)
          return
        }
        resolve(value)
      } catch {
        const error = new Error('The request body is not valid JSON.')
        error.status = 400
        error.code = 'BAD_JSON'
        reject(error)
      }
    })
    req.on('error', (error) => {
      if (finished) return
      finished = true
      reject(error)
    })
  })
}

function isSameOrigin(req) {
  const origin = req.headers.origin
  if (typeof origin === 'string' && origin !== 'null') {
    try {
      if (new URL(origin).host !== req.headers.host) return false
    } catch {
      return false
    }
  }
  const fetchSite = req.headers['sec-fetch-site']
  if (typeof fetchSite === 'string' && fetchSite === 'cross-site') return false
  return true
}

function createWorkspaceQueue() {
  const tails = new Map()
  return function enqueue(key, task) {
    const previous = tails.get(key) ?? Promise.resolve()
    let release
    const gate = new Promise((resolve) => { release = resolve })
    const tail = previous.catch(() => {}).then(() => gate)
    tails.set(key, tail)
    return (async () => {
      await previous.catch(() => {})
      try {
        return await task()
      } finally {
        release()
        if (tails.get(key) === tail) tails.delete(key)
      }
    })()
  }
}

/**
 * Mount the route. `ctx.get('subprocess')` is optional: when present it
 * resolves Git in the same execution world as the rest of the Harness.
 */
export function apply(ctx) {
  const enqueue = createWorkspaceQueue()

  function resolveWorkspace(workspaceId) {
    if (typeof workspaceId !== 'string' || workspaceId === '' || workspaceId.length > 200) {
      throw new GitToolError('INVALID_REQUEST', 'A valid workspaceId is required.')
    }
    const workspace = ctx.workspaceRegistry.get(workspaceId)
    if (workspace === undefined) {
      throw new GitToolError('WORKSPACE_NOT_FOUND', 'The selected workspace could not be found.')
    }
    return workspace.path
  }

  async function resolveGit() {
    const subprocess = ctx.get('subprocess')
    if (subprocess !== undefined && typeof subprocess.resolveExecutable === 'function') {
      try {
        return await subprocess.resolveExecutable('git')
      } catch {
        throw new GitToolError('GIT_NOT_FOUND', 'Git executable was not found.', {
          detail: 'git: command not found',
        })
      }
    }
    return 'git'
  }

  async function perform(action, body) {
    const workspaceId = body.workspaceId
    const workspacePath = resolveWorkspace(workspaceId)
    return enqueue(workspaceId, async () => {
      const git = await resolveGit()
      if (action === 'status') {
        const status = await getRepoStatus(workspacePath, git)
        if (!status.repo) return { repo: false }
        return { repo: true, status }
      }
      if (action === 'branches') {
        const status = await getRepoStatus(workspacePath, git)
        if (!status.repo) return { repo: false, branches: [] }
        const branches = await listLocalBranches(status.root, git)
        return { repo: true, branches }
      }
      if (action === 'switch') {
        const result = await switchBranch(workspacePath, body.branch, git)
        return { repo: true, ...result }
      }
      throw new GitToolError('UNKNOWN_ACTION', 'Unknown Git toolbox action.')
    })
  }

  const handler = async (req, res, peer) => {
    try {
      if (peer === undefined || peer.principal?.kind !== 'owner') {
        sendError(res, 403, 'FORBIDDEN', 'Only the local owner may use the Git workspace toolbox.')
        return
      }
      if (req.method !== 'POST') {
        res.setHeader('allow', 'POST')
        sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Only POST is supported.')
        return
      }
      if (!isSameOrigin(req)) {
        sendError(res, 403, 'BAD_ORIGIN', 'Cross-origin requests are not accepted.')
        return
      }
      const contentType = String(req.headers['content-type'] ?? '').toLowerCase()
      if (!contentType.startsWith('application/json')) {
        sendError(res, 415, 'UNSUPPORTED_MEDIA_TYPE', 'The request body must be JSON.')
        return
      }

      let body
      try {
        body = await readJson(req)
      } catch (error) {
        const status = typeof error.status === 'number' ? error.status : 400
        const code = typeof error.code === 'string' ? error.code : 'BAD_JSON'
        sendError(res, status, code, error.message ?? 'Invalid request.')
        return
      }

      const action = body.action
      if (!['status', 'branches', 'switch'].includes(action)) {
        sendError(res, 400, 'UNKNOWN_ACTION', 'Unknown Git toolbox action.')
        return
      }

      try {
        const payload = await perform(action, body)
        sendJson(res, 200, { ok: true, ...payload })
      } catch (error) {
        if (error instanceof GitToolError) {
          const status = ERROR_STATUS[error.code] ?? 400
          const errorFields = {}
          if (error.detail !== undefined) errorFields.detail = error.detail
          if (error.hintCode !== undefined) errorFields.hintCode = error.hintCode
          if (error.params !== undefined) errorFields.params = error.params
          sendError(res, status, error.code, error.message, { errorFields })
        } else {
          ctx.logger?.warn?.(error instanceof Error ? error : new Error(String(error)))
          sendError(res, 500, 'INTERNAL_ERROR', 'Unexpected Git toolbox failure.')
        }
      }
    } catch (error) {
      ctx.logger?.warn?.(error instanceof Error ? error : new Error(String(error)))
      sendError(res, 500, 'INTERNAL_ERROR', 'Unexpected Git toolbox failure.')
    }
  }

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE,
    auth: 'required',
    handler,
  }), 'git-workspace-toolbox: HTTP route')
}
