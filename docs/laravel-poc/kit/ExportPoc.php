<?php

// PoC for mockkit/laravel's in-process exporter.
// Written in PHP 7.3 compatible syntax on purpose (no typed properties, arrow functions, match, etc.).

namespace MockKitPoc;

use Illuminate\Contracts\Http\Kernel as HttpKernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Facade;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\MessageBag;
use Illuminate\Support\ViewErrorBag;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Response;

class ExportPoc
{
    const RENDER_ORIGIN = 'http://mockkit.localhost';

    /** @var \Illuminate\Contracts\Foundation\Application */
    private $app;

    /** @var string */
    private $outputDir;

    /** @var array */
    private $log = [];

    public function __construct($app, $outputDir)
    {
        $this->app = $app;
        $this->outputDir = rtrim($outputDir, '/');
    }

    /**
     * @param array $targets list of ['path' => string, 'out' => string|null, 'auth' => callable|null, 'state' => array|null]
     */
    public function run(array $targets)
    {
        $this->prepareEnvironment();

        $connection = $this->app['db']->connection();
        $connection->beginTransaction();
        try {
            foreach ($targets as $target) {
                $this->exportTarget($target);
                $this->resetBetweenTargets();
            }
        } finally {
            $connection->rollBack();
        }

        return $this->log;
    }

    private function prepareEnvironment()
    {
        $config = $this->app['config'];
        $config->set('app.url', self::RENDER_ORIGIN);
        $config->set('app.asset_url', null);
        $config->set('session.driver', 'array');
        URL::forceRootUrl(self::RENDER_ORIGIN);

        Mail::fake();
        Notification::fake();
        Queue::fake();
    }

    private function resetBetweenTargets()
    {
        $auth = $this->app['auth'];
        foreach (array_keys($this->app['config']->get('auth.guards', [])) as $guard) {
            $instance = $auth->guard($guard);
            if (method_exists($instance, 'forgetUser')) {
                $instance->forgetUser();
            }
        }
        $auth->forgetGuards();
        // Empty the session store so that flashed data and errors do not leak into the next target.
        // Do NOT recreate the driver (SessionManager::forgetDrivers()): the Redirector keeps the
        // original 'session.store' instance, so redirect()->withErrors()/with() would flash into a
        // store that the next request no longer reads.
        $this->app['session']->driver()->invalidate();
    }

    private function exportTarget(array $target)
    {
        $path = $target['path'];
        $state = isset($target['state']) ? $target['state'] : [];
        $cookies = [];

        if (isset($target['auth']) && $target['auth'] !== null) {
            $user = call_user_func($target['auth']);
            $this->app['auth']->guard()->setUser($user);
            $this->app['auth']->shouldUse($this->app['config']->get('auth.defaults.guard'));
        }

        $query = isset($state['query']) ? $state['query'] : [];

        if (isset($state['session'])) {
            $this->injectSession($state['session']);
        }

        if (isset($state['submit'])) {
            list($response, $cookies) = $this->submit($path, $state['submit']);
        } else {
            $response = $this->handle(Request::create(self::RENDER_ORIGIN . $path, 'GET', $query, $cookies));
        }

        $out = isset($target['out']) ? $target['out'] : $path;
        $this->write($out, $response);
    }

    /**
     * Same approach as InteractsWithSession::withSession() in Laravel's testing helpers:
     * put data into the (array) session store before the request; StartSession merges it.
     */
    private function injectSession(array $data)
    {
        $store = $this->app['session']->driver();
        if (isset($data['errors'])) {
            $bag = new ViewErrorBag();
            $bag->put('default', new MessageBag($data['errors']));
            $store->put('errors', $bag);
        }
        if (isset($data['old'])) {
            $store->put('_old_input', $data['old']);
        }
        if (isset($data['flash'])) {
            foreach ($data['flash'] as $key => $value) {
                $store->put($key, $value);
            }
        }
        // Normalize the in-memory data the way a real request leaves it. With
        // 'session.serialization' => 'json' (default in newer Laravel), Store::start() expects
        // 'errors' as an array and rebuilds the ViewErrorBag from it; save() converts it.
        $store->save();
    }

    /**
     * GET the form page, take the CSRF token and the session cookie, submit, then follow redirects
     * with the same cookies.
     */
    private function submit($formPath, array $submit)
    {
        $cookies = [];
        $formResponse = $this->handle(Request::create(self::RENDER_ORIGIN . $formPath, 'GET'));
        $cookies = $this->mergeCookies($cookies, $formResponse);
        $token = $this->extractCsrfToken($formResponse->getContent());
        $this->log[] = ['step' => 'csrf-token', 'path' => $formPath, 'found' => $token !== null];

        $data = isset($submit['data']) ? $submit['data'] : [];
        if ($token !== null) {
            $data['_token'] = $token;
        }
        $request = Request::create(self::RENDER_ORIGIN . $submit['uri'], $submit['method'], $data, $cookies);
        $request->headers->set('referer', self::RENDER_ORIGIN . $formPath);
        $response = $this->handle($request);
        $cookies = $this->mergeCookies($cookies, $response);
        $this->log[] = ['step' => 'submit', 'uri' => $submit['uri'], 'status' => $response->getStatusCode()];

        $hops = 0;
        while ($response->isRedirection() && $hops < 5) {
            $location = $response->headers->get('Location');
            $this->log[] = ['step' => 'follow', 'location' => $location];
            $response = $this->handle(Request::create($location, 'GET', [], $cookies));
            $cookies = $this->mergeCookies($cookies, $response);
            $hops++;
        }

        return [$response, $cookies];
    }

    private function mergeCookies(array $cookies, Response $response)
    {
        foreach ($response->headers->getCookies() as $cookie) {
            /** @var Cookie $cookie */
            $cookies[$cookie->getName()] = $cookie->getValue();
        }

        return $cookies;
    }

    private function extractCsrfToken($html)
    {
        if (preg_match('/name="_token"\s+value="([^"]+)"/', $html, $m)) {
            return $m[1];
        }
        if (preg_match('/<meta name="csrf-token" content="([^"]+)"/', $html, $m)) {
            return $m[1];
        }

        return null;
    }

    private function handle(Request $request)
    {
        /** @var HttpKernel $kernel */
        $kernel = $this->app->make(HttpKernel::class);
        $response = $kernel->handle($request);
        $kernel->terminate($request, $response);

        return $response;
    }

    private function write($path, Response $response)
    {
        $status = $response->getStatusCode();
        $relative = trim($path, '/');
        $last = basename($relative);
        if ($relative === '') {
            $file = 'index.html';
        } elseif (strpos($last, '.') !== false) {
            $file = $relative;
        } else {
            $file = $relative . '/index.html';
        }

        if ($response->isRedirection()) {
            $location = $this->rewrite($response->headers->get('Location'));
            $content = '<!doctype html><meta http-equiv="refresh" content="0;url=' . htmlspecialchars($location) . '">';
        } else {
            $content = $this->rewrite((string) $response->getContent());
        }

        $full = $this->outputDir . '/' . $file;
        if (!is_dir(dirname($full))) {
            mkdir(dirname($full), 0777, true);
        }
        file_put_contents($full, $content);

        $this->log[] = [
            'step' => 'write',
            'path' => $path,
            'file' => $file,
            'status' => $status,
            'leftover_render_origin' => substr_count($content, 'mockkit.localhost'),
        ];
    }

    private function rewrite($content)
    {
        return str_replace(
            [self::RENDER_ORIGIN, str_replace('/', '\\/', self::RENDER_ORIGIN), '//mockkit.localhost'],
            ['', '', ''],
            $content
        );
    }
}
