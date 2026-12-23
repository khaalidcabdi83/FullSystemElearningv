<?php

declare(strict_types=1);

ini_set('display_errors', '0');
ini_set('html_errors', '0');
error_reporting(E_ALL);

set_error_handler(static function (int $severity, string $message, string $file, int $line): bool {
    if ($severity === E_DEPRECATED || $severity === E_USER_DEPRECATED || !(error_reporting() & $severity)) {
        return true;
    }
    throw new ErrorException($message, 500, $severity, $file, $line);
});

use App\Config\Env;
use App\Helpers\Autoloader;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Middleware\CorsMiddleware;
use App\Services\ActivityLogService;

require_once dirname(__DIR__) . '/app/Helpers/Autoloader.php';
Autoloader::register(dirname(__DIR__) . '/app');

Env::load(dirname(__DIR__) . '/.env');
CorsMiddleware::handle();

set_exception_handler(function (Throwable $e): never {
    $code = $e->getCode();
    $status = (is_int($code) && $code >= 400 && $code < 600) ? $code : 500;
    if ($status >= 500) {
        ActivityLogService::logSystem('ERROR', 'exception', $e->getMessage(), [
            'file' => basename($e->getFile()),
            'line' => $e->getLine(),
        ]);
    }
    $debug = filter_var(Env::get('APP_DEBUG', false), FILTER_VALIDATE_BOOLEAN);
    $message = ($status < 500 || $debug) ? $e->getMessage() : 'Internal server error.';
    Response::error($message, $status);
});

$request = new Request();
/** @var \App\Helpers\Router $router */
$router = require dirname(__DIR__) . '/routes/api.php';
$router->dispatch($request);
