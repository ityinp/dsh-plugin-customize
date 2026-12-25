window.__ModuleLoader__.load({
  id: 'dsh-plugin-customize-git',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const h = React.createElement
    const {
      useState, useEffect, useRef, useCallback, useMemo, useSyncExternalStore,
    } = React

    const NS = 'git-workspace-toolbox'
    const POLL_MS = 15_000
    const COMMIT_PROMPT = '提交代码并推送'

    const DICTS = {
      zh: {
        'branch.switch': '切换分支',
        'branch.menuLabel': '切换 Git 分支',
        'branch.filter': '筛选分支…',
        'branch.loading': '正在读取分支…',
        'branch.none': '尚无本地分支，请先创建首次提交。',
        'branch.empty': '没有匹配的分支',
        'branch.refresh': '刷新分支列表',
        'branch.current': '当前',
        'branch.clean': '工作区干净',
        'branch.changes': '{count} 处更改',
        'branch.ahead': '领先 {count}',
        'branch.behind': '落后 {count}',
        'branch.noUpstream': '未设置上游分支',
        'branch.upToDate': '已与远程同步',
        'branch.switched': '已切换到分支 {branch}',
        'prompt.button': '提交代码并推送',
        'prompt.buttonShort': '提交并推送',
        'prompt.busy': '正在发送…',
        'prompt.tooltip': '向 AI 发送提示词「提交代码并推送」',
        'prompt.sent': '已发送提示词「提交代码并推送」给 AI',
        'prompt.failed': '发送提示词失败',
        'status.unavailable': 'Git 状态不可用',
        'status.stale': '刷新 Git 状态失败，当前显示可能已过期',
        'status.retry': '点击重试',
        'notice.close': '关闭通知',
        'error.NETWORK': '无法连接插件服务，请刷新页面后重试。',
        'error.INVALID_RESPONSE': '插件返回了无法识别的数据。',
        'error.generic': '操作失败',
        'error.INVALID_REQUEST': '请求参数无效。',
        'error.INVALID_BRANCH': '分支名称无效。',
        'error.BRANCH_NOT_FOUND': '找不到本地分支 {branch}。',
        'error.WORKSPACE_NOT_FOUND': '找不到所选工作区，可能已被移除。',
        'error.NOT_REPO': '所选工作区不是 Git 仓库。',
        'error.GIT_NOT_FOUND': '找不到 Git 可执行文件，请确认已安装 Git 并加入 PATH。',
        'error.GIT_UNAVAILABLE': '无法读取该工作区的 Git 状态。',
        'error.STATUS_FAILED': '读取 Git 状态失败。',
        'error.BRANCHES_FAILED': '读取分支列表失败。',
        'error.SWITCH_FAILED': '切换分支失败。',
        'error.SESSION_UNAVAILABLE': '找不到当前会话，无法发送提示词。',
        'error.CONVERSATION_UNAVAILABLE': '当前会话的输入服务不可用，无法发送提示词。',
        'error.INTERNAL_ERROR': '插件发生内部错误，请稍后重试。',
        'error.FORBIDDEN': '只有本机用户可以使用 Git 工作区工具箱。',
        'error.UNKNOWN_ACTION': '插件收到未知操作。',
        'error.BAD_JSON': '请求数据格式无效。',
        'error.METHOD_NOT_ALLOWED': '不支持的请求方式。',
        'error.PAYLOAD_TOO_LARGE': '请求内容过大。',
        'error.UNSUPPORTED_MEDIA_TYPE': '请求格式不受支持。',
        'error.BAD_ORIGIN': '已拒绝跨站请求。',
        'hint.INDEX_LOCKED': '另一个 Git 操作可能正在进行，请稍后重试。',
        'hint.STASH_CHANGES': '请先提交或暂存当前更改后再切换分支。',
      },
      en: {
        'branch.switch': 'Switch branch',
        'branch.menuLabel': 'Switch Git branch',
        'branch.filter': 'Filter branches…',
        'branch.loading': 'Loading branches…',
        'branch.none': 'No local branches yet. Create the first commit first.',
        'branch.empty': 'No matching branches',
        'branch.refresh': 'Refresh branches',
        'branch.current': 'Current',
        'branch.clean': 'Working tree clean',
        'branch.changes': 'Changes: {count}',
        'branch.ahead': '{count} ahead',
        'branch.behind': '{count} behind',
        'branch.noUpstream': 'No upstream branch',
        'branch.upToDate': 'Up to date with remote',
        'branch.switched': 'Switched to branch {branch}',
        'prompt.button': 'Commit & push',
        'prompt.buttonShort': 'Push',
        'prompt.busy': 'Sending…',
        'prompt.tooltip': 'Send the prompt “提交代码并推送” to the AI',
        'prompt.sent': 'Sent “提交代码并推送” to the AI',
        'prompt.failed': 'Could not send the prompt',
        'status.unavailable': 'Git status unavailable',
        'status.stale': 'Could not refresh Git status; the information shown may be stale',
        'status.retry': 'Click to retry',
        'notice.close': 'Dismiss notification',
        'error.NETWORK': 'Could not reach the plugin service. Refresh the page and try again.',
        'error.INVALID_RESPONSE': 'The plugin returned an unexpected response.',
        'error.generic': 'The operation failed.',
        'error.INVALID_REQUEST': 'The request is invalid.',
        'error.INVALID_BRANCH': 'The branch name is not valid.',
        'error.BRANCH_NOT_FOUND': 'Local branch {branch} was not found.',
        'error.WORKSPACE_NOT_FOUND': 'The selected workspace could not be found; it may have been removed.',
        'error.NOT_REPO': 'The selected workspace is not a Git repository.',
        'error.GIT_NOT_FOUND': 'Git could not be found. Make sure Git is installed and available on PATH.',
        'error.GIT_UNAVAILABLE': 'Git could not read this workspace.',
        'error.STATUS_FAILED': 'Could not read Git status.',
        'error.BRANCHES_FAILED': 'Could not read the branch list.',
        'error.SWITCH_FAILED': 'Could not switch branches.',
        'error.SESSION_UNAVAILABLE': 'The current session is unavailable; the prompt was not sent.',
        'error.CONVERSATION_UNAVAILABLE': 'The conversation input service is unavailable; the prompt was not sent.',
        'error.INTERNAL_ERROR': 'The plugin hit an internal error. Try again shortly.',
        'error.FORBIDDEN': 'Only the local owner may use the Git workspace toolbox.',
        'error.UNKNOWN_ACTION': 'The plugin received an unknown action.',
        'error.BAD_JSON': 'The request data is not valid.',
        'error.METHOD_NOT_ALLOWED': 'This request method is not supported.',
        'error.PAYLOAD_TOO_LARGE': 'The request is too large.',
        'error.UNSUPPORTED_MEDIA_TYPE': 'This request format is not supported.',
        'error.BAD_ORIGIN': 'Cross-origin requests are not accepted.',
        'hint.INDEX_LOCKED': 'Another Git operation may be in progress. Try again shortly.',
        'hint.STASH_CHANGES': 'Commit or stash the current changes before switching branches.',
      },
    }

    const CSS = [
      '.gwt-root { display: inline-flex; align-items: center; gap: 2px; min-width: 0; }',
      '.gwt-btn { appearance: none; display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 8px; border: none; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 13px; line-height: 20px; font-weight: 500; cursor: pointer; white-space: nowrap; transition: background-color .12s ease; }',
      '.gwt-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }',
      '.gwt-branch[aria-expanded="true"] { background: var(--dsw-alias-bg-layer-2); }',
      '.gwt-btn:focus-visible, .gwt-icon-btn:focus-visible, .gwt-item:focus-visible, .gwt-toast-close:focus-visible, .gwt-retry:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }',
      '.gwt-btn:disabled { cursor: not-allowed; opacity: .48; }',
      '.gwt-root-composer { flex: 0 1 auto; }',
      '.gwt-root-hero .gwt-branch { max-width: 220px; }',
      '.gwt-root-composer .gwt-branch { max-width: 180px; }',
      '.gwt-branch { min-width: 0; }',
      '.gwt-branch-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
      '.gwt-branch-icon { flex: none; }',
      '.gwt-dirty-dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary); }',
      '.gwt-chevron { flex: none; color: var(--dsw-alias-label-secondary); }',
      '.gwt-commit { flex: none; border: 0.5px solid var(--dsw-alias-border-l2); color: var(--dsw-alias-brand-primary); padding: 0 10px; gap: 5px; }',
      '.gwt-commit-short { display: none; }',
      '.gwt-count { min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 16px; font-weight: 500; text-align: center; font-variant-numeric: tabular-nums; }',
      '.gwt-spinner { flex: none; width: 12px; height: 12px; border: 1.5px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: gwt-spin .7s linear infinite; }',
      '@keyframes gwt-spin { to { transform: rotate(360deg); } }',
      '@media (prefers-reduced-motion: reduce) { .gwt-spinner { animation-duration: 1.8s; } }',
      '.gwt-error-chip { color: var(--dsw-alias-state-error-primary); gap: 5px; font-size: 12px; }',
      '.gwt-menu { position: fixed; z-index: 10000; display: flex; flex-direction: column; overflow: hidden; width: 288px; max-width: calc(100vw - 16px); box-sizing: border-box; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 12px; background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); box-shadow: 0 10px 30px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent); font-family: inherit; font-size: 13px; line-height: 20px; }',
      '.gwt-menu-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 8px 4px 12px; flex: none; }',
      '.gwt-menu-title { font-size: 12px; line-height: 18px; font-weight: 600; color: var(--dsw-alias-label-secondary); }',
      '.gwt-icon-btn { appearance: none; display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0; border: none; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }',
      '.gwt-icon-btn:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }',
      '.gwt-icon-btn:disabled { cursor: default; opacity: .6; }',
      '.gwt-filter-wrap { padding: 0 8px 6px; flex: none; }',
      '.gwt-filter { box-sizing: border-box; width: 100%; height: 28px; padding: 0 8px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 6px; outline: none; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; }',
      '.gwt-filter::placeholder { color: var(--dsw-alias-label-secondary); }',
      '.gwt-filter:focus { border-color: var(--dsw-alias-brand-primary); outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -1px; }',
      '.gwt-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 2px 4px 4px; }',
      '.gwt-item { appearance: none; display: flex; align-items: center; gap: 6px; width: 100%; min-height: 30px; padding: 4px 8px; border: none; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 20px; text-align: left; cursor: pointer; }',
      '.gwt-item:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); }',
      '.gwt-item:disabled { cursor: default; }',
      '.gwt-item-current { color: var(--dsw-alias-brand-primary); font-weight: 500; }',
      '.gwt-item-check { flex: none; width: 16px; height: 16px; display: inline-flex; align-items: center; justify-content: center; }',
      '.gwt-item-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
      '.gwt-item-tag { flex: none; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); font-weight: 400; }',
      '.gwt-menu-state { padding: 16px 12px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; display: flex; align-items: center; gap: 8px; }',
      '.gwt-menu-state-error { color: var(--dsw-alias-state-error-primary); flex-direction: column; align-items: flex-start; gap: 6px; }',
      '.gwt-retry { appearance: none; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 6px; background: transparent; color: var(--dsw-alias-label-primary); padding: 2px 8px; font: inherit; font-size: 12px; line-height: 18px; cursor: pointer; }',
      '.gwt-retry:hover { background: var(--dsw-alias-bg-layer-2); }',
      '.gwt-menu-foot { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 12px; border-top: 0.5px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }',
      '.gwt-foot-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
      '.gwt-toast { position: fixed; left: 50%; top: 84px; transform: translateX(-50%); z-index: 10001; box-sizing: border-box; max-width: min(560px, calc(100vw - 32px)); display: flex; align-items: flex-start; gap: 8px; padding: 10px 10px 10px 12px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 10px; background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); box-shadow: 0 10px 30px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent); font-family: inherit; font-size: 13px; line-height: 20px; }',
      '.gwt-toast-error { border-color: var(--dsw-alias-state-error-primary); }',
      '.gwt-toast-icon { flex: none; margin-top: 2px; }',
      '.gwt-toast-success .gwt-toast-icon { color: var(--dsw-alias-state-success-primary); }',
      '.gwt-toast-error .gwt-toast-icon { color: var(--dsw-alias-state-error-primary); }',
      '.gwt-toast-info .gwt-toast-icon { color: var(--dsw-alias-brand-primary); }',
      '.gwt-toast-text { flex: 1; min-width: 0; overflow-wrap: anywhere; }',
      '.gwt-toast-close { appearance: none; flex: none; display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; margin: -1px 0 0 0; padding: 0; border: none; border-radius: 5px; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; }',
      '.gwt-toast-close:hover { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }',
      '@media (max-width: 980px) { .gwt-root-hero .gwt-commit-label { display: none; } .gwt-root-hero .gwt-commit-short { display: inline; } .gwt-root-hero .gwt-commit { padding: 0 7px; } .gwt-root-hero .gwt-branch { max-width: 150px; } }',
      '@container (max-width: 760px) { .gwt-root-composer .gwt-commit-label { display: none; } .gwt-root-composer .gwt-commit-short { display: inline; } .gwt-root-composer .gwt-commit { padding: 0 7px; } .gwt-root-composer .gwt-branch { max-width: 120px; } }',
      '@media (max-width: 640px) { .gwt-root-hero .gwt-branch { max-width: 110px; } }',
    ].join('\n')

    function SvgIcon({ size = 16, className, children }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        className,
      }, children)
    }

    function IconBranch({ size = 15, className }) {
      return h(SvgIcon, { size, className },
        h('circle', { cx: 6, cy: 6, r: 2.2 }),
        h('circle', { cx: 6, cy: 18, r: 2.2 }),
        h('circle', { cx: 18, cy: 6, r: 2.2 }),
        h('path', { d: 'M6 8.2v7.6' }),
        h('path', { d: 'M18 8.2c0 4.3-3.2 6.8-8.4 6.8' }),
      )
    }

    function IconChevron({ size = 12, className }) {
      return h(SvgIcon, { size, className }, h('path', { d: 'm6 9 6 6 6-6' }))
    }

    function IconUpload({ size = 15 }) {
      return h(SvgIcon, { size },
        h('path', { d: 'M12 16V4' }),
        h('path', { d: 'm7 9 5-5 5 5' }),
        h('path', { d: 'M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3' }),
      )
    }

    function IconCheck({ size = 14 }) {
      return h(SvgIcon, { size }, h('path', { d: 'm5 12 4 4L19 6' }))
    }

    function IconRefresh({ size = 14 }) {
      return h(SvgIcon, { size },
        h('path', { d: 'M20 11a8 8 0 0 0-14.9-3M4 4v4h4' }),
        h('path', { d: 'M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4' }),
      )
    }

    function IconAlert({ size = 16, className }) {
      return h(SvgIcon, { size, className },
        h('circle', { cx: 12, cy: 12, r: 9 }),
        h('path', { d: 'M12 7.5v5' }),
        h('path', { d: 'M12 16.3h.01' }),
      )
    }

    function IconSuccess({ size = 16, className }) {
      return h(SvgIcon, { size, className },
        h('circle', { cx: 12, cy: 12, r: 9 }),
        h('path', { d: 'm8 12 2.7 2.7L16 9.3' }),
      )
    }

    function IconInfo({ size = 16, className }) {
      return h(SvgIcon, { size, className },
        h('circle', { cx: 12, cy: 12, r: 9 }),
        h('path', { d: 'M12 11v5' }),
        h('path', { d: 'M12 7.5h.01' }),
      )
    }

    function IconClose({ size = 14 }) {
      return h(SvgIcon, { size }, h('path', { d: 'm6 6 12 12M18 6 6 18' }))
    }

    function describeError(error, t) {
      const code = error && typeof error.code === 'string' ? error.code : 'generic'
      const key = `error.${code}`
      const params = error && error.params && typeof error.params === 'object' ? error.params : undefined
      const translated = t(key, params)
      let result = translated === key ? ((error && error.message) || t('error.generic')) : translated
      if (error && typeof error.detail === 'string' && error.detail !== '') result += ` ${error.detail}`
      if (error && typeof error.hintCode === 'string') {
        const hintKey = `hint.${error.hintCode}`
        const hint = t(hintKey)
        if (hint !== hintKey) result += ` ${hint}`
      }
      return result
    }

    function describePromptError(error, t) {
      if (error && typeof error.code === 'string') {
        const key = `error.${error.code}`
        const translated = t(key)
        if (translated !== key) return translated
      }
      if (error && typeof error.message === 'string' && error.message !== '') return error.message
      return String(error)
    }

    async function callHost(action, payload) {
      let response
      try {
        response = await fetch(new URL('api/dsh-plugin-customize-git', document.baseURI).href, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action, ...payload }),
        })
      } catch (cause) {
        const error = new Error('Failed to reach the Git workspace toolbox service.')
        error.code = 'NETWORK'
        error.cause = cause
        throw error
      }

      let data
      try {
        data = await response.json()
      } catch {
        const error = new Error(`HTTP ${response.status}`)
        error.code = 'INVALID_RESPONSE'
        error.status = response.status
        throw error
      }

      if (!response.ok || !data || data.ok !== true) {
        const info = data && typeof data === 'object' && data.error && typeof data.error === 'object' ? data.error : {}
        const error = new Error(typeof info.message === 'string' ? info.message : `HTTP ${response.status}`)
        error.code = typeof info.code === 'string' ? info.code : 'generic'
        error.status = response.status
        if (typeof info.detail === 'string') error.detail = info.detail
        if (typeof info.hintCode === 'string') error.hintCode = info.hintCode
        if (info.params && typeof info.params === 'object') error.params = info.params
        error.data = data
        throw error
      }
      return data
    }

    function computeMenuPosition(rect) {
      const margin = 8
      const gap = 6
      const width = Math.min(288, window.innerWidth - margin * 2)
      const left = Math.min(Math.max(rect.left, margin), Math.max(margin, window.innerWidth - width - margin))
      const below = window.innerHeight - rect.bottom - gap - margin
      const above = rect.top - gap - margin
      const placeAbove = below < 240 && above > below
      const available = placeAbove ? above : below
      return {
        left,
        top: placeAbove ? undefined : rect.bottom + gap,
        bottom: placeAbove ? window.innerHeight - rect.top + gap : undefined,
        maxHeight: Math.min(420, Math.max(140, available)),
        width,
      }
    }

    function formatCount(count) {
      return count > 99 ? '99+' : String(count)
    }

    function footerRight(status, t) {
      if (!status.upstream) return t('branch.noUpstream')
      const parts = []
      if (status.ahead > 0) parts.push(t('branch.ahead', { count: status.ahead }))
      if (status.behind > 0) parts.push(t('branch.behind', { count: status.behind }))
      return parts.length > 0 ? parts.join(' · ') : t('branch.upToDate')
    }

    // The bottom composer toolbar slot is shared by the blank Hero composer
    // and the docked conversation composer. Show these controls only after the
    // blank Hero phase ends, so the Hero shows them once, in hero.options.
    function ConversationToolbarControls(props) {
      const { useSession, useConversation } = props
      const session = useSession((snapshot) => snapshot)
      const conversation = useConversation((snapshot) => snapshot)
      if (!session || !conversation) return null
      const active = (conversation.activeTargets && conversation.activeTargets.size > 0)
        || (!session.blank && !session.awaitingFirstTurn)
        || session.running
      if (!active && !session.promptAttempted) return null
      return h(GitToolbox, { ...props, variant: 'composer' })
    }

    function NoticeToast({ notice, t }) {
      if (notice === null) return null
      const NoticeIcon = notice.kind === 'success' ? IconSuccess : (notice.kind === 'info' ? IconInfo : IconAlert)
      return createPortal(h('div', {
        className: `gwt-toast gwt-toast-${notice.kind}`,
        role: notice.kind === 'error' ? 'alert' : 'status',
        'aria-atomic': 'true',
      },
        h(NoticeIcon, { size: 16, className: 'gwt-toast-icon' }),
        h('span', { className: 'gwt-toast-text' }, notice.message),
        h('button', {
          type: 'button',
          className: 'gwt-toast-close',
          'aria-label': t('notice.close'),
          title: t('notice.close'),
          onClick: () => { notice.onClose?.() },
        }, h(IconClose, { size: 14 })),
      ), document.body)
    }

    function GitToolbox(props) {
      const {
        sessionId, useWorkspaces, t, subscribeLocale, getLocaleSnapshot, sendPrompt,
      } = props
      const variant = props.variant === 'composer' ? 'composer' : 'hero'
      const rootClass = `gwt-root gwt-root-${variant}`

      const workspaceId = useWorkspaces((state) => {
        if (!state || !Array.isArray(state.items) || typeof sessionId !== 'string') return null
        const workspace = state.items.find((item) => (
          Array.isArray(item.sessionIds) && item.sessionIds.includes(sessionId)
        ))
        return workspace ? workspace.workspaceId : null
      })

      useSyncExternalStore(subscribeLocale, getLocaleSnapshot)

      const [status, setStatus] = useState(null)
      const [loadError, setLoadError] = useState(null)
      const [branches, setBranches] = useState(null)
      const [branchesLoading, setBranchesLoading] = useState(false)
      const [branchesError, setBranchesError] = useState(null)
      const [menuOpen, setMenuOpen] = useState(false)
      const [menuPos, setMenuPos] = useState(null)
      const [filter, setFilter] = useState('')
      const [switching, setSwitching] = useState(null)
      const [promptSending, setPromptSending] = useState(false)
      const [notice, setNotice] = useState(null)
      const busy = switching !== null || promptSending ? 'busy' : null

      const statusRef = useRef(null)
      statusRef.current = status
      const busyRef = useRef(false)
      busyRef.current = busy !== null
      const workspaceIdRef = useRef(workspaceId)
      workspaceIdRef.current = workspaceId
      const sessionIdRef = useRef(sessionId)
      sessionIdRef.current = sessionId
      const requestSeq = useRef(0)
      const triggerRef = useRef(null)
      const menuRef = useRef(null)
      const focusedOnOpen = useRef(false)
      const lastSilentErrorRef = useRef(null)
      const refocusAfterSwitch = useRef(false)

      const fetchStatus = useCallback(async (wsId, silent) => {
        const seq = ++requestSeq.current
        try {
          const data = await callHost('status', { workspaceId: wsId })
          if (seq !== requestSeq.current || workspaceIdRef.current !== wsId) return
          if (data.repo === true && data.status && typeof data.status === 'object') {
            setStatus({ repo: true, ...data.status })
            setLoadError(null)
            lastSilentErrorRef.current = null
          } else {
            setStatus({ repo: false })
            setLoadError(null)
            lastSilentErrorRef.current = null
            setMenuOpen(false)
            setBranches(null)
          }
        } catch (error) {
          if (seq !== requestSeq.current || workspaceIdRef.current !== wsId) return
          const message = describeError(error, t)
          if (!silent || statusRef.current === null) {
            if (!silent) setStatus(null)
            setLoadError(message)
            if (!silent) {
              lastSilentErrorRef.current = null
              setNotice({ kind: 'error', message: `${t('status.unavailable')}: ${message}` })
            }
          } else if (lastSilentErrorRef.current !== message) {
            lastSilentErrorRef.current = message
            setNotice({ kind: 'error', message: `${t('status.stale')}: ${message}` })
          }
        }
      }, [t])

      const loadBranches = useCallback(async (wsId) => {
        setBranchesLoading(true)
        setBranchesError(null)
        try {
          const data = await callHost('branches', { workspaceId: wsId })
          if (workspaceIdRef.current !== wsId) return
          if (data.repo === false) {
            setStatus({ repo: false })
            setMenuOpen(false)
            setBranches(null)
            return
          }
          setBranches(Array.isArray(data.branches) ? data.branches : [])
        } catch (error) {
          if (workspaceIdRef.current !== wsId) return
          setBranchesError(describeError(error, t))
        } finally {
          if (workspaceIdRef.current === wsId) setBranchesLoading(false)
        }
      }, [t])

      // Reset on workspace change and fetch the initial repository status.
      useEffect(() => {
        requestSeq.current += 1
        setStatus(null)
        setLoadError(null)
        setBranches(null)
        setBranchesError(null)
        setBranchesLoading(false)
        setMenuOpen(false)
        setMenuPos(null)
        setFilter('')
        setSwitching(null)
        setPromptSending(false)
        setNotice(null)
        lastSilentErrorRef.current = null
        refocusAfterSwitch.current = false
        if (typeof workspaceId !== 'string' || workspaceId === '') {
          return () => { requestSeq.current += 1 }
        }
        void fetchStatus(workspaceId, false)
        return () => { requestSeq.current += 1 }
      }, [workspaceId, sessionId, fetchStatus])

      // Refresh on focus, visibility, and a slow visible-tab poll.
      useEffect(() => {
        if (typeof workspaceId !== 'string' || workspaceId === '') return undefined
        const refresh = () => {
          if (document.visibilityState !== 'visible' || busyRef.current) return
          void fetchStatus(workspaceId, true)
        }
        const timer = setInterval(refresh, POLL_MS)
        const onFocus = () => {
          if (busyRef.current) return
          void fetchStatus(workspaceId, true)
        }
        const onVisibility = () => {
          if (document.visibilityState === 'visible' && !busyRef.current) {
            void fetchStatus(workspaceId, true)
          }
        }
        window.addEventListener('focus', onFocus)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          clearInterval(timer)
          window.removeEventListener('focus', onFocus)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, [workspaceId, fetchStatus])

      // Success and informational notices fade on their own; errors stay until dismissed.
      useEffect(() => {
        if (!notice || notice.kind === 'error') return undefined
        const timer = setTimeout(() => {
          setNotice((current) => (current === notice ? null : current))
        }, 4500)
        return () => clearTimeout(timer)
      }, [notice])

      // Close the portal menu on outside pointer input, Escape, or viewport resize.
      useEffect(() => {
        if (!menuOpen) return undefined
        const onPointerDown = (event) => {
          const target = event.target
          if (menuRef.current && menuRef.current.contains(target)) return
          if (triggerRef.current && triggerRef.current.contains(target)) return
          setMenuOpen(false)
        }
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            setMenuOpen(false)
            triggerRef.current?.focus()
            return
          }
          if (event.key === 'Tab') {
            const trigger = triggerRef.current
            if (trigger && !trigger.disabled) {
              event.preventDefault()
              setMenuOpen(false)
              trigger.focus()
            }
          }
        }
        const onResize = () => setMenuOpen(false)
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown)
        window.addEventListener('resize', onResize)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown)
          window.removeEventListener('resize', onResize)
        }
      }, [menuOpen])

      // Put keyboard focus inside the menu once its contents are ready.
      useEffect(() => {
        if (!menuOpen) {
          focusedOnOpen.current = false
          return
        }
        if (focusedOnOpen.current) return
        if (branches === null && branchesError === null) return
        const menu = menuRef.current
        if (!menu) return
        const filterInput = menu.querySelector('.gwt-filter')
        if (filterInput) {
          filterInput.focus()
          focusedOnOpen.current = true
          return
        }
        const target = menu.querySelector('.gwt-item-current')
          || menu.querySelector('.gwt-item')
          || menu.querySelector('.gwt-retry')
          || menu.querySelector('.gwt-icon-btn')
        if (target) {
          target.focus()
          focusedOnOpen.current = true
        }
      }, [menuOpen, branches, branchesError])

      // The trigger is disabled while a switch is in flight; return focus once
      // the switch settles and the trigger is interactive again.
      useEffect(() => {
        if (switching === null && refocusAfterSwitch.current) {
          refocusAfterSwitch.current = false
          triggerRef.current?.focus()
        }
      }, [switching])

      const visibleBranches = useMemo(() => {
        const list = Array.isArray(branches) ? branches : []
        const query = filter.trim().toLowerCase()
        if (query === '') return list
        return list.filter((item) => (
          typeof item.name === 'string' && item.name.toLowerCase().includes(query)
        ))
      }, [branches, filter])

      function toggleMenu() {
        if (busy !== null) return
        if (menuOpen) {
          setMenuOpen(false)
          return
        }
        const rect = triggerRef.current?.getBoundingClientRect()
        if (!rect) return
        setMenuPos(computeMenuPosition(rect))
        setFilter('')
        setBranchesError(null)
        focusedOnOpen.current = false
        setMenuOpen(true)
        if (typeof workspaceId === 'string' && workspaceId !== '') {
          void loadBranches(workspaceId)
          void fetchStatus(workspaceId, true)
        }
      }

      async function handleSwitch(name) {
        if (busy !== null || typeof workspaceId !== 'string') return
        if (status && !status.detached && status.branch === name) {
          setMenuOpen(false)
          triggerRef.current?.focus()
          return
        }
        const wsId = workspaceId
        setSwitching(name)
        setNotice(null)
        try {
          const data = await callHost('switch', { workspaceId: wsId, branch: name })
          if (workspaceIdRef.current !== wsId) return
          if (data.status && typeof data.status === 'object') {
            setStatus({ repo: true, ...data.status })
          } else {
            void fetchStatus(wsId, true)
          }
          setBranches((previous) => {
            if (!Array.isArray(previous)) return previous
            const next = previous.map((item) => ({ ...item, current: item.name === name }))
            next.sort((left, right) => Number(right.current) - Number(left.current))
            return next
          })
          refocusAfterSwitch.current = true
          setMenuOpen(false)
          setNotice({ kind: 'success', message: t('branch.switched', { branch: name }) })
        } catch (error) {
          if (workspaceIdRef.current !== wsId) return
          setNotice({ kind: 'error', message: describeError(error, t) })
          void fetchStatus(wsId, true)
          if (error && error.code === 'BRANCH_NOT_FOUND') void loadBranches(wsId)
        } finally {
          if (workspaceIdRef.current === wsId) {
            setSwitching(null)
          }
        }
      }

      async function handleSendPrompt() {
        if (busy !== null || typeof sessionId !== 'string' || sessionId === '') return
        const sendingSessionId = sessionId
        setPromptSending(true)
        setNotice(null)
        try {
          await sendPrompt(sendingSessionId)
          if (sessionIdRef.current !== sendingSessionId) return
          setNotice({ kind: 'success', message: t('prompt.sent') })
        } catch (error) {
          if (sessionIdRef.current !== sendingSessionId) return
          setNotice({
            kind: 'error',
            message: `${t('prompt.failed')}: ${describePromptError(error, t)}`,
          })
        } finally {
          if (sessionIdRef.current === sendingSessionId) setPromptSending(false)
        }
      }

      function onMenuKeyDown(event) {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
        const menu = menuRef.current
        if (!menu) return
        const items = Array.from(menu.querySelectorAll('.gwt-item:not(:disabled)'))
        if (items.length === 0) return
        const index = items.indexOf(document.activeElement)
        const next = event.key === 'ArrowDown'
          ? (index < 0 ? 0 : (index + 1) % items.length)
          : (index <= 0 ? items.length - 1 : index - 1)
        event.preventDefault()
        items[next]?.focus()
      }

      if (typeof workspaceId !== 'string' || workspaceId === '') return null

      if (status === null && loadError !== null) {
        return h(React.Fragment, null,
          h('div', { className: rootClass },
            h('button', {
              type: 'button',
              className: 'gwt-btn gwt-error-chip',
              title: `${loadError} · ${t('status.retry')}`,
              'aria-label': `${t('status.unavailable')}: ${loadError}. ${t('status.retry')}`,
              onClick: () => {
                setLoadError(null)
                setNotice(null)
                void fetchStatus(workspaceId, false)
              },
            },
              h(IconAlert, { size: 14 }),
              h('span', null, t('status.unavailable')),
            ),
          ),
          h(NoticeToast, { notice: notice && { ...notice, onClose: () => setNotice(null) }, t }),
        )
      }

      if (!status || status.repo !== true) return null

      const isDetached = status.detached === true || !status.branch
      const branchLabel = isDetached
        ? (status.head ? `HEAD@${status.head}` : 'HEAD')
        : status.branch
      const promptTitle = promptSending ? t('prompt.busy') : t('prompt.tooltip')

      let branchTitle = t('branch.menuLabel')
      let branchAria = `${t('branch.menuLabel')}: ${branchLabel}`
      if (status.repo) {
        const parts = [t('branch.menuLabel'), branchLabel]
        if (status.changes > 0) parts.push(t('branch.changes', { count: status.changes }))
        branchTitle = parts.join(' · ')
        if (status.changes > 0) {
          branchAria += `, ${t('branch.changes', { count: status.changes })}`
        }
      }
      const promptAria = status.changes > 0
        ? `${t('prompt.button')} (${t('branch.changes', { count: status.changes })})`
        : t('prompt.button')

      const controls = h('div', { className: rootClass },
        h('button', {
          ref: triggerRef,
          type: 'button',
          className: 'gwt-btn gwt-branch',
          'aria-haspopup': 'dialog',
          'aria-expanded': menuOpen ? 'true' : 'false',
          'aria-label': branchAria,
          title: branchTitle,
          disabled: busy !== null,
          onClick: toggleMenu,
        },
          h(IconBranch, { className: 'gwt-branch-icon' }),
          h('span', { className: 'gwt-branch-name' }, branchLabel),
          status.changes > 0 ? h('span', { className: 'gwt-dirty-dot', 'aria-hidden': 'true' }) : null,
          h(IconChevron, { className: 'gwt-chevron' }),
        ),
        h('button', {
          type: 'button',
          className: 'gwt-btn gwt-commit',
          title: promptTitle,
          'aria-label': promptAria,
          'aria-busy': promptSending ? 'true' : 'false',
          disabled: busy !== null,
          onClick: () => { void handleSendPrompt() },
        },
          promptSending ? h('span', { className: 'gwt-spinner', 'aria-hidden': 'true' }) : h(IconUpload),
          h('span', { className: 'gwt-commit-label' }, promptSending ? t('prompt.busy') : t('prompt.button')),
          h('span', { className: 'gwt-commit-short' }, promptSending ? t('prompt.busy') : t('prompt.buttonShort')),
          status.changes > 0 && !promptSending
            ? h('span', { className: 'gwt-count', 'aria-hidden': 'true' }, formatCount(status.changes))
            : null,
        ),
      )

      let menu = null
      if (menuOpen && menuPos) {
        const showFilter = Array.isArray(branches) && branches.length > 6
        let listContent
        if (branchesError !== null) {
          listContent = h('div', { className: 'gwt-menu-state gwt-menu-state-error', role: 'alert' },
            h('span', null, branchesError),
            h('button', {
              type: 'button',
              className: 'gwt-retry',
              onClick: () => { if (typeof workspaceId === 'string') void loadBranches(workspaceId) },
            }, t('status.retry')),
          )
        } else if (branches === null) {
          listContent = h('div', { className: 'gwt-menu-state', role: 'status' },
            h('span', { className: 'gwt-spinner', 'aria-hidden': 'true' }),
            h('span', null, t('branch.loading')),
          )
        } else if (branches.length === 0) {
          listContent = h('div', { className: 'gwt-menu-state' }, t('branch.none'))
        } else if (visibleBranches.length === 0) {
          listContent = h('div', { className: 'gwt-menu-state' }, t('branch.empty'))
        } else {
          listContent = h('div', { className: 'gwt-list', role: 'listbox', 'aria-label': t('branch.switch') },
            visibleBranches.map((item) => {
              const current = item.current === true
              const switchingThis = switching === item.name
              return h('button', {
                key: item.name,
                type: 'button',
                className: `gwt-item${current ? ' gwt-item-current' : ''}`,
                role: 'option',
                'aria-selected': current ? 'true' : 'false',
                title: item.name,
                disabled: busy !== null,
                onClick: () => { void handleSwitch(item.name) },
              },
                h('span', { className: 'gwt-item-check', 'aria-hidden': 'true' },
                  current ? h(IconCheck, { size: 14 }) : null,
                ),
                h('span', { className: 'gwt-item-name' }, item.name),
                switchingThis
                  ? h('span', { className: 'gwt-spinner', 'aria-hidden': 'true' })
                  : (current ? h('span', { className: 'gwt-item-tag' }, t('branch.current')) : null),
              )
            }),
          )
        }

        menu = createPortal(h('div', {
          ref: menuRef,
          className: 'gwt-menu',
          role: 'dialog',
          'aria-label': t('branch.menuLabel'),
          'aria-busy': busy !== null ? 'true' : 'false',
          style: {
            left: `${menuPos.left}px`,
            top: menuPos.top !== undefined ? `${menuPos.top}px` : 'auto',
            bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : 'auto',
            maxHeight: `${menuPos.maxHeight}px`,
            width: `${menuPos.width}px`,
          },
          onKeyDown: onMenuKeyDown,
        },
          h('div', { className: 'gwt-menu-head' },
            h('span', { className: 'gwt-menu-title' }, t('branch.switch')),
            h('button', {
              type: 'button',
              className: 'gwt-icon-btn',
              'aria-label': t('branch.refresh'),
              title: t('branch.refresh'),
              disabled: branchesLoading || busy !== null,
              onClick: () => { if (typeof workspaceId === 'string') void loadBranches(workspaceId) },
            }, h(IconRefresh, { size: 14 })),
          ),
          showFilter
            ? h('div', { className: 'gwt-filter-wrap' },
                h('input', {
                  type: 'search',
                  className: 'gwt-filter',
                  placeholder: t('branch.filter'),
                  'aria-label': t('branch.filter'),
                  autoComplete: 'off',
                  spellCheck: false,
                  value: filter,
                  onChange: (event) => setFilter(event.target.value),
                  onKeyDown: (event) => {
                    if (event.key !== 'Enter') return
                    event.preventDefault()
                    if (busy === null && visibleBranches.length > 0) {
                      void handleSwitch(visibleBranches[0].name)
                    }
                  },
                }),
              )
            : null,
          listContent,
          h('div', { className: 'gwt-menu-foot' },
            h('span', { className: 'gwt-foot-text' },
              status.changes > 0 ? t('branch.changes', { count: status.changes }) : t('branch.clean'),
            ),
            h('span', { className: 'gwt-foot-text' }, footerRight(status, t)),
          ),
        ), document.body)
      }

      return h(React.Fragment, null, controls, menu,
        h(NoticeToast, { notice: notice && { ...notice, onClose: () => setNotice(null) }, t }))
    }

    return {
      inject: ['slots', 'locale', 'sessions'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        const subscribeLocale = (listener) => ctx.locale.subscribe(listener)
        const getLocaleSnapshot = () => ctx.locale.getSnapshot()

        async function sendPrompt(sessionId) {
          const scope = ctx.sessions.scope(sessionId)
          if (scope === undefined) {
            const error = new Error('The current session is unavailable.')
            error.code = 'SESSION_UNAVAILABLE'
            throw error
          }
          const conversation = scope.get('conversation')
          if (!conversation || typeof conversation.send !== 'function') {
            const error = new Error('The conversation input service is unavailable.')
            error.code = 'CONVERSATION_UNAVAILABLE'
            throw error
          }
          await conversation.send(COMMIT_PROMPT)
        }

        ctx.effect(() => ctx.locale.register(NS, DICTS), 'git-workspace-toolbox: locale')

        ctx.effect(() => {
          const element = document.createElement('style')
          element.setAttribute('data-git-workspace-toolbox', '')
          element.textContent = CSS
          document.head.appendChild(element)
          return () => { element.remove() }
        }, 'git-workspace-toolbox: styles')

        const bound = { t, subscribeLocale, getLocaleSnapshot, sendPrompt }

        function BoundHeroControls(props) {
          return h(GitToolbox, {
            ...props,
            ...bound,
            variant: 'hero',
          })
        }

        function BoundToolbarControls(props) {
          return h(ConversationToolbarControls, {
            ...props,
            ...bound,
          })
        }

        ctx.slots.inject('conversation.hero.options', () => ctx.slots.register({
          name: 'conversation.hero.options',
          id: 'git-workspace-toolbox',
          order: 20,
        }, BoundHeroControls))

        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'git-workspace-toolbox',
          order: 20,
        }, BoundToolbarControls))
      },
    }
  },
})
