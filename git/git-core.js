/**
 * Git operations used by the Host half.
 *
 * This module has no DSH imports so it can also be exercised against throwaway
 * repositories without loading the Harness runtime.
 */

import { execFile } from 'node:child_process'
import { stat } from 'node:fs/promises'

const DEFAULT_TIMEOUT_MS = 30_000
const MAX_OUTPUT_BYTES = 4 * 1024 * 1024
const MAX_DETAIL_CHARS = 1200

const HEAD_PREFIX = '# branch.head '
const UPSTREAM_PREFIX = '# branch.upstream '
const AB_PREFIX = '# branch.ab '

export class GitToolError extends Error {
  constructor(code, message, extra = {}) {
    super(message)
    this.name = 'GitToolError'
    this.code = code
    Object.assign(this, extra)
  }
}

function runGit(cwd, args, options = {}) {
  const executable = options.executable ?? 'git'
  const timeout = options.timeout ?? DEFAULT_TIMEOUT_MS
  return new Promise((resolve) => {
    execFile(executable, args, {
      cwd,
      windowsHide: true,
      timeout,
      maxBuffer: MAX_OUTPUT_BYTES,
      encoding: 'utf8',
      env: {
        ...process.env,
        LC_ALL: 'C',
        LANG: 'C',
        GIT_PAGER: 'cat',
        GIT_TERMINAL_PROMPT: '0',
        GCM_INTERACTIVE: 'never',
        GIT_OPTIONAL_LOCKS: '0',
      },
    }, (error, stdout, stderr) => {
      const out = typeof stdout === 'string' ? stdout : ''
      const err = typeof stderr === 'string' ? stderr : ''
      if (error === null || error === undefined) {
        resolve({ ok: true, exitCode: 0, stdout: out, stderr: err })
        return
      }
      const exitCode = typeof error.code === 'number' ? error.code : null
      const timedOut = error.killed === true
        && (error.code === null || error.code === undefined)
        && (error.signal === 'SIGTERM' || error.signal === 'SIGKILL')
      resolve({
        ok: false,
        exitCode,
        stdout: out,
        stderr: err,
        timedOut,
        errorCode: typeof error.code === 'string' ? error.code : null,
        message: typeof error.message === 'string' ? error.message : String(error),
      })
    })
  })
}

function gitDetail(result) {
  if (result.timedOut) return 'Git command timed out'
  const text = (result.stderr ?? '').trim() || (result.stdout ?? '').trim() || result.message || 'Unknown Git error'
  return text.length > MAX_DETAIL_CHARS ? `${text.slice(0, MAX_DETAIL_CHARS)}…` : text
}

function classifyHint(detail) {
  if (/index\.lock|another git process/i.test(detail)) return 'INDEX_LOCKED'
  return undefined
}

/**
 * Parse `git status --porcelain=v2 --branch`.
 * Paths are deliberately not read here: the UI only needs counts and branch facts.
 */
export function parsePorcelainV2(stdout) {
  const state = {
    branch: null,
    detached: false,
    upstream: null,
    ahead: 0,
    behind: 0,
    changes: 0,
    staged: 0,
    unstaged: 0,
    untracked: 0,
    conflicted: 0,
  }

  for (const line of stdout.split(/\r?\n/)) {
    if (line === '') continue
    if (line.startsWith('# ')) {
      if (line.startsWith(HEAD_PREFIX)) {
        const value = line.slice(HEAD_PREFIX.length)
        if (value === '(detached)') state.detached = true
        else state.branch = value
      } else if (line.startsWith(UPSTREAM_PREFIX)) {
        state.upstream = line.slice(UPSTREAM_PREFIX.length)
      } else if (line.startsWith(AB_PREFIX)) {
        const match = /^\+(\d+) -(\d+)$/.exec(line.slice(AB_PREFIX.length))
        if (match !== null) {
          state.ahead = Number(match[1])
          state.behind = Number(match[2])
        }
      }
      continue
    }

    if (line.startsWith('? ')) {
      state.changes += 1
      state.untracked += 1
      continue
    }
    if (line.startsWith('u ')) {
      state.changes += 1
      state.conflicted += 1
      continue
    }
    if (line.startsWith('1 ') || line.startsWith('2 ')) {
      state.changes += 1
      const xy = line.slice(2, 4)
      if (xy[0] !== '.') state.staged += 1
      if (xy[1] !== '.') state.unstaged += 1
    }
  }

  return state
}

/**
 * Inspect a workspace directory. A plain directory, a bare repository, or a
 * missing directory is reported as `{ repo: false }` rather than as an error.
 */
