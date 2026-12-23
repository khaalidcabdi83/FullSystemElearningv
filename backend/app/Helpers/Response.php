<?php

declare(strict_types=1);

namespace App\Helpers;

final class Response
{
    public static function json(
        bool $success,
        string $message,
        mixed $data = null,
        int $status = 200,
        mixed $errors = null,
        array $extra = []
    ): never {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');

        $payload = array_merge([
            'success' => $success,
            'message' => $message,
            'data' => $data,
            'errors' => $errors,
        ], $extra);

        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function success(string $message = 'Operation successful', mixed $data = null, int $status = 200): never
    {
        self::json(true, $message, $data, $status, null);
    }

    public static function error(
        string $message = 'Operation failed',
        int $status = 400,
        mixed $errors = null,
        array $extra = []
    ): never {
        self::json(false, $message, null, $status, $errors, $extra);
    }

    public static function csv(string $filename, array $headers, array $rows): never
    {
        http_response_code(200);
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . preg_replace('/[^a-zA-Z0-9._-]/', '_', $filename) . '"');

        $out = fopen('php://output', 'w');
        if ($out !== false) {
            fputcsv($out, $headers);
            foreach ($rows as $row) {
                fputcsv($out, $row);
            }
            fclose($out);
        }
        exit;
    }
}
