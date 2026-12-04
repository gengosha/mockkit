<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="csrf-token" content="{{ csrf_token() }}">
  <title>@yield('title') - PoC</title>
  @include('layouts.assets')
</head>
<body>
  <nav>
    <a href="{{ route('home') }}">Home</a>
    <a href="{{ route('about') }}">About</a>
    <a href="{{ url('/users') }}">Users</a>
    <a href="{{ route('register') }}">Register</a>
    <img src="{{ asset('img/logo.svg') }}" alt="logo">
    @auth <span id="whoami">ログイン中: {{ auth()->user()->name }}</span> @else <span id="whoami">ゲスト</span> @endauth
  </nav>
  @if (session('status')) <p id="status">{{ session('status') }}</p> @endif
  <main>@yield('content')</main>
  <script>window.app = @json(['aboutUrl' => url('/about')]);</script>
</body>
</html>
