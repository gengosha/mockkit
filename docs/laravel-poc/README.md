# Laravel 対応 PoC

[実装計画](../laravel-support.md)の「13. PoC の結果」で使った試作コードです。本番の実装（`gengosha/mockkit-laravel`）ではなく、方式を確かめるための使い捨てのコードです。

## ファイル

| パス                | 内容                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `kit/ExportPoc.php` | アプリ内で描画して静的ファイルに書き出す処理の試作（PHP 7.3 互換の構文）                         |
| `kit/targets.php`   | 書き出す対象（ページ、ログイン状態、状態バリエーション、状態が次に残らないかのチェック用ページ） |
| `kit/console.php`   | `php artisan poc:export {out}` を登録するコード。`routes/console.php` の末尾に追記して使う       |
| `demo/`             | デモ用のルート（`web.php`）、ビュー、画像                                                        |
| `setup-demo.sh`     | 素の Laravel アプリにデモを組み込み、DB を作ってシードする                                       |
| `check.py`          | 書き出した結果を 25 項目でチェックする                                                           |

## 再現方法

Composer、PHP、Node.js が必要です。

```bash
cd docs/laravel-poc

# Laravel 8（アセットは Laravel Mix の形を模したファイル）
composer create-project laravel/laravel:^8.0 l8
./setup-demo.sh l8 mix
(cd l8 && php artisan poc:export ../out-l8 > ../l8-result.json)
python3 check.py out-l8 l8-result.json

# 最新の Laravel（アセットは Vite）
composer create-project laravel/laravel latest
./setup-demo.sh latest vite
(cd latest && npm install && npm run build)
(cd latest && php artisan poc:export ../out-latest > ../latest-result.json)
python3 check.py out-latest latest-result.json
```

補足:

- 最新の Laravel の雛形は、ビルドのときに fonts.bunny.net からフォントを取得します。ネットワークが制限された環境では、`vite.config.js` の `fonts` の指定を外してからビルドしてください。
- Laravel 8 を PHP 7.3 で動かすには、`l8` を `vendor` と `composer.lock` を除いてコピーし、`composer config platform.php 7.3.33 && composer update` で依存を解決し直してから、PHP 7.3 で `php artisan poc:export` を実行します。PoC では Docker の `php:7.3-cli` イメージ（`mirror.gcr.io/library/php:7.3-cli`）を使いました。
- `setup-demo.sh` は `.env` の `APP_URL` を実在しないドメインに、メールの送信先を存在しないホストに書き換えます。URL が残っていないこと、メールが fake されていることを確かめるためです。
