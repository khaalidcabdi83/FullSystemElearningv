<?php

declare(strict_types=1);

namespace App\Helpers;

final class Request
{
    private array $body;
    private array $query;
    private array $params = [];
    private ?array $authUser = null;

    public function __construct()
    {
        $this->query = $_GET;
        $raw = file_get_contents('php://input');
        $decoded = is_string($raw) && $raw !== '' ? json_decode($raw, true) : null;
        if (is_array($decoded)) {
            $this->body = $decoded;
        } elseif (!empty($_POST)) {
            $this->body = $_POST;
        } else {
            $this->body = [];
        }
    }

    public function method(): string
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    }

    public function path(): string
    {
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        // Strip subdirectory prefix (e.g., /AQoonL_LEarning) and /api prefix
        $scriptDir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? ''));
        if ($scriptDir !== '/' && $scriptDir !== '.' && str_starts_with($uri, $scriptDir)) {
            $uri = substr($uri, strlen($scriptDir));
        }
        // Also support Apache rewrite from /AQoonL_LEarning/api/* -> backend/public/index.php
        if (preg_match('#^(?:/[^/]+)?/api(/.*)?$#', $uri, $matches)) {
            $uri = $matches[1] ?? '/';
        }
        return '/' . trim($uri, '/');
    }

    public function all(): array
    {
        return $this->body;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->body[$key] ?? $default;
    }

    public function query(string $key, mixed $default = null): mixed
    {
        return $this->query[$key] ?? $default;
    }

    public function queryAll(): array
    {
        return $this->query;
    }

    public function setParams(array $params): void
    {
        $this->params = $params;
    }

    public function param(string $key, mixed $default = null): mixed
    {
        return $this->params[$key] ?? $default;
    }

    public function bearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? '';

        if (!$header && function_exists('apache_request_headers')) {
            $headers = apache_request_headers();
            $header = $headers['Authorization'] ?? $headers['authorization'] ?? '';
        }

        if (preg_match('/Bearer\s+(.+)/i', (string) $header, $matches)) {
            return trim($matches[1]);
        }
        return null;
    }

    public function ip(): string
    {
        return (string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1');
    }

    public function userAgent(): string
    {
        return substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? 'unknown'), 0, 250);
    }

    public function setUser(array $user): void
    {
        $this->authUser = $user;
    }

    public function user(): ?array
    {
        return $this->authUser;
    }

    public function userId(): ?int
    {
        return isset($this->authUser['id']) ? (int) $this->authUser['id'] : null;
    }
}
