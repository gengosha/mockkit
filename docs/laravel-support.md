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

| 約束事                                                                     | 定義している側                       | 使う側                                            |
| -------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------- |
| `mockkit.json` のスキーマ（`sitemap`、`build`）                            | `gengosha/mockkit`（`@mockkit/cli`） | `mockkit-laravel` が読む                          |
| `generateCommand` の既定値 `php artisan mockkit:export` と、その終了コード | `mockkit-laravel`                    | `@mockkit/cli` が実行する                         |
| 状態のパス規則 `{path}/__state/{name}/`                                    | `mockkit-laravel`                    | Viewer は知る必要がない（通常のページとして扱う） |
| 開発者ノートの要素・属性（`<mk-note>`、`data-mk-*`）                       | `gengosha/mockkit`（Viewer）         | `mockkit-laravel` の Blade コンポーネント（任意） |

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
    "illuminate/console": "^8.0|^9.0|^10.0|^11.0|^12.0",
    "illuminate/contracts": "^8.0|^9.0|^10.0|^11.0|^12.0",
    "illuminate/support": "^8.0|^9.0|^10.0|^11.0|^12.0"
  }
}
```

それ以降のメジャーバージョンは、リリースの状況に合わせて制約と CI のマトリクスに追加する。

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

PHP 7.3 でも動くように、クロージャは `function () {}` の形で書く。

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
        // 'user' => function () { return App\Models\User::query()->firstOrFail(); },
    ],

    // ページごとの上書き。キーは sitemap のパス
    'pages' => [
        // '/mypage' => [
        //     'auth' => ['user' => function () { return App\Models\User::find(1); }],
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
   4. 次の対象に移る前に、ログイン状態とセッションをリセットする。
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

| 種類       | 内容                                                                                                                                          | 主な用途                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `query`    | クエリ文字列を付けて描画する                                                                                                                  | ページング、検索結果、タブの切り替え   |
| `session`  | 描画の前にセッションへ `errors`（ViewErrorBag）、`old`（`_old_input`）、任意のフラッシュデータを入れる。テストの `withSession()` と同じ仕組み | 入力エラー、`session('status')` の表示 |
| `submit`   | 実際にリクエスト（POST など）を送り、リダイレクトをたどった最終ページを描画する。実際のバリデーションルールを通るので、ルールとずれない       | 入力エラー、完了画面                   |
| `callback` | `function (Request $request, Application $app) { ... }` で、リクエストやアプリの状態を自由に変える                                            | ほかの方法で作れない状態               |

**`submit` の注意点**

- CSRF トークンの検証を通す必要がある。セッションにトークンを発行し、そのトークンを送信データの `_token` に入れて送る。この方法が全バージョンで動くかは PoC で確かめる。
- `submit` を使うとデータベースに書き込みが起きるが、5.7 のトランザクションでロールバックされる。

### 5.6 ログイン状態

- `auth.user` が返したユーザーを、テストの `actingAs()` と同じ方法で設定する。具体的には `app('auth')->guard($guard)->setUser($user)` と `app('auth')->shouldUse($guard)` を呼ぶ。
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
- 開発時（プロキシ）の動作は変わらない。

## 8. `mockkit-service` について

変更は不要の見込み。

- アップロードするパスの検証（`post-site-versions-upload-urls-validator.ts`）は `..` などを弾くだけなので、`__state` を含むパスも通る。
- 1 リクエストあたり 100 ファイルの上限は、CLI がすでに 100 件ずつに分けて送っている。

## 9. 進め方

| フェーズ                | 内容                                                                                                                                      | 完了の条件                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| 0. PoC                  | Laravel 8 と最新版の素のアプリで、アプリ内での連続描画、ログイン状態、`session` と `submit` の状態、Vite と Mix の URL の相対化を確かめる | 方式の成立を確認し、この計画を必要に応じて直す |
| 1. Viewer               | 7 のフォールバック                                                                                                                        | 単体で先にリリースできる                       |
| 2. パッケージの基本     | `mockkit:install`、`mockkit:export`（ページ、アセット、ログイン状態、副作用の遮断）、CI のマトリクス                                      | Laravel 8〜12 で fixture のアプリを書き出せる  |
| 3. 状態のバリエーション | `query` / `session` / `submit` / `callback`、sitemap との突き合わせ                                                                       | fixture の入力エラー画面と完了画面を書き出せる |
| 4. CLI                  | 6 の変更                                                                                                                                  | `init` → `generate` → `publish` が通る         |
| 5. 仕上げ               | ドキュメント、Packagist への登録とタグ付け、npm のリリース                                                                                | 実際の Laravel プロジェクトで公開できる        |
| 任意                    | `follow_links`、Blade コンポーネント                                                                                                      | —                                              |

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

| リスク                                                                           | 対策                                                                                                               |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| アプリ内で連続して描画すると、シングルトンやスタティックな状態が前の描画から残る | テストの HTTP リクエストと同じリセットを行う。PoC で確かめ、問題があれば対象ごとにアプリを作り直す方式に切り替える |
| PHP 7.3 の構文制約で、実装しづらい・保守しづらい                                 | CI の最も古い組み合わせで構文チェックと静的解析を行う。サポート方針は、Laravel 8 の利用状況を見て見直す            |
| アプリ固有の副作用（外部 API、ファイル書き込みなど）                             | 既定の遮断に加えて、`callback` と `--env` で逃げ道を用意する。ドキュメントで注意を促す                             |
| `submit` の CSRF 対応がバージョンごとに違う                                      | PoC で確かめ、だめなら書き出しのときだけ CSRF ミドルウェアを外す方法を検討する                                     |
