#!/bin/bash
# usage: setup-demo.sh <app-dir> <mix|vite>
set -e
APP=$1; ASSETS=$2; POC=$(cd "$(dirname "$0")" && pwd)
cd "$APP"
sed -i 's/^DB_CONNECTION=.*/DB_CONNECTION=sqlite/; /^DB_DATABASE=/d; /^DB_HOST=/d; /^DB_PORT=/d; /^DB_USERNAME=/d; /^DB_PASSWORD=/d' .env
sed -i 's/^MAIL_MAILER=.*/MAIL_MAILER=smtp/; s/^MAIL_HOST=.*/MAIL_HOST=unreachable.invalid/' .env
grep -q '^MAIL_HOST' .env || echo 'MAIL_HOST=unreachable.invalid' >> .env
sed -i 's|^APP_URL=.*|APP_URL=https://real-app.example.com|' .env
touch database/database.sqlite
cp "$POC/demo/web.php" routes/web.php
cp -r "$POC/demo/views/." resources/views/
mkdir -p public/img && cp "$POC/demo/logo.svg" public/img/logo.svg
if [ "$ASSETS" = mix ]; then
  echo '<link rel="stylesheet" href="{{ mix('"'"'css/app.css'"'"') }}"><script src="{{ mix('"'"'js/app.js'"'"') }}" defer></script>' > resources/views/layouts/assets.blade.php
  mkdir -p public/js public/css
  echo 'console.log("app")' > public/js/app.js; echo 'body{background:url(/img/logo.svg)}' > public/css/app.css
  echo '{"/js/app.js":"/js/app.js?id=abc123","/css/app.css":"/css/app.css?id=def456"}' > public/mix-manifest.json
else
  echo "@vite(['resources/css/app.css', 'resources/js/app.js'])" > resources/views/layouts/assets.blade.php
fi
cat > database/seeders/DatabaseSeeder.php <<'PHP'
<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run()
    {
        User::factory()->count(25)->create();
    }
}
PHP
sed "s|__KIT__|'$POC/kit'|g" "$POC/kit/console.php" >> routes/console.php
php artisan migrate:fresh --seed --force
