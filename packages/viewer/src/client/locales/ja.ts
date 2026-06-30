const ja = {
  dashboard: {
    title: 'ダッシュボード',
  },
  page: {
    expandExplorer: '展開',
    expandComment: '展開',
    unknownUserName: '不明',
  },
  sideBar: {
    collapse: '折りたたむ',
  },
  explorer: {
    siteVersionPrefix: 'V',
    notLatestVersion: '最新のバージョンではありません',
    siteVersionOptions: 'バージョン操作',
    treeItemOptions: '画面操作',
    deleteCurrentVersion: 'このバージョンを削除',
    confirmDeleteVersion: 'バージョン{version}を本当に削除しますか？\nこの操作は取り消せません',
    copyPageName: '画面名をコピー',
    copyPageLink: 'リンクをコピー',
    copyPageLinkAsMarkdown: 'Markdown としてコピー',
  },
  inspector: {
    path: 'パス',
    comments: 'コメント',
    devNotes: '開発者ノート',
    noComments: '表示するコメントがありません',
    noDevNotes: '表示する開発者ノートがありません',
    resolved: '解決',
    showResolvedComments: '解決済みコメントを表示',
    showPastVersionComments: '過去のコメントを表示',
  },
  actionToolBar: {
    zoom: '拡大率',
    auto: '自動',
    virtualDevice: '端末',
    viewportWidth: '画面横幅 (px)',
    browseMode: '閲覧モード',
    inspectMode: 'コメントモード',
    noteVisibility: 'コメントを表示',
    commentScope: 'コメントの表示範囲',
    pastVisibility: '過去バージョンを表示',
    resolvedVisibility: '解決済みを表示',
    pastCommentVisibility: '過去のコメントを表示',
    resolvedCommentVisibility: '解決済みコメントを表示',
  },
  actionModalBar: {
    confirm: 'OK',
    cancel: 'キャンセル',
    relocateCommentMessage: '付け替え先を選択してください',
  },
} as const

export default ja
