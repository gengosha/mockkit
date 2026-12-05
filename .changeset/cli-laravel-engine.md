---
'@mockkit/cli': minor
---

Add the `laravel` engine. `mockkit init` detects Laravel applications (an `artisan` file and `laravel/framework` in `composer.json`), preselects the detected framework, and fills in defaults for the [`mockkit/laravel`](https://github.com/gengosha/mockkit-laravel) Composer package (`php artisan mockkit:export` into `.mockkit/dist`). `mockkit publish` no longer uploads the `.mockkit-export` marker file that the package leaves in its output directory.
