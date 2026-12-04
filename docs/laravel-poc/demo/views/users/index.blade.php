@extends('layouts.app')
@section('title', 'Users')
@section('content')
<h1>Users (page {{ $users->currentPage() }})</h1>
<ul>@foreach ($users as $user)<li><a href="{{ route('users.show', $user) }}">{{ $user->name }}</a></li>@endforeach</ul>
@if ($users->nextPageUrl())<a id="next" href="{{ $users->nextPageUrl() }}">next</a>@endif
@endsection
