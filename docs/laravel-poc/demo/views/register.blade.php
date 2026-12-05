@extends('layouts.app')
@section('title', 'Register')
@section('content')
<h1>会員登録</h1>
<form method="POST" action="{{ url('/register') }}">
  @csrf
  <input name="name" value="{{ old('name') }}" data-mk-rules="必須、50 文字以内">
  @error('name')<p class="error" id="error-name">{{ $message }}</p>@enderror
  <input name="email" value="{{ old('email') }}">
  @error('email')<p class="error" id="error-email">{{ $message }}</p>@enderror
  <input name="password" type="password">
  @error('password')<p class="error" id="error-password">{{ $message }}</p>@enderror
  <input name="password_confirmation" type="password">
  <button>登録</button>
</form>
@endsection
