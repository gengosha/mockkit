# Laravel 対応 実装計画

Laravel で作ったサイトを、静的なモックアップとして MockKit で公開できるようにするための実装計画です。

## 1. 背景

- `mockkit publish` は `build.distDir` 以下のファイルを R2 にアップロードし、Viewer はリクエストされたパスと同じ名前のファイルをそのまま返す（`packages/viewer/src/controllers/wildcard-controller.ts`）。MockKit 側で PHP を実行する仕組みはない。
- `mockkit dev` は `build.devPort` の HTTP サーバーをプロキシするだけなので、`php artisan serve` を upstream にすれば Laravel でもプレビューできる見込み（未検証）。
- 開発者ノートは `<mk-note>`、`[data-mk-note]`、`[data-mk-rules]` などの DOM 要素・属性から読み取っており、Vue には依存していない。Blade で同じ要素や属性を出力すれば、そのまま使える。

足りないのは「Laravel サイトを静的ファイルに書き出す」部分と、書き出したファイルを Viewer で正しく配信する部分である。

## 2. 決定事項

| 項目                 | 決定                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 方式                 | Laravel 用の Composer パッケージで静的ファイルに書き出し、今の `mockkit generate` / `mockkit publish` の流れで公開する |
| パッケージ名         | `mockkit/laravel`（2026-12-04 時点で Packagist の vendor 名 `mockkit` は未使用）                                       |
| リポジトリ           | 別リポジトリ [`gengosha/mockkit-laravel`](https://github.com/gengosha/mockkit-laravel)（公開）で開発・配布する         |
| コマンド名           | `mockkit:*`（`mockkit:install`、`mockkit:export`）                                                                     |
| 対応バージョン       | **Laravel 8 以上**（PHP 7.3 以上）                                                                                     |
| 状態のバリエーション | 初期版に含める                                                                                                         |
| ページ一覧の正本     | `mockkit.json` の `sitemap`。パッケージの設定には「どう描画するか」だけを書く                                          |

## 3. 全体の流れ

```text
composer require --dev mockkit/laravel
php artisan mockkit:install           # config/mockkit.php を公開し、.gitignore を整える
npx @mockkit/cli init                 # Laravel を検出し、engine: "laravel" の mockkit.json を作る
npx @mockkit/cli dev                  # php artisan serve をプロキシしてプレビューする（今の仕組みのまま）
npx @mockkit/cli generate             # mockkit-manifest.json を public/ に書いてから php artisan mockkit:export を実行する
npx @mockkit/cli publish              # build.distDir をアップロードする（今の仕組みのまま）
```

各部分の役割:

| 担当                      | 役割                                                                                                                       | 変更の大きさ |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `mockkit/laravel`（新規） | アプリ内での描画、副作用の遮断、ログイン状態と状態バリエーションの再現、アセットのコピー、URL の相対化、`distDir` への出力 | 大           |
| `@mockkit/cli`            | `laravel` エンジンの追加（検出と既定値）、パッケージが未導入のときの案内                                                   | 小           |
| `@mockkit/viewer`         | 拡張子のないパスのフォールバック                                                                                           | 小           |
| `mockkit-service`         | 変更なし（後述）                                                                                                           | なし         |

## 4. リポジトリ構成と配布

### 4.1 決定（2026-12-04）

`mockkit/laravel` は、このモノレポには入れず、別リポジトリ [`gengosha/mockkit-laravel`](https://github.com/gengosha/mockkit-laravel)（公開）で開発・配布する。

検討した案:

| 観点                     | モノレポ（`packages/laravel/`）+ 切り出し                                                                 | 別リポジトリ（採用）       |
| ------------------------ | --------------------------------------------------------------------------------------------------------- | -------------------------- |
| Packagist への登録       | 公開用のリポジトリが別に要る。GitHub Actions で切り出して push する仕組みと、そのための書き込み権限が必要 | そのまま登録できる         |
| リリース                 | npm は changesets、PHP は Git のタグ。1 つのリポジトリにタグの付け方が 2 種類混ざる                       | Git のタグだけで済む       |
| CI                       | Node のジョブと、PHP × Laravel のマトリクス（約 10 ジョブ）が混ざる                                       | それぞれ独立して回せる     |
| Issue / PR               | 公開用のリポジトリに誤って来る PR を自動で閉じる仕組みが要る                                              | 1 か所で済む               |
| CLI・Viewer と同時の変更 | 1 つの PR でまとめて変更できる                                                                            | 2 つのリポジトリにまたがる |

モノレポの利点は「同時に変更できること」だけである。一方、パッケージと MockKit 本体のつながりは少なく、次の約束事を介したものに限られる。そのため、切り出しの仕組みを持つ手間の方が大きいと判断した。

### 4.2 リポジトリ間の約束事

| 約束事                                                                     | 定義している側                          | 使う側                                                                                                                                          |
| -------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `mockkit.json` のスキーマ（`sitemap`、`build`）                            | `gengosha/mockkit`（`@mockkit/cli`）    | `mockkit-laravel` が読む                                                                                                                        |
| `generateCommand` の既定値 `php artisan mockkit:export` と、その終了コード | `mockkit-laravel`                       | `@mockkit/cli` が実行する                                                                                                                       |
| 状態のパス規則 `{path}/__state/{name}/`                                    | `mockkit-laravel`                       | Viewer は知る必要がない（通常のページとして扱う）                                                                                               |
| 開発者ノートの要素・属性（`<mk-note>`、`data-mk-*`）                       | `gengosha/mockkit`（Viewer）            | `mockkit-laravel` の Blade コンポーネント（任意）                                                                                               |
| 出力先の目印のファイル `.mockkit-export`（出力先の直下）                   | `mockkit-laravel`                       | `@mockkit/cli` の `publish` がアップロードしない                                                                                                |
| 開発時のヘッダー `X-MockKit-Origin`（Viewer の origin）                    | `gengosha/mockkit`（Viewer のプロキシ） | `mockkit-laravel` のミドルウェア（`local` 環境のみ。origin のホストが localhost・`*.localhost`・ループバックか `dev.allowed_hosts` のときだけ） |

運用のルール:

- 上の約束事を変える PR は、もう一方のリポジトリに対応する issue を立て、相互に参照する。
- `mockkit-laravel` の CI では、公開されている `@mockkit/cli` を使って `mockkit generate` を通しで実行し、`mockkit.json` の読み込みが壊れていないことを確かめる。

### 4.3 配布とリリース

- **Packagist：** `gengosha/mockkit-laravel` を `mockkit/laravel` として登録する。vendor 名 `mockkit` は 2026-12-04 時点で未使用だった。予約の仕組みはなく、最初に登録したアカウントが vendor 名を持つので、中身が最小限の段階で早めに登録する。
- **バージョン：** `mockkit-laravel` は Git のタグ（`v0.1.0` など）で SemVer に従う。`@mockkit/cli` と `@mockkit/viewer` は今のまま changesets で管理する。
- **作業の分担：**

  | リポジトリ                 | 作業                                                    |
  | -------------------------- | ------------------------------------------------------- |
  | `gengosha/mockkit`         | この計画書、Viewer の変更（7）、CLI の変更（6）         |
  | `gengosha/mockkit-laravel` | パッケージ本体（5）、PHP の CI マトリクス、通しのテスト |

### 4.4 `mockkit-laravel` のディレクトリ構成

```text
mockkit-laravel/
├── composer.json
├── config/mockkit.php
├── src/
│   ├── MockKitServiceProvider.php
│   ├── Console/InstallCommand.php
│   ├── Console/ExportCommand.php
│   ├── Manifest/ManifestReader.php        # mockkit.json の読み込みと sitemap の展開
│   ├── Export/Exporter.php                # 全体の手順
│   ├── Export/Target.php                  # 書き出す 1 ページ分（パス、状態、ログインユーザー）
│   ├── Export/Renderer.php                # HTTP Kernel を呼んで描画する
│   ├── Export/StateApplier.php            # 状態バリエーションを適用する
│   ├── Export/SideEffectGuard.php         # トランザクションと fake
│   ├── Export/UrlRewriter.php             # 絶対 URL の相対化
│   ├── Export/PublicAssetCopier.php
│   └── Export/OutputWriter.php
└── tests/
```

## 5. `mockkit/laravel` パッケージ

### 5.1 対応バージョンと書き方の制約

`composer.json`:

```json
{
  "require": {
    "php": "^7.3|^8.0",
    "illuminate/console": "^8.0|^9.0|^10.0|^11.0|^12.0|^13.0",
    "illuminate/contracts": "^8.0|^9.0|^10.0|^11.0|^12.0|^13.0",
    "illuminate/support": "^8.0|^9.0|^10.0|^11.0|^12.0|^13.0"
  }
}
```

2026-12-04 時点の最新は Laravel 13（PHP 8.3 以上）。それ以降のメジャーバージョンは、リリースの状況に合わせて制約と CI のマトリクスに追加する。

Laravel 8 が PHP 7.3 をサポートしているので、パッケージのコードは **PHP 7.3 で解釈できる構文に限る**。次の構文は使わない:

- 型付きプロパティ、アロー関数（7.4）
- コンストラクタのプロパティ昇格、union 型、`match`、nullsafe 演算子、名前付き引数、`mixed`、`static` 戻り値型（8.0）
- enum、readonly、`never`（8.1）

CI では最も古い PHP（7.3）で構文チェックと静的解析を行い、違反を防ぐ（PHPStan の `phpVersion: 70300`、または PHPCompatibility）。

Laravel のバージョンによる違い:

| 違い                                                                            | 対応                                                                                            |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Laravel 8 の標準は Laravel Mix、9.19 以降は Vite                                | 両方に対応する（5.8 を参照）                                                                    |
| Laravel 11 でアプリの骨格が変わった（`bootstrap/app.php`、Kernel クラスがない） | `Illuminate\Contracts\Http\Kernel` をコンテナから取り出して使うので、骨格の違いの影響は受けない |
| `Http::preventStrayRequests()` は 9.x 以降                                      | 使わない。または、存在を確認してから使う                                                        |

テストのマトリクス（orchestra/testbench）:

| Laravel | PHP      | testbench |
| ------- | -------- | --------- |
| 8.x     | 7.3, 8.1 | 6.x       |
| 9.x     | 8.0, 8.2 | 7.x       |
| 10.x    | 8.1, 8.3 | 8.x       |
| 11.x    | 8.2, 8.4 | 9.x       |
| 12.x    | 8.2, 8.4 | 10.x      |
| 13.x    | 8.3, 8.4 | 11.x      |

### 5.2 コマンド

#### `php artisan mockkit:install`

- `config/mockkit.php` を公開する（`vendor:publish --tag=mockkit-config` と同じ）
- `.gitignore` に、出力先（既定は `.mockkit/`）と `public/mockkit-manifest.json` を追記する
- `mockkit.json` がなければ、`npx @mockkit/cli init` を実行するよう案内する
- Livewire や Inertia を検出したら、非対応であることを警告する（5.9 を参照）

#### `php artisan mockkit:export`

| オプション  | 内容                                                                              |
| ----------- | --------------------------------------------------------------------------------- |
| `--path=*`  | 指定したパスだけを書き出す（動作確認用）                                          |
| `--dry-run` | 書き出すページ・状態・出力先ファイルの一覧を表示するだけで、何も書き込まない      |
| `--strict`  | 警告（sitemap にない状態、置き換えられずに残った絶対 URL など）もエラーとして扱う |
| `--output=` | 出力先を上書きする（既定は `mockkit.json` の `build.distDir`）                    |

終了コード: エラーがなければ 0、描画の失敗などがあれば 1。`mockkit generate` は終了コードで成否を判断する。

### 5.3 設定ファイル（`config/mockkit.php`）

**設定ファイルにはクロージャを書かない（2026-12-04、Phase 2 の実装時に変更）。** `config/mockkit.php` はアプリの `config/` に置かれる。そこにクロージャがあると設定をシリアライズできず、`php artisan config:cache` が失敗する。本番のデプロイで config:cache を使うアプリを壊してしまうので、次のようにシリアライズできる形で書く。

- ユーザーなどの値：ID（`1`）、`[クラス::class, 'メソッド']`、`'クラス@メソッド'`、`__invoke` を持つクラス名。コンテナを通して呼ぶので、依存は注入される。
- クロージャも動くが、上記の理由で推奨しない（README と設定ファイルのコメントに明記する）。

最新の設定ファイルは `gengosha/mockkit-laravel` の `config/mockkit.php` を正とする。以下は計画時の案。

```php
<?php

return [
    // mockkit.json の場所。ここに書かれた sitemap を、書き出すページの正本とする
    'manifest' => base_path('mockkit.json'),

    // 出力先。null のときは mockkit.json の build.distDir を使う
    'output' => null,

    // 描画のときに使うルート URL。書き出した後、HTML や CSS からこの origin を取り除いて相対化する
    'render_url' => 'http://mockkit.localhost',

    // sitemap にはないが、書き出したいパス（sitemap のページからリンクされているページなど）
    'paths' => [
        // '/terms',
    ],

    // 描画したページの内部リンクをたどって、書き出すページを自動で追加するか
    'follow_links' => false,

    // 書き出さないパス（ワイルドカード可）
    'exclude' => [
        // '/admin/*',
    ],

    // 副作用の遮断
    'database' => [
        // 書き出しの間、トランザクションを張って、最後にロールバックする接続
        'transaction' => [null], // null は既定の接続
        // トランザクションを張った後に実行する Seeder
        'seeders' => [
            // Database\Seeders\MockKitDemoSeeder::class,
        ],
    ],
    'fake' => [
        'mail' => true,
        'notification' => true,
        'queue' => true,
        'event' => false,
        // true にすると、すべての外部 HTTP リクエストに空の 200 を返す。配列ならパターンごとの応答を指定する
        'http' => false,
    ],

    // ログイン状態。null は未ログイン
    'auth' => [
        'guard' => null, // null は既定の guard
        'user' => null,
        // 'user' => 1,
        // 'user' => [App\MockKit\Users::class, 'demo'],
    ],

    // ページごとの上書き。キーは sitemap のパス
    'pages' => [
        // '/mypage' => [
        //     'auth' => ['user' => 2],
        // ],
        // '/login' => ['auth' => ['user' => null]],
    ],

    // 状態のバリエーション。キーは元のパス、その中のキーは状態の名前
    'states' => [
        // '/register' => [
        //     'validation-error' => [
        //         'session' => [
        //             'errors' => ['email' => ['メールアドレスの形式が正しくありません。']],
        //             'old' => ['name' => '山田太郎', 'email' => 'invalid'],
        //         ],
        //     ],
        //     'submitted' => [
        //         'submit' => [
        //             'method' => 'POST',
        //             'uri' => '/register',
        //             'data' => ['name' => '山田太郎', 'email' => 'taro@example.com', 'password' => 'password', 'password_confirmation' => 'password'],
        //         ],
        //     ],
        // ],
        // '/users' => [
        //     'page-2' => ['query' => ['page' => 2]],
        // ],
    ],

    // public/ からコピーしないファイル
    'public' => [
        'exclude' => ['index.php', '.htaccess', 'web.config', 'hot'],
    ],
];
```

### 5.4 書き出しの手順（`Exporter`）

1. **対象の決定**
   - `mockkit.json` を読み、`sitemap` のグループを平らに展開してページのパスを集める。そこに `paths` を足し、`exclude` に当たるものを除く。
   - 状態バリエーションのパス（5.5 を参照）は、元のパスと状態の名前に分解する。
2. **事前チェック**
   - `public/hot` があれば中止する。Vite や Mix の開発サーバーが動いていると、開発サーバーの URL が HTML に埋め込まれてしまうため。
   - `public/build/manifest.json`（Vite）も `public/mix-manifest.json`（Mix）もなければ、`npm run build` を実行するよう警告する。
3. **環境の準備**
   - `URL::forceRootUrl(render_url)` を設定し、`app.asset_url` を null にする。
   - `session.driver` を `array` にする。
   - fake を有効にし、データベースのトランザクションを開始してから Seeder を実行する。
4. **描画**：対象ごとに次を行う（5.6・5.7 を参照）。
   1. ログイン状態を設定する。
   2. 状態を適用する。
   3. `Request::create()` で作ったリクエストを `Kernel::handle()` に渡し、終わったら `Kernel::terminate()` を呼ぶ。
   4. 次の対象に移る前に、ログイン状態とセッションをリセットする。セッションは `Store::invalidate()` で中身を空にする。`SessionManager::forgetDrivers()` でストアを作り直してはいけない（Redirector が起動時の `session.store` を持ち続けるので、`redirect()->withErrors()` などの flash が、次のリクエストが読まないストアに書かれてしまう。13 を参照）。
5. **レスポンスの処理**

   | レスポンス                                           | 処理                                                                       |
   | ---------------------------------------------------- | -------------------------------------------------------------------------- |
   | 200 の HTML                                          | `/` は `index.html`、`/about` は `about/index.html` に書き出す             |
   | 200 で、パスの末尾に拡張子がある（`/feed.xml` など） | そのファイル名で書き出す                                                   |
   | 3xx                                                  | リダイレクト先（相対化済み）へ移動する meta refresh だけの HTML を書き出す |
   | 4xx / 5xx                                            | エラーとして記録する                                                       |

6. **URL の相対化**（`UrlRewriter`）
   - HTML・CSS・JS・JSON の中の `render_url` の origin を取り除く。対象は `http://mockkit.localhost`、`//mockkit.localhost`、JSON でエスケープされた `http:\/\/mockkit.localhost`。
   - 実際の `APP_URL` が残っていたら警告する。
7. **リンクの追跡**（`follow_links` が true のとき）
   - DOMDocument で `a[href]` を解析し、同じ origin の GET 用のリンクを対象に追加する。
8. **public/ のコピー**
   - `public.exclude` に当たるものを除いてコピーする。シンボリックリンク（`public/storage` など）は、リンク先の実体をコピーする。
   - 描画したページと同じパスにファイルがあれば、描画したページを優先する。
   - `mockkit-manifest.json` は `mockkit generate` が `public/` に書き出すので、ここで一緒にコピーされる。
9. **後片付け**：トランザクションをロールバックし、件数・警告・エラーの一覧を表示する。

**出力先の安全策**

- 出力先は、書き出しのたびに空にしてから書き込む。
- ただし、空にするのは次の両方を満たすときだけとする。誤設定で別のディレクトリを消さないため。
  - プロジェクトのディレクトリの中にある
  - 前回の書き出しで置いた目印のファイル（`.mockkit-export`）がある、または、ディレクトリが空

### 5.5 状態のバリエーション

**パスの規則**

- 状態のバリエーションは、`{元のパス}/__state/{状態の名前}/` というパスに書き出す。
  - 例: `/register` の `validation-error` は `/register/__state/validation-error/` で、`register/__state/validation-error/index.html` に書き出す。
  - ルートの場合は `/__state/{名前}/`。
- `/~` で始まるパスは Viewer が使っているので避ける。区切り文字列 `__state` を設定で変えられるようにするかは要決定。

**sitemap との関係**

- 状態のバリエーションも、`mockkit.json` の `sitemap` に通常のページとして登録する。Viewer の変更は不要。

  ```json
  {
    "type": "group",
    "name": "会員登録",
    "content": [
      { "type": "page", "name": "入力画面", "path": "/register" },
      { "type": "page", "name": "入力エラー", "path": "/register/__state/validation-error/" },
      { "type": "page", "name": "完了画面", "path": "/register/__state/submitted/" }
    ]
  }
  ```

- sitemap にある状態が設定にないときは、エラーにする。
- 設定にある状態が sitemap にないときは、書き出しはするが警告する（`--strict` ではエラー）。

**状態の作り方**（1 つの状態に複数を組み合わせてよい。適用の順は query → session → callback → submit）

`session` で `Store::save()` を呼ぶのは、新しい Laravel の既定値 `session.serialization = json` に対応するため。この設定では、セッション開始時に `errors` を配列として読み、`ViewErrorBag` を組み立て直す。オブジェクトのまま入れると空になってしまう。`save()` は実際のリクエストと同じ形に整えるので、`php` / `json` のどちらの設定でも、どのバージョンでも動く（PoC で確認）。

| 種類       | 内容                                                                                                                                                                | 主な用途                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `query`    | クエリ文字列を付けて描画する                                                                                                                                        | ページング、検索結果、タブの切り替え   |
| `session`  | 描画の前にセッションへ `errors`（ViewErrorBag）、`old`（`_old_input`）、任意のフラッシュデータを入れ、`Store::save()` を呼ぶ。テストの `withSession()` と同じ仕組み | 入力エラー、`session('status')` の表示 |
| `submit`   | 実際にリクエスト（POST など）を送り、リダイレクトをたどった最終ページを描画する。実際のバリデーションルールを通るので、ルールとずれない                             | 入力エラー、完了画面                   |
| `callback` | `[クラス::class, 'メソッド']` などで指定した処理で、リクエストやアプリの状態を自由に変える                                                                          | ほかの方法で作れない状態               |

**`submit` の注意点**

- CSRF トークンの検証を通す必要がある。フォームのページを GET し、発行されたトークンを送信データの `_token` に入れて、セッションの Cookie と一緒に送る。リダイレクトをたどるときも同じ Cookie を送る。PoC で Laravel 8（PHP 7.3 / 8.3）と 13 のすべてで動いた（13 を参照）。CSRF ミドルウェアを外す必要はない。
- トークンは、PoC では HTML（`_token` の hidden 入力、または `csrf-token` の meta）から取った。実装では、セッションストアの `token()` から取り、取れないときに HTML を見る。
- `submit` を使うとデータベースに書き込みが起きるが、5.7 のトランザクションでロールバックされる。

### 5.6 ログイン状態

- `auth.user` で指定したユーザー（ID、または呼び出し可能な指定。5.3 を参照）を、テストの `actingAs()` と同じ方法で設定する。具体的には `app('auth')->guard($guard)->setUser($user)` と `app('auth')->shouldUse($guard)` を呼ぶ。
- `pages.{path}.auth` と `states.{path}.{name}.auth` で、ページや状態ごとに上書きできる。`user => null` を明示すると未ログインになる。
- 対象ごとにログイン状態をリセットし、前の対象の状態が次に残らないようにする。

### 5.7 副作用の遮断

- `database.transaction` に指定した接続でトランザクションを張り、最後に必ずロールバックする。例外で中断したときもロールバックする。
- Mail / Notification / Queue は、既定で fake にする。Event と Http は、アプリの動作に影響しやすいので、既定では fake にしない。
- 実行する環境は、`--env` で指定できる（例: `php artisan mockkit:export --env=mockkit`）。ドキュメントでは、本番のデータベースに接続していない環境で実行するよう案内する。

### 5.8 アセット

| 仕組み                          | URL の出方                              | 対応                                                           |
| ------------------------------- | --------------------------------------- | -------------------------------------------------------------- |
| Laravel Mix（`mix()`）          | 通常はルート相対（`/js/app.js?id=...`） | そのままでよい。`mix_url` が設定されていれば、それも相対化する |
| Vite（`@vite`）                 | `asset()` を通るので絶対 URL になる     | `render_url` の origin を取り除いて相対化する                  |
| `asset()` / `url()` / `route()` | 絶対 URL                                | 同上                                                           |

- `public/build`（Vite）と `public/js`・`public/css`（Mix）は、5.4 の手順 8 でコピーする。
- アセットの URL に付くクエリ文字列（`?id=` など）は、R2 のキーに含まれないので問題ない。

### 5.9 制限事項

初期版では対応しないもの:

- **Livewire / Inertia**：描画した後もサーバーとの通信が要るので、静的サイトでは動かない。`mockkit:install` と `mockkit:export` で検出したら警告する。
- **フォームの送信**：静的サイト上で送信すると 404 になる。送信後の画面は、状態のバリエーション（`submit`）で別のページとして見せる。
- **クエリ文字列で内容が変わるページ**：ページ内のリンク（`?page=2` など）をたどると、元のページが表示される。見せたいものは `query` の状態として書き出す。

### 5.10 開発者ノート用の Blade コンポーネント（任意・後回し）

`<x-mockkit::note>` などで `<mk-note>` や `data-mk-note` を出力する補助を用意する。Blade に直接書いても動くので、初期版では必須ではない。

## 6. `@mockkit/cli` の変更

- `Engine` に `'laravel'` を追加する（`packages/cli/src/types/engine.ts`）。
- `LaravelConfigDetector` を追加する（`packages/cli/src/utils/config-detector/`）。
  - 検出の条件: `artisan` ファイルがあり、`composer.json` の `require` に `laravel/framework` がある。
  - 既定値:

    | 項目              | 既定値                                                                                                                                                 |
    | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
    | `distDir`         | `.mockkit/dist`                                                                                                                                        |
    | `publicDir`       | `public`                                                                                                                                               |
    | `devPort`         | `8000`                                                                                                                                                 |
    | `devCommand`      | `composer.json` に `scripts.dev` があれば `composer run dev`（Laravel 11 以降の標準。Vite も同時に起動する）。なければ `php artisan serve --port=8000` |
    | `generateCommand` | `php artisan mockkit:export`                                                                                                                           |

- `init` の選択肢に「Laravel」を追加する。`composer.json` に `mockkit/laravel` がなければ、`composer require --dev mockkit/laravel` を実行するよう案内する。
- `generate` は今のまま（`mockkit-manifest.json` を書いてから `generateCommand` を実行する）。
- README に Laravel の手順を追記する。
- テスト:
  - `tests/unit/laravel-config-detector.test.ts`
  - `init` の e2e テスト（Laravel の骨格のファイルだけを置いた fixture を使う。PHP は不要）
- npm パッケージの変更なので、changeset を追加する。

## 7. `@mockkit/viewer` の変更

`wildcard-controller.ts` で R2 のキーが見つからず、かつパスの最後の部分に拡張子がないときは、次の順に探す。

1. `{path}`（今のまま）
2. `{path}/index.html`
3. `{path}.html`

- リダイレクトはしない。URL が変わらないので、Viewer 側のサイトマップとの照合（`normalizeTrailingSlash`）にも影響しない。
- Laravel が生成するリンクはルート相対か絶対 URL なので、末尾のスラッシュの有無で相対リンクの解決先が変わる問題は起きない。
- R2 への問い合わせが増えるのは、最初のキーが見つからなかったときだけ。
- Laravel 以外の静的サイトジェネレーター（11ty など）にも効く。
- 開発時（プロキシ）の動作は、このフォールバックでは変わらない。プロキシには、Phase 4 で `X-MockKit-Origin` ヘッダーと `Referer` の扱いを別途追加した（16 を参照）。

## 8. `mockkit-service` について

変更は不要の見込み。

- アップロードするパスの検証（`post-site-versions-upload-urls-validator.ts`）は `..` などを弾くだけなので、`__state` を含むパスも通る。
- 1 リクエストあたり 100 ファイルの上限は、CLI がすでに 100 件ずつに分けて送っている。

## 9. 進め方

| フェーズ                        | 内容                                                                                                                                      | 完了の条件                                     |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 0. PoC（完了）                  | Laravel 8 と最新版の素のアプリで、アプリ内での連続描画、ログイン状態、`session` と `submit` の状態、Vite と Mix の URL の相対化を確かめる | 方式の成立を確認し、この計画を必要に応じて直す |
| 1. Viewer（完了）               | 7 のフォールバック                                                                                                                        | 単体で先にリリースできる                       |
| 2. パッケージの基本（完了）     | `mockkit:install`、`mockkit:export`（ページ、アセット、ログイン状態、副作用の遮断）、CI のマトリクス                                      | Laravel 8〜13 で fixture のアプリを書き出せる  |
| 3. 状態のバリエーション（完了） | `query` / `session` / `submit` / `callback`、sitemap との突き合わせ                                                                       | fixture の入力エラー画面と完了画面を書き出せる |
| 4. CLI（完了）                  | 6 の変更                                                                                                                                  | `init` → `generate` → `publish` が通る         |
| 5. 仕上げ（リリース待ち）       | ドキュメント、Packagist への登録とタグ付け、npm のリリース                                                                                | 実際の Laravel プロジェクトで公開できる        |
| 任意                            | `follow_links`、Blade コンポーネント                                                                                                      | —                                              |

## 10. テスト方針

- **PHP**（`mockkit-laravel`）：PHPUnit と orchestra/testbench を使い、5.1 のマトリクスで実行する。fixture のルートとビューを用意して、次を確かめる。
  - 出力されるファイルの構成
  - 相対化の結果
  - ログイン状態と状態バリエーション
  - ロールバックされていること
  - 描画に失敗したときの終了コード
- **CLI**：既存の vitest に、検出器の単体テストと `init` の e2e テストを追加する。
- **Viewer**：フォールバックの順序のテストを追加する（テストの仕組みがなければ、最小限のものを用意する）。
- **リポジトリ間**（`mockkit-laravel` の CI）：公開されている `@mockkit/cli` で `mockkit generate` を実行し、`dist` の中身を確かめる（4.2 を参照）。
- **通し**：サンプルの Laravel アプリで `generate` → `publish`（staging）→ Viewer での表示を手で確認する。

## 11. 要決定事項

- [x] 配布の方法 → 別リポジトリ `gengosha/mockkit-laravel` で開発・配布する（2026-12-04 決定。4 を参照）
- [x] Packagist の vendor 名 `mockkit` が取れるか → 2026-12-04 時点で未使用。早めに登録する（4.3 を参照）
- [ ] 出力先の既定値（`.mockkit/dist` でよいか）
- [ ] 状態のパスの区切り `__state` と、それを設定で変えられるようにするか
- [ ] `fake.http` の既定値
- [ ] Livewire / Inertia に将来対応するか

## 12. リスク

| リスク                                                                                                      | 対策                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| アプリ内で連続して描画すると、シングルトンやスタティックな状態が前の描画から残る                            | ログイン状態とセッションのリセットで、PoC の範囲では残らないことを確認した（13 を参照）。アプリ固有のシングルトンで問題が出たら、対象ごとにアプリを作り直す方式を検討する                                  |
| PHP 7.3 の構文制約で、実装しづらい・保守しづらい                                                            | CI の最も古い組み合わせで構文チェックと静的解析を行う。サポート方針は、Laravel 8 の利用状況を見て見直す                                                                                                    |
| アプリ固有の副作用（外部 API、ファイル書き込みなど）                                                        | 既定の遮断に加えて、`callback` と `--env` で逃げ道を用意する。ドキュメントで注意を促す                                                                                                                     |
| Composer 2.9 以降は、セキュリティ勧告が出ている版をインストールしない。Laravel 8〜11 はすべての版が該当する | パッケージの CI では勧告によるブロックを外して全版をテストする（14 を参照）。既存のアプリへの `composer require` は止まらないことを、フェーズ 5 で確かめた（ロックされた framework は対象外。17.2 を参照） |
| `submit` の CSRF 対応がバージョンごとに違う                                                                 | 解消。同じ方法で Laravel 8（PHP 7.3 / 8.3）と 13 のすべてで動いた（13 を参照）                                                                                                                             |

## 13. PoC の結果（2026-12-04）

### 13.1 やったこと

Laravel の素のアプリにデモ用のルートとビューを入れ、アプリ内で描画する書き出し処理の試作（`docs/laravel-poc/`）を Artisan コマンドとして動かした。

| 環境                         | 備考                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| Laravel 8.83.29 / PHP 7.3.33 | 依存を `config.platform.php = 7.3.33` で解決し、Docker の `php:7.3-cli` で実行した |
| Laravel 8.83.29 / PHP 8.3.6  | アセットは Laravel Mix（`mix()` と `mix-manifest.json`）                           |
| Laravel 13.45.0 / PHP 8.3.6  | アセットは Vite（`npm run build`）。セッションの既定値は `serialization = json`    |

デモアプリの内容:

- 普通のページ、ログインが必要なページ、ページング、ルートモデルバインディング（`/users/{user}`）
- 登録フォーム（バリデーション、DB への書き込み、メール送信、`with('status')` 付きのリダイレクト）
- リダイレクトだけのルート、XML を返すルート、存在しないパス
- `route()` / `url()` / `asset()` / `@json(url(...))` による URL の出力。`.env` の `APP_URL` には実在しないドメインを入れた

### 13.2 結果

3 つの環境すべてで、25 項目のチェックが通った（`docs/laravel-poc/check.py`）。17 ページの書き出しにかかった時間は、Artisan の起動を含めて 0.2〜0.4 秒だった。

| 確かめたこと                         | 結果                                                                                                                                     |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| アプリ内での連続描画                 | HTTP Kernel の `handle()` / `terminate()` を繰り返し呼んで、各ページを描画できた                                                         |
| ログイン状態                         | `setUser()` と `shouldUse()` でログイン中のページを描画できた。直後のページはゲストとして描画された                                      |
| ログインが必要なページを未ログインで | 302 になり、`/login` へ移動する meta refresh を書き出せた                                                                                |
| `query` の状態                       | `?page=2` を付けて、2 ページ目を別のパスに書き出せた                                                                                     |
| `session` の状態                     | エラーメッセージと入力値（`old()`）が表示された。直後のページには残らなかった                                                            |
| `submit` の状態                      | CSRF の検証を通り、入力エラーの画面と完了画面（`session('status')`）を書き出せた                                                         |
| URL の相対化                         | `route()` / `url()` / `asset()` / `@json` の URL、Mix と Vite のアセットのタグが、すべてルート相対になった。`APP_URL` は残らなかった     |
| 副作用の遮断                         | `submit` で作られたユーザーはロールバックされた。メールは `Mail::fake()` で送られなかった（SMTP の接続先は存在しないホストにしてあった） |
| ステータスの取得                     | 存在しないパスの 404 を記録できた                                                                                                        |
| PHP 7.3 の構文                       | 試作のコードは PHP 7.3 の `php -l` を通り、Laravel 8 / PHP 7.3 で動いた                                                                  |

### 13.3 分かったこと（実装で守ること）

1. **セッションのリセットで、ストアを作り直さない。** `SessionManager::forgetDrivers()` で作り直すと、`submit` の状態でエラーや flash が消えた。Redirector が起動時の `session.store` を持ち続け、そちらに書き込むため。`Store::invalidate()` で中身だけ空にすれば、問題なく動いた（5.4）。
2. **`session` の状態では、データを入れた後に `Store::save()` を呼ぶ。** Laravel 13 では、`ViewErrorBag` をオブジェクトのまま入れるとエラーが表示されなかった。`session.serialization = json` のとき、セッション開始時に `errors` を配列として読み直すため（5.5）。
3. **`submit` では、CSRF ミドルウェアを外さなくてよい。** フォームを GET してトークンと Cookie を受け取り、それを付けて POST すれば、どのバージョンでも通った（5.5）。
4. **`URL::forceRootUrl()` と、文字列の置き換えによる相対化で足りる。** JSON でエスケープされた URL（`http:\/\/...`）も置き換えの対象に含める必要がある（5.4）。

### 13.4 PoC で確かめていないこと

- `follow_links`、public/ のコピー、出力先の安全策など、手順の残りの部分（ロジックが単純なので、実装時のテストで確かめる）
- Laravel 9〜12（8 と 13 の両端で確かめた。間のバージョンは CI のマトリクスで確かめる）
- 実際の業務アプリでの、アプリ固有のシングルトンやミドルウェアとの相性
- 書き出した結果を、実際に `mockkit publish` して Viewer で表示すること（Viewer のフォールバックは単体テストで確かめた）

### 13.5 PoC の再現方法

`docs/laravel-poc/README.md` を参照。

## 14. フェーズ 2 の結果（2026-12-04）

`gengosha/mockkit-laravel` の `claude/mockkit-laravel-support-0vpwuf` ブランチに実装した。

- `mockkit:install`：設定ファイルの公開と `.gitignore` への追記
- `mockkit:export`：`--path=*`、`--output=`、`--dry-run`、`--strict` を持つ。ページの描画、`public/` のコピー、URL の相対化（JSON エスケープされた URL も含む）、リダイレクトの meta refresh 化、ログイン状態（全体とページごと）、副作用の遮断（トランザクション、シーダー、Mail などの fake）を行う
- 出力先の安全確認：プロジェクトの外や、目印ファイル（`.mockkit-export`）のない空でないディレクトリは消さない
- 状態のパス（`/__state/`）は、フェーズ 3 までエラーとして報告する
- テスト：43 件（単体と、fixture のアプリを使う機能テスト）
- CI：5.1 のマトリクス 12 ジョブがすべて通過（Laravel 8.83 / PHPUnit 9.6 から Laravel 13.45 / PHPUnit 12.5 まで）
- 実際の Laravel 13 アプリでも、インストール、8 ページの書き出し、`config:cache` との両立を確かめた

実装中に分かったこと：

- Composer 2.11 では、Laravel 8〜11 のすべての版がセキュリティ勧告のためにインストールされない。CI では `policy.advisories.block` を `false` にしている（2.9 と 2.10 では `audit.block-insecure`）
- 設定ファイルにクロージャを書くと `config:cache` が失敗するため、ユーザーの指定はクラスとメソッドの組などで書く形にした（5.3 を参照）

## 15. フェーズ 3 の結果（2026-12-04）

`gengosha/mockkit-laravel` の同じブランチに実装した（gengosha/mockkit-laravel#1）。5.5 の方針どおりで、実装で次の点を決めた。

**設定の形**

- `states` は「ページのパス → 状態の名前 → 状態」の形にする。状態の名前は 1 つのパスの区切りに収まるもの（`/`、`?`、`#` を含まない）に限る。
- 状態に書けるキーは `query`、`session`、`callback`、`submit`、`auth`。知らないキーはエラーにする（綴りの誤りに気づけるように）。何も適用しない状態もエラーにする。

**それぞれのキー**

- `session`
  - `errors` は既定のエラーバッグに入れる。フィールドごとに、メッセージ 1 つでも配列でもよい。
  - 名前付きのエラーバッグは `error_bags` に書く。
  - `old` は古い入力値、`flash` はそれ以外のセッションのデータ（`status` など）。
- `submit`
  - `method` の既定は POST、`uri` の既定はページのパス。
  - `from` は CSRF トークンとセッションを得るために先に開くページで、既定はページのパス。`false` にすると開かない。
  - `follow` は既定で `true` で、リダイレクトを最大 5 回たどる。`false` ならリダイレクトのページ（meta refresh）を書き出す。
  - `headers` で送信時のヘッダーを足せる。
  - `query` は、submit のときは `from` のページを開くリクエストに付ける。
- `callback`
  - 描画（または送信）するリクエストを `$request` で受け取り、送る前に呼ぶ。
  - 何も返さなければそのリクエストを使い、リクエストを返せば差し替える。それ以外を返したらエラーにする。
- `auth`：状態ごとにログインするユーザーを変えられる。優先順位は次のとおり。
  1. 状態の `auth`
  2. `pages` の状態のパス
  3. `pages` のページのパス
  4. 全体の `auth`

**sitemap との突き合わせ**

5.5 のとおり。sitemap にあって設定にない状態はエラーにする。設定にあって sitemap にない状態は、書き出したうえで警告する（`--strict` ではエラー）。`--path` と `exclude` は状態のパスにも効く。

**確かめたこと**

- テストは 61 件。CI の 12 ジョブ（Laravel 8〜13）がすべて通過した。
  - `session.serialization = json` のテストは、`Store::save()` を外すと失敗することも確かめた。
- 実際の Laravel 13 アプリ（`APP_ENV=local`、`json` シリアライズ）で、次の 4 つの状態を書き出せた。CSRF の検証は有効なままで、ユーザー数は書き出しの前後で変わらなかった。
  - セッションで作った入力エラー
  - submit で作った入力エラー（実際のバリデーションのメッセージ）
  - submit で作った完了画面
  - ページングの 2 ページ目
- 状態を書き出した後の通常のページに、エラーやフラッシュのデータが残らないことも確かめた。

**分かったこと**

- `VerifyCsrfToken` は、`testing` 環境で単体テストを実行している間は検証をしない。そのため、submit のテストでは環境を `local` に変えて、トークンが本当に通ることを確かめている。
- 利用者が `APP_ENV=testing` で書き出すと、CSRF の検証が行われないまま submit が通る。害はないが、本番と同じ動きを確かめたい場合は `local` で実行する。

## 16. フェーズ 4 の結果（2026-12-05）

**実装したこと**（6 のとおり）

- `Engine` に `'laravel'` を追加し、`LaravelConfigDetector` を作った。既定値は 6 の表のとおり。
- `init` の選択肢に Laravel を追加した。
  - プロジェクトで検出したフレームワーク（Laravel または Nuxt）を、最初から選んでおくようにした。
  - Laravel を選んだのに Laravel のアプリでなければ、中止する。
  - 終わったときに次の手順を表示する。`composer.json` に `mockkit/laravel` がなければ `composer require --dev mockkit/laravel` も表示する。
- 追加の変更：`publish` が、出力先の直下にある `.mockkit-export`（`mockkit:export` が出力先を見分けるための目印）をアップロードしないようにした。リポジトリ間の取り決めに加える（4.2 を参照）。
- テスト：
  - 検出器の単体テスト
  - `init` のテスト。Laravel の骨格のファイルだけを置いた fixture を使い、プロンプトはモックにした（実際のプロンプトは TTY が必要なため）
  - `publish` が目印のファイルを送らないことのテスト
- CLI のテストは 31 件すべて通過。
- changeset（`@mockkit/cli` の minor）と README を追加した。

**通しの確認**

実際の Laravel 13 アプリで、ビルドした CLI を使って確かめた。

- `mockkit generate`
  - `public/mockkit-manifest.json` を書いてから `php artisan mockkit:export` を実行した。
  - 12 ページと、マニフェストを含む `public/` のファイルが `.mockkit/dist` に出力された。
- `mockkit publish`
  - 手元に立てた偽の API サーバーに対して実行した。
  - 19 ファイルがアップロードされ、目印のファイルは含まれなかった。

**分かった問題：`mockkit dev` で Laravel のリンクが Viewer の外を指す**

Viewer の開発用プロキシは、上流に送るリクエストの `Host` を上流のもの（`localhost:8000`）に書き換える。Laravel は `url()`、`route()`、`asset()`、`redirect()` の絶対 URL をリクエストの `Host` から作る。そのため、Viewer の中で表示したページのリンクやリダイレクト先が、すべて `http://localhost:8000/...` になる。`curl` で再現を確かめた。

その結果、リンクをたどると Viewer の外（Laravel を直接）に出てしまい、サイトマップとの照合や開発メモの表示が効かなくなる。`X-Forwarded-Host` は、TrustProxies を設定しない限り Laravel が使わない。

書き出した静的サイト（`publish` した後）では、`mockkit:export` が URL をルート相対にするので、この問題は起きない。影響があるのは開発時だけ。

対応の案（2026-12-05 に A に決定。下の「対応」を参照）：

- **A（おすすめ）**：Viewer のプロキシが、上流へのリクエストに Viewer 自身の origin を独自のヘッダー（例：`X-MockKit-Origin`）で付ける。`mockkit/laravel` は、`local` 環境でそのヘッダーがあるときだけ、`URL::forceRootUrl()` でその origin を使うミドルウェアを登録する。
  - 書き出しと同じ仕組みなので、リンク・リダイレクト・アセット・JSON の中の URL がすべて Viewer を指す。
  - Viewer とパッケージの両方の変更が要る。
- **B**：Viewer のプロキシが、HTML のレスポンスと `Location` ヘッダーの中の上流の origin を取り除く。
  - Viewer だけで済む。
  - JavaScript が組み立てる URL などは直らない。レスポンスの本文を書き換えるので、ほかのエンジンへの影響も確かめる必要がある。

**対応（案 A、2026-12-05）**

- **Viewer**（`src/lib/proxy-headers.ts`）
  - 上流へのリクエストに、ブラウザから見た Viewer の origin を `X-MockKit-Origin` ヘッダーで付ける。クライアントが同じヘッダーを送ってきても上書きする。
  - `Referer` の扱いを変えた。これまでは、常にリクエストした URL そのものを入れていた。サイトのページからのリクエストでは、元の `Referer` のパスとクエリを保ったまま、上流の origin に移して渡す。それ以外（Viewer 自身の `/~` のページ、ほかの origin、`Referer` なし）は、これまでどおりリクエストした URL を入れる。こうしないと、Laravel の `back()`（入力エラー時のリダイレクト）が、送信先の URL に戻ってしまう。
  - 単体テストを追加し、changeset（patch）を足した。
- **mockkit/laravel**（`UseViewerOrigin` ミドルウェア）
  - `local` 環境でだけ、グローバルミドルウェアの先頭に登録する。
  - ヘッダーの値が http(s) の origin だけ（パス、クエリ、ユーザー情報を含まない）のときに限って使う。
  - リクエストの Host、ポート、スキームをその origin に書き換え、`Referer` と `Origin` の上流の部分も Viewer に移す。こうすると、リクエストから作られるもの（`url()`、`route()`、`asset()`、リダイレクト、`back()`、`fullUrl()`）がすべて Viewer を指す。
  - `URL::forceRootUrl()` は使わない。そのため、Octane のように同じプロセスで次のリクエストを処理しても、状態が残らない。
  - `mockkit.dev.viewer_origin` で無効にできる。
- **確かめたこと**
  - パッケージのテストは 71 件。Laravel 13（PHP 8.3）と Laravel 8（PHP 7.3）で通過した。
  - 実際の Laravel 13 アプリを `php artisan serve` で動かし、新しい Viewer と同じヘッダーを curl で送った。リンク、アセット、リダイレクト、フォーム送信の入力エラー（CSRF の検証あり）からの `back()` が、すべて Viewer の origin を指した。ヘッダーがないときは、これまでと変わらなかった。
  - `mockkit:export` の出力にも影響しないことを確かめた。
  - Viewer そのものを起動しての確認（`mockkit dev`）は、この環境ではしていない（ビルドと wrangler の起動が必要なため）。

## 17. フェーズ 5（2026-12-05）

### 17.1 やったこと

- **`mockkit-laravel`**
  - `composer.json` に Packagist 用の情報（authors、support、keywords）を足した。`composer validate --strict` は通る。
  - `CHANGELOG.md`（0.1.0）と `RELEASING.md`（毎回の手順と、初回だけの Packagist 登録の手順）を足した。
  - README に `init` の流れ（Laravel を選ぶ。`@mockkit/cli` 0.1.0 以降）と `configure` の手順を足した。
  - 結合テストの CI（`integration.yml`）を足した（10 の「リポジトリ間」）。`composer create-project` で Laravel 8（PHP 7.3）と最新の Laravel（PHP 8.4）のアプリを作り、このパッケージを入れて、公開されている `@mockkit/cli` の `generate` で書き出す。そのうえで出力（状態のページ、マニフェスト、目印、`index.php` を含まないこと、描画用のホスト名が残っていないこと）を確かめる。
- **`mockkit`**：ルートの README に `mockkit/laravel` への案内を足した。

### 17.2 通しの確認

- Laravel 8 の既存アプリ（`composer.lock` あり）で、Composer 2.11 を使って `composer require --dev mockkit/laravel` を実行し、インストールできた。セキュリティ勧告によるブロックは、新しく解決するパッケージにだけかかる。ロックされた `laravel/framework` には影響しないので、README での注意は不要と判断した（12 のリスクを参照）。
- 同じアプリで、次の流れが最後まで通った（`publish` は偽の API サーバーに対して実行）。
  1. ビルドした CLI の `init` を実際の対話（擬似端末）で実行した。Laravel が選ばれた状態で始まり、既定値もすべて正しかった。
  2. `mockkit:install`
  3. `generate`：submit で作った入力エラーの状態も含む。
  4. `publish`：12 ファイル。

### 17.3 リリースの手順（担当：人）

次の順に行う。`mockkit/laravel` が Packagist にないと、CLI の案内（`composer require --dev mockkit/laravel`）が失敗するため、パッケージを先にリリースする。

1. **`mockkit-laravel`**
   1. gengosha/mockkit-laravel#1 の CI（`tests` と `integration`）が通っていることを確かめ、ドラフトを解除して `main` にマージする。
   2. リポジトリの既定のブランチを `main` にする（Settings → General → Default branch）。
   3. `main` に `v0.1.0` のタグを付けて push し、GitHub のリリースを作る（`RELEASING.md`）。
   4. Packagist に GitHub のアカウントでログインし、Submit で `https://github.com/gengosha/mockkit-laravel` を登録する。これで vendor 名 `mockkit` が取れる。自動更新が有効になっていることを確かめる。
2. **`mockkit`**
   1. gengosha/mockkit#2 をマージする。
   2. バージョンを上げる。npm には `@mockkit/cli` と `@mockkit/viewer` の 0.0.14 が公開済みだが、`main` の `package.json` は 0.0.13 のまま。そのため、changeset のとおりに上げると Viewer が 0.0.14 になり、公開に失敗する。0.0.14 より大きい版にすること（例：CLI は 0.1.0、Viewer は 0.0.15）。なお、CLI の 0.0.13 と 0.0.14 は、`package.json` の版の数字以外は同じ内容だった。
   3. `@mockkit/viewer` と `@mockkit/cli` を npm に公開する。
   4. 本番の Viewer をデプロイする（`pnpm --filter @mockkit/viewer deploy`）。拡張子のないパスのフォールバック（7）が、公開したサイトで効くようになる。
3. **確認**：実際の Laravel プロジェクトで、`npx @mockkit/cli@latest init` → `php artisan mockkit:install` → `generate` → `publish` を行い、本番の Viewer で表示とページ間の移動を確かめる。これでフェーズ 5 の完了条件（実際の Laravel プロジェクトで公開できる）を満たす。
