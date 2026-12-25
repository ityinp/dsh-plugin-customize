window.__ModuleLoader__.load({
  id: 'dsh-plugin-customize-session-path',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    // Scoped stylesheet: turn session rows that carry a path into two lines.
    // Anchored on the stable `data-row-key="session:<id>"` marker and our own
    // class; colors use host theme tokens. The trailing seat naturally hides
    // with the resting strip on hover, so a hover/focus override keeps the path
    // line visible while still hiding the time and pin so the action strip lays
    // out exactly as the host intends.
    const CSS = [
      '[data-row-key^="session:"][role="treeitem"]:has(.dsh-session-path-line) {',
      '  position: relative;',
      '  height: 48px;',
      '  padding-bottom: 16px;',
      '}',
      '.dsh-session-path-line {',
      '  position: absolute;',
      '  left: calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 3px) + 16px + var(--dsh-sidebar-label-gap, 6px) + var(--dsh-workspace-indent, 0px));',
      '  right: 8px;',
      '  bottom: 2px;',
      '  font-size: 11px;',
      '  line-height: 14px;',
      '  color: var(--dsw-alias-label-tertiary);',
      '  overflow: hidden;',
      '  text-overflow: ellipsis;',
      '  white-space: nowrap;',
      '  pointer-events: none;',
      '}',
      '@media (hover: hover) {',
      '  [data-row-key^="session:"][role="treeitem"]:has(.dsh-session-path-line):hover > span:has([data-slot="sidebar.session.row.trailing"]) {',
      '    display: inline-flex;',
      '  }',
      '  [data-row-key^="session:"][role="treeitem"]:has(.dsh-session-path-line):hover > span:has([data-slot="sidebar.session.row.trailing"]) > span:not([data-slot]) {',
      '    display: none;',
      '  }',
      '}',
      'html[data-input-modality="keyboard"] [data-row-key^="session:"][role="treeitem"]:has(.dsh-session-path-line):focus-within > span:has([data-slot="sidebar.session.row.trailing"]) {',
      '  display: inline-flex;',
      '}',
      'html[data-input-modality="keyboard"] [data-row-key^="session:"][role="treeitem"]:has(.dsh-session-path-line):focus-within > span:has([data-slot="sidebar.session.row.trailing"]) > span:not([data-slot]) {',
      '  display: none;',
      '}',
      /* While the row's own menu is open (trigger aria-expanded), keep the path
         line visible even when the pointer leaves the row into the menu. */
      '[data-row-key^="session:"][role="treeitem"]:has(.dsh-session-path-line):has([data-context-menu-trigger][aria-expanded="true"]) > span:has([data-slot="sidebar.session.row.trailing"]) {',
      '  display: inline-flex;',
      '}',
      '[data-row-key^="session:"][role="treeitem"]:has(.dsh-session-path-line):has([data-context-menu-trigger][aria-expanded="true"]) > span:has([data-slot="sidebar.session.row.trailing"]) > span:not([data-slot]) {',
      '  display: none;',
      '}',
    ].join('\n');

    // Mirror of selectSessionDirectory: projected workingDirectory first, then
    // the row's retained projection value, then the header cwd. Pure read of the
    // shared list snapshot; never binds or retains the session.
    function selectDirectory(state, sessionId) {
      const projected = state.projectionsBySession && state.projectionsBySession[sessionId];
      const values = projected && projected.values;
      if (values && typeof values.workingDirectory === 'string') return values.workingDirectory;
      const row = state.byId && state.byId[sessionId];
      if (row && row.projectionValues && typeof row.projectionValues.workingDirectory === 'string') {
        return row.projectionValues.workingDirectory;
      }
      if (row && typeof row.cwd === 'string' && row.cwd !== '') return row.cwd;
      return undefined;
    }

    function SessionPath({ sessionId, useSessions }) {
      const cwd = useSessions(state => selectDirectory(state, sessionId));
      if (!cwd) return null;
      return h('span', { className: 'dsh-session-path-line' }, cwd);
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.effect(() => {
          const el = document.createElement('style');
          el.setAttribute('data-session-path-sidebar', '');
          el.textContent = CSS;
          document.head.appendChild(el);
          return () => { el.remove(); };
        }, 'session-path-sidebar: styles');

        ctx.slots.inject('sidebar.session.row.trailing', () => ctx.slots.register({
          name: 'sidebar.session.row.trailing',
          id: 'session-path',
          order: 0,
        }, SessionPath));
      },
    };
  },
});