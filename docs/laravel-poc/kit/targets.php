<?php

use App\Models\User;

$firstUser = function () { return User::query()->orderBy('id')->first(); };

return [
    ['path' => '/'],
    ['path' => '/about'],
    ['path' => '/mypage', 'auth' => $firstUser],
    // Leak check: rendered right after an authenticated target, must show the guest state.
    ['path' => '/', 'out' => '/__check/home-after-auth'],
    // Guest access to an auth-only page: expect a redirect to /login.
    ['path' => '/mypage', 'out' => '/__check/mypage-guest'],
    ['path' => '/users'],
    ['path' => '/users', 'out' => '/users/__state/page-2', 'state' => ['query' => ['page' => 2]]],
    ['path' => '/users/3'],
    ['path' => '/register'],
    ['path' => '/register', 'out' => '/register/__state/validation-error', 'state' => ['session' => [
        'errors' => ['email' => ['メールアドレスの形式が正しくありません。']],
        'old' => ['name' => '山田太郎', 'email' => 'invalid'],
    ]]],
    // Leak check: rendered right after a session state, must not show errors or old input.
    ['path' => '/register', 'out' => '/__check/register-after-session-state'],
    ['path' => '/register', 'out' => '/register/__state/submit-invalid', 'state' => ['submit' => [
        'method' => 'POST', 'uri' => '/register',
        'data' => ['name' => '', 'email' => 'bad', 'password' => 'short', 'password_confirmation' => 'x'],
    ]]],
    ['path' => '/register', 'out' => '/register/__state/submitted', 'state' => ['submit' => [
        'method' => 'POST', 'uri' => '/register',
        'data' => ['name' => '山田太郎', 'email' => 'taro@example.com', 'password' => 'password123', 'password_confirmation' => 'password123'],
    ]]],
    ['path' => '/register', 'out' => '/__check/register-after-submit'],
    ['path' => '/go'],
    ['path' => '/feed.xml'],
    ['path' => '/does-not-exist'],
];
