<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Config\Env;
use RuntimeException;

final class FileUpload
{
    private const IMAGE_MIMES = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    private const ATTACHMENT_MIMES = [
        'application/pdf' => 'pdf',
        'application/zip' => 'zip',
        'text/plain' => 'txt',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation' => 'pptx',
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
    ];

    public static function storeImage(array $file, string $subFolder = 'general'): string
    {
        return self::store($file, $subFolder, self::IMAGE_MIMES);
    }

    public static function storeAttachment(array $file, string $subFolder = 'attachments'): string
    {
        return self::store($file, $subFolder, self::ATTACHMENT_MIMES);
    }

    private static function store(array $file, string $subFolder, array $allowedMimes): string
    {
        if (!isset($file['error']) || $file['error'] !== UPLOAD_ERR_OK) {
            throw new RuntimeException('File upload failed or no file received.', 400);
        }

        $maxBytes = (int) Env::get('UPLOAD_MAX_BYTES', 5242880);
        if (($file['size'] ?? 0) <= 0 || $file['size'] > $maxBytes) {
            throw new RuntimeException('Uploaded file exceeds the allowed size limit.', 422);
        }

        $tmpPath = (string) ($file['tmp_name'] ?? '');
        if (!is_uploaded_file($tmpPath) && !is_file($tmpPath)) {
            throw new RuntimeException('Invalid upload source.', 400);
        }

        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $detectedMime = $finfo ? finfo_file($finfo, $tmpPath) : null;
        unset($finfo);

        if (!$detectedMime || !isset($allowedMimes[$detectedMime])) {
            throw new RuntimeException('Unsupported or unsafe file type detected.', 422);
        }

        // Prevent double-extension executable disguises
        $origName = (string) ($file['name'] ?? '');
        if (preg_match('/\.(php\d*|phtml|phar|exe|sh|bat|js|html|htm|svg)$/i', $origName)) {
            throw new RuntimeException('Executable or script files are strictly prohibited.', 422);
        }

        $ext = $allowedMimes[$detectedMime];
        $safeFolder = preg_replace('/[^a-zA-Z0-9_-]/', '', $subFolder) ?: 'general';
        $uploadRoot = dirname(__DIR__, 2) . '/public/uploads/' . $safeFolder;
        if (!is_dir($uploadRoot) && !mkdir($uploadRoot, 0755, true) && !is_dir($uploadRoot)) {
            throw new RuntimeException('Unable to prepare upload directory.', 500);
        }

        $filename = bin2hex(random_bytes(16)) . '.' . $ext;
        $destPath = $uploadRoot . '/' . $filename;

        $moved = is_uploaded_file($tmpPath)
            ? move_uploaded_file($tmpPath, $destPath)
            : rename($tmpPath, $destPath);

        if (!$moved) {
            throw new RuntimeException('Failed to store uploaded file.', 500);
        }

        return "{$safeFolder}/{$filename}";
    }
}
