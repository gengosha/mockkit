
// --- MockKit PoC ---
Illuminate\Support\Facades\Artisan::command('poc:export {out}', function ($out) {
    require_once __KIT__ . '/ExportPoc.php';
    $before = \App\Models\User::query()->count();
    $log = (new \MockKitPoc\ExportPoc(app(), $out))->run(require __KIT__ . '/targets.php');
    $after = \App\Models\User::query()->count();
    $this->line(json_encode([
        'laravel' => app()->version(),
        'php' => PHP_VERSION,
        'users_before' => $before,
        'users_after' => $after,
        'mail_root' => get_class(\Illuminate\Support\Facades\Mail::getFacadeRoot()),
        'log' => $log,
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
});
