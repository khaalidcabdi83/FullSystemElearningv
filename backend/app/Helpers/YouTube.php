<?php

declare(strict_types=1);

namespace App\Helpers;

/**
 * Strict YouTube URL parser & validator.
 * Supports:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * Blocks unsafe arbitrary iframe URLs.
 */
final class YouTube
{
    public static function extractVideoId(?string $url): ?string
    {
        if ($url === null) {
            return null;
        }
        $trimmed = trim($url);
        if ($trimmed === '') {
            return null;
        }

        $parts = @parse_url($trimmed);
        if (!is_array($parts)) {
            return null;
        }
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        if (!in_array($scheme, ['http', 'https'], true)) {
            return null;
        }
        $host = strtolower((string) ($parts['host'] ?? ''));
        $path = (string) ($parts['path'] ?? '');
        $query = (string) ($parts['query'] ?? '');

        $videoId = null;

        if ($host === 'youtu.be' || $host === 'www.youtu.be') {
            $seg = trim($path, '/');
            $videoId = explode('/', $seg)[0] ?? null;
        } elseif (in_array($host, ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'], true)) {
            if ($path === '/watch') {
                parse_str($query, $qParams);
                $videoId = isset($qParams['v']) ? (string) $qParams['v'] : null;
            } elseif (preg_match('#^/(embed|shorts|v)/([A-Za-z0-9_-]{11})(?:[/?]|$)#', $path, $m)) {
                $videoId = $m[2];
            }
        }

        if ($videoId !== null && preg_match('/^[A-Za-z0-9_-]{11}$/', $videoId)) {
            return $videoId;
        }
        return null;
    }

    public static function embedUrl(string $videoId): string
    {
        return 'https://www.youtube-nocookie.com/embed/' . rawurlencode($videoId) . '?rel=0&modestbranding=1';
    }
}
