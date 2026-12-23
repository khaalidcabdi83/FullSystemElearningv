<?php

declare(strict_types=1);

namespace App\Helpers;

final class Router
{
    private array $routes = [];

    public function add(string $method, string $pattern, array $handler, array $middlewares = []): void
    {
        $normalized = '/' . trim($pattern, '/');
        $regex = preg_replace('/\{([a-zA-Z0-9_]+)\}/', '(?P<$1>[^/]+)', $normalized);
        $this->routes[] = [
            'method' => strtoupper($method),
            'pattern' => $normalized,
            'regex' => '#^' . $regex . '$#',
            'handler' => $handler,
            'middlewares' => $middlewares,
        ];
    }

    public function get(string $pattern, array $handler, array $mw = []): void { $this->add('GET', $pattern, $handler, $mw); }
    public function post(string $pattern, array $handler, array $mw = []): void { $this->add('POST', $pattern, $handler, $mw); }
    public function put(string $pattern, array $handler, array $mw = []): void { $this->add('PUT', $pattern, $handler, $mw); }
    public function patch(string $pattern, array $handler, array $mw = []): void { $this->add('PATCH', $pattern, $handler, $mw); }
    public function delete(string $pattern, array $handler, array $mw = []): void { $this->add('DELETE', $pattern, $handler, $mw); }

    public function dispatch(Request $request): void
    {
        $method = $request->method();
        $path = $request->path();

        foreach ($this->routes as $route) {
            if ($route['method'] !== $method) {
                continue;
            }
            if (preg_match($route['regex'], $path, $matches) === 1) {
                $params = array_filter($matches, fn ($k) => is_string($k), ARRAY_FILTER_USE_KEY);
                $request->setParams($params);

                foreach ($route['middlewares'] as $mw) {
                    $mw($request);
                }

                [$class, $action] = $route['handler'];
                $controller = new $class();
                $controller->$action($request);
                return;
            }
        }

        Response::error("Endpoint not found: {$method} {$path}", 404);
    }
}
