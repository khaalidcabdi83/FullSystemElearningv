<?php

declare(strict_types=1);

namespace App\Services\Backup;

use Phar;
use PharData;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use RuntimeException;

/**
 * Coordinated File & Media Backup Service.
 * Archives student avatars, course thumbnails, lesson attachments, videos, certificates,
 * payment receipts, CMS uploads, and optionally logs into compressed .tar.gz with SHA-256 manifest.
 */
final class FileBackupService
{
    private const KNOWN_CATEGORIES = [
        'avatars' => 'Student profile images',
        'thumbnails' => 'Course images and thumbnails',
        'attachments' => 'Lesson attachments',
        'videos' => 'Videos and learning materials',
        'certificates' => 'Generated certificates',
        'receipts' => 'Payment receipts',
        'cms' => 'CMS website uploads',
    ];

    public static function uploadsRoot(): string
    {
        return dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . 'uploads';
    }

    /**
     * Builds a compressed .tar.gz archive of all application uploads and returns metadata + manifest.
     */
    public function createMediaArchive(string $destTarGzPath, bool $includeLogs = false): array
    {
        $uploadsRoot = self::uploadsRoot();
        if (!is_dir($uploadsRoot)) {
            @mkdir($uploadsRoot, 0755, true);
        }

        $stagingDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'aqoon_media_' . bin2hex(random_bytes(6));
        if (!mkdir($stagingDir, 0750, true) && !is_dir($stagingDir)) {
            throw new RuntimeException('Unable to allocate temporary media staging directory.', 500);
        }

        $manifestFiles = [];
        $categoryStats = [];
        foreach (array_keys(self::KNOWN_CATEGORIES) as $cat) {
            $categoryStats[$cat] = ['files' => 0, 'bytes' => 0];
        }
        $categoryStats['other'] = ['files' => 0, 'bytes' => 0];

        $totalRawBytes = 0;
        $totalFiles = 0;

        try {
            $this->collectDirectory($uploadsRoot, 'uploads', $stagingDir, $manifestFiles, $categoryStats, $totalRawBytes, $totalFiles);

            if ($includeLogs) {
                $logsDir = dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'logs';
                if (is_dir($logsDir)) {
                    $this->collectDirectory($logsDir, 'logs', $stagingDir, $manifestFiles, $categoryStats, $totalRawBytes, $totalFiles);
                }
            }

            $manifest = [
                'generated_at' => gmdate('c'),
                'uploads_root' => 'backend/public/uploads',
                'files_count' => $totalFiles,
                'total_raw_bytes' => $totalRawBytes,
                'categories' => $categoryStats,
                'files' => $manifestFiles,
            ];

            $manifestPath = $stagingDir . DIRECTORY_SEPARATOR . '.aqoonlearn_media_manifest.json';
            file_put_contents($manifestPath, json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

            $baseTar = preg_replace('/\.gz$/i', '', $destTarGzPath) ?: ($destTarGzPath . '.tar');
            @unlink($baseTar);
            @unlink($destTarGzPath);

            $phar = new PharData($baseTar);
            $phar->buildFromDirectory($stagingDir);
            $phar->compress(Phar::GZ);
            unset($phar);

            // PharData::compress writes $baseTar . '.gz'
            $generatedGz = $baseTar . '.gz';
            if ($generatedGz !== $destTarGzPath && is_file($generatedGz)) {
                rename($generatedGz, $destTarGzPath);
            }
            @unlink($baseTar);

            if (!is_file($destTarGzPath)) {
                throw new RuntimeException('Media archive compression did not produce output file.', 500);
            }

            return [
                'archive_path' => $destTarGzPath,
                'files_count' => $totalFiles,
                'uncompressed_bytes' => $totalRawBytes,
                'archive_bytes' => (int) filesize($destTarGzPath),
                'sha256' => hash_file('sha256', $destTarGzPath) ?: '',
                'categories' => $categoryStats,
                'manifest' => $manifest,
            ];
        } finally {
            $this->recursiveDelete($stagingDir);
        }
    }

    /**
     * Verifies a .tar.gz media archive can be opened cleanly and contains its manifest.
     */
    public function verifyArchiveReadability(string $tarGzPath): array
    {
        if (!is_file($tarGzPath)) {
            throw new RuntimeException('Media archive file is missing.', 404);
        }
        $phar = new PharData($tarGzPath);
        $count = 0;
        $hasManifest = false;
        foreach (new RecursiveIteratorIterator($phar) as $file) {
            $count++;
            if (str_ends_with($file->getFilename(), '.aqoonlearn_media_manifest.json')) {
                $hasManifest = true;
            }
        }
        unset($phar);
        if (!$hasManifest && $count === 0) {
            throw new RuntimeException('Media archive is empty or unreadable.', 422);
        }
        return ['entries' => $count, 'has_manifest' => $hasManifest];
    }

    /**
     * Restores uploads safely from a verified .tar.gz media archive with path-traversal protection.
     */
    public function restoreMediaArchive(string $tarGzPath, bool $wipeStagingOnly = false): array
    {
        if (!is_file($tarGzPath)) {
            throw new RuntimeException('Media archive not found for restore.', 404);
        }

        $extractTmp = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'aqoon_restore_' . bin2hex(random_bytes(6));
        mkdir($extractTmp, 0750, true);

        try {
            $phar = new PharData($tarGzPath);
            // Validate every entry before extraction to neutralize zip-slip / path traversal
            $it = new RecursiveIteratorIterator($phar);
            foreach ($it as $entry) {
                $sub = str_replace('\\', '/', $it->getSubPathName());
                if (str_contains($sub, '..')) {
                    throw new RuntimeException('Unsafe path traversal entry detected inside backup archive.', 422);
                }
            }
            $phar->extractTo($extractTmp, null, true);
            unset($phar);

            $manifestFile = $extractTmp . DIRECTORY_SEPARATOR . '.aqoonlearn_media_manifest.json';
            $manifest = is_file($manifestFile) ? (json_decode((string) file_get_contents($manifestFile), true) ?: []) : [];

            $restoredCount = 0;
            $extractedUploads = $extractTmp . DIRECTORY_SEPARATOR . 'uploads';
            if (is_dir($extractedUploads) && !$wipeStagingOnly) {
                $targetUploads = self::uploadsRoot();
                if (!is_dir($targetUploads)) {
                    @mkdir($targetUploads, 0755, true);
                }
                $restoredCount = $this->copyDirectory($extractedUploads, $targetUploads);
            } elseif (is_dir($extractedUploads) && $wipeStagingOnly) {
                $restoredCount = $this->countFiles($extractedUploads);
            }

            return [
                'files_restored' => $restoredCount,
                'manifest_files' => (int) ($manifest['files_count'] ?? $restoredCount),
            ];
        } finally {
            $this->recursiveDelete($extractTmp);
        }
    }

    private function collectDirectory(
        string $sourceDir,
        string $archivePrefix,
        string $stagingRoot,
        array &$manifestFiles,
        array &$categoryStats,
        int &$totalRawBytes,
        int &$totalFiles
    ): void {
        if (!is_dir($sourceDir)) {
            return;
        }
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($sourceDir, RecursiveDirectoryIterator::SKIP_DOTS)
        );

        foreach ($it as $fileInfo) {
            if (!$fileInfo->isFile()) {
                continue;
            }
            $srcFile = $fileInfo->getPathname();
            $relInsideSource = ltrim(str_replace('\\', '/', substr($srcFile, strlen($sourceDir))), '/');
            if ($relInsideSource === '.gitkeep') {
                continue;
            }
            $archiveRel = $archivePrefix . '/' . $relInsideSource;
            $destFile = $stagingRoot . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $archiveRel);
            $destParent = dirname($destFile);
            if (!is_dir($destParent)) {
                mkdir($destParent, 0750, true);
            }
            copy($srcFile, $destFile);

            $size = (int) $fileInfo->getSize();
            $totalRawBytes += $size;
            $totalFiles++;

            $topSegment = explode('/', $relInsideSource)[0] ?? 'other';
            $catKey = isset($categoryStats[$topSegment]) ? $topSegment : 'other';
            $categoryStats[$catKey]['files']++;
            $categoryStats[$catKey]['bytes'] += $size;

            $manifestFiles[] = [
                'path' => $archiveRel,
                'size' => $size,
                'sha256' => hash_file('sha256', $srcFile) ?: '',
                'mtime' => gmdate('c', (int) $fileInfo->getMTime()),
            ];
        }
    }

    private function copyDirectory(string $src, string $dst): int
    {
        $copied = 0;
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($src, RecursiveDirectoryIterator::SKIP_DOTS),
            RecursiveIteratorIterator::SELF_FIRST
        );
        foreach ($it as $item) {
            $rel = ltrim(str_replace('\\', '/', substr($item->getPathname(), strlen($src))), '/');
            $target = $dst . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $rel);
            if ($item->isDir()) {
                if (!is_dir($target)) {
                    mkdir($target, 0755, true);
                }
            } elseif ($item->isFile()) {
                if (!is_dir(dirname($target))) {
                    mkdir(dirname($target), 0755, true);
                }
                copy($item->getPathname(), $target);
                $copied++;
            }
        }
        return $copied;
    }

    private function countFiles(string $dir): int
    {
        $count = 0;
        $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, RecursiveDirectoryIterator::SKIP_DOTS));
        foreach ($it as $item) {
            if ($item->isFile()) {
                $count++;
            }
        }
        return $count;
    }

    private function recursiveDelete(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }
        $it = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($dir, RecursiveDirectoryIterator::SKIP_DOTS),
            RecursiveIteratorIterator::CHILD_FIRST
        );
        foreach ($it as $item) {
            $item->isDir() ? @rmdir($item->getPathname()) : @unlink($item->getPathname());
        }
        @rmdir($dir);
    }
}