export async function getRepoStatus(workspacePath, executable = 'git') {
  if (typeof workspacePath !== 'string' || workspacePath === '') return { repo: false }
  try {
    const entry = await stat(workspacePath)
    if (!entry.isDirectory()) return { repo: false }
  } catch {
    return { repo: false }
  }

  const probe = await runGit(workspacePath, ['rev-parse', '--is-inside-work-tree'], { executable })
  if (!probe.ok) {
    if (probe.errorCode === 'ENOENT') {
      throw new GitToolError('GIT_NOT_FOUND', 'Git executable was not found.', {
        detail: 'git: command not found',
      })
    }
    const detail = gitDetail(probe)
    if (/not a git repository/i.test(detail)) return { repo: false }
    throw new GitToolError('GIT_UNAVAILABLE', 'Git could not inspect this workspace.', {
      detail,
      hintCode: classifyHint(detail),
    })
  }
  if (probe.stdout.trim() !== 'true') return { repo: false }

  const top = await runGit(workspacePath, ['rev-parse', '--show-toplevel'], { executable })
  if (!top.ok) {
    const detail = gitDetail(top)
    throw new GitToolError('GIT_UNAVAILABLE', 'Git could not locate the repository root.', {
      detail,
      hintCode: classifyHint(detail),
    })
  }
  const root = top.stdout.trim()

  const status = await runGit(root, [
    '--no-optional-locks', 'status', '--porcelain=v2', '--branch', '--untracked-files=normal',
  ], { executable })
  if (!status.ok) {
    const detail = gitDetail(status)
    throw new GitToolError('STATUS_FAILED', 'Git status failed.', {
      detail,
      hintCode: classifyHint(detail),
    })
  }

  const parsed = parsePorcelainV2(status.stdout)
  const headProbe = await runGit(root, ['rev-parse', '--verify', '--quiet', 'HEAD'], { executable })
  const hasHead = headProbe.ok
  let head = null
  if (parsed.detached && hasHead) {
    const short = await runGit(root, ['rev-parse', '--short=7', 'HEAD'], { executable })
    if (short.ok) head = short.stdout.trim()
  }

  return {
    repo: true,
    root,
    branch: parsed.branch,
    detached: parsed.detached,
    head,
    hasHead,
    upstream: parsed.upstream,
    ahead: parsed.ahead,
    behind: parsed.behind,
    changes: parsed.changes,
    staged: parsed.staged,
    unstaged: parsed.unstaged,
    untracked: parsed.untracked,
    conflicted: parsed.conflicted,
  }
}

async function requireRepo(workspacePath, executable) {
  const status = await getRepoStatus(workspacePath, executable)
  if (!status.repo) {
    throw new GitToolError('NOT_REPO', 'The selected workspace is not a Git working tree.')
  }
  return status
}

/**
 * Return local branches, most recently committed first, with the current
 * branch moved to the top.
 */
export async function listLocalBranches(workspacePath, executable = 'git') {
  const status = await requireRepo(workspacePath, executable)
  const refs = await runGit(status.root, [
    'for-each-ref', '--sort=-committerdate', '--format=%(refname:short)%00%(HEAD)', 'refs/heads/',
  ], { executable })
  if (!refs.ok) {
    const detail = gitDetail(refs)
    throw new GitToolError('BRANCHES_FAILED', 'Could not list local branches.', {
      detail,
      hintCode: classifyHint(detail),
    })
  }
  const branches = []
  for (const line of refs.stdout.split(/\r?\n/)) {
    if (line === '') continue
    const separator = line.indexOf('\0')
    const name = separator === -1 ? line : line.slice(0, separator)
    const marker = separator === -1 ? '' : line.slice(separator + 1)
    if (name !== '') branches.push({ name, current: marker === '*' })
  }
  branches.sort((left, right) => Number(right.current) - Number(left.current))
  return branches
}

function assertBranchName(branch) {
  if (typeof branch !== 'string' || branch === '' || branch.length > 255
    || branch.startsWith('-') || /[\u0000-\u001f\u007f]/.test(branch)) {
    throw new GitToolError('INVALID_BRANCH', 'The branch name is not valid.')
  }
}

/**
 * Switch to an existing local branch with `git switch --no-guess`.
 * A dirty worktree is allowed when Git itself permits the switch.
 */
export async function switchBranch(workspacePath, branch, executable = 'git') {
  assertBranchName(branch)
  const before = await requireRepo(workspacePath, executable)
  if (!before.detached && before.branch === branch) {
    return { switched: false, branch, status: before }
  }

  const branches = await listLocalBranches(before.root, executable)
  if (!branches.some(entry => entry.name === branch)) {
    throw new GitToolError('BRANCH_NOT_FOUND', 'The local branch was not found.', {
      params: { branch },
    })
  }

  const switched = await runGit(before.root, ['switch', '--no-guess', branch], { executable })
  if (!switched.ok) {
    const detail = gitDetail(switched)
    let hintCode = classifyHint(detail)
    if (hintCode === undefined && /would be overwritten|local changes|commit your changes or stash them/i.test(detail)) {
      hintCode = 'STASH_CHANGES'
    }
    throw new GitToolError('SWITCH_FAILED', 'Git could not switch branches.', { detail, hintCode })
  }

  const status = await getRepoStatus(before.root, executable)
  return { switched: true, branch, status }
}
