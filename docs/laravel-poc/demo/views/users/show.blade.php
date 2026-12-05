@extends('layouts.app')
@section('title', 'User')
@section('content')<h1 id="user-name">{{ $user->name }}</h1>@endsection
