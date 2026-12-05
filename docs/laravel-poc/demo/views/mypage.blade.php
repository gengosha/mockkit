@extends('layouts.app')
@section('title', 'My page')
@section('content')<h1>マイページ</h1><p id="email">{{ auth()->user()->email }}</p>@endsection
