const en = {
  dashboard: {
    title: 'Dashboard',
  },
  page: {
    expandExplorer: 'Expand',
    expandComment: 'Expand',
    unknownUserName: 'Unknown',
  },
  sideBar: {
    collapse: 'Collapse',
  },
  explorer: {
    siteVersionPrefix: 'V',
    notLatestVersion: 'Not the latest version',
    siteVersionOptions: 'Version options',
    treeItemOptions: 'Page options',
    deleteCurrentVersion: 'Delete this version',
    confirmDeleteVersion: 'Are you sure you want to delete version {version}?\nThis action cannot be undone.',
    copyPageName: 'Copy page name',
    copyPageLink: 'Copy link',
    copyPageLinkAsMarkdown: 'Copy link as Markdown',
  },
  inspector: {
    path: 'Path',
    comments: 'Comments',
    devNotes: 'Dev Notes',
    noComments: 'No comments to display',
    noDevNotes: 'No dev notes to display',
    resolved: 'RESOLVED',
    showResolvedComments: 'Show resolved comments',
    showPastVersionComments: 'Show past versions',
  },
  actionToolBar: {
    zoom: 'Zoom',
    auto: 'Auto',
    virtualDevice: 'Device',
    viewportWidth: 'Viewport Width (px)',
    browseMode: 'Browse mode',
    inspectMode: 'Comment mode',
    noteVisibility: 'Toggle comments',
    commentScope: 'Comment visibility scope',
    pastVisibility: 'Toggle past versions',
    resolvedVisibility: 'Toggle resolved comments',
    pastCommentVisibility: 'Show past comments',
    resolvedCommentVisibility: 'Show resolved comments',
  },
  actionModalBar: {
    confirm: 'OK',
    cancel: 'Cancel',
    relocateCommentMessage: 'Please select a relocation target',
  },
} as const

export default en
