<?php

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Route;

Route::get('/', function () { return view('home'); })->name('home');
Route::get('/about', function () { return view('about'); })->name('about');
Route::get('/login', function () { return view('login'); })->name('login');
Route::get('/mypage', function () { return view('mypage'); })->middleware('auth')->name('mypage');
Route::get('/users', function () {
    return view('users.index', ['users' => User::query()->orderBy('id')->paginate(10)]);
})->name('users.index');
Route::get('/users/{user}', function (User $user) { return view('users.show', ['user' => $user]); })->name('users.show');
Route::get('/register', function () { return view('register'); })->name('register');
Route::post('/register', function (Request $request) {
    $data = $request->validate([
        'name' => 'required|max:50',
        'email' => 'required|email|unique:users,email',
        'password' => 'required|min:8|confirmed',
    ]);
    User::query()->create([
        'name' => $data['name'],
        'email' => $data['email'],
        'password' => Hash::make($data['password']),
    ]);
    Mail::raw('Welcome!', function ($message) use ($data) { $message->to($data['email']); });

    return redirect()->route('register.done')->with('status', '登録が完了しました。');
});
Route::get('/register/done', function () { return view('register-done'); })->name('register.done');
Route::get('/go', function () { return redirect()->route('about'); });
Route::get('/feed.xml', function () {
    return response('<?xml version="1.0"?><feed><link href="' . url('/about') . '"/></feed>', 200, ['Content-Type' => 'application/xml']);
});
