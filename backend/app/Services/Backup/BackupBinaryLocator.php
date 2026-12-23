<?php

declare(strict_types=1);

namespace App\Services\Backup;

use App\Config\Env;
use RuntimeException;

/**
 * Resolves MySQL/MariaDB CLI tools (mysqldump, mysql, mysqlbinlog) safely on Windows/XAMPP and Linux.
 */
final class BackupBinaryLocator
{
    public static function mysqldump(): string
    {
        return self::locate(
            ['MYSQLDUMP_PATH'],
            ['mariadb-dump.exe', 'mysqldump.exe', 'mariadb-dump', 'mysqldump'],
            'Database dump binary (mysqldump / mariadb-dump) was not found on this server.'
        );
    }

    public static function mysql(): string
    {
        return self::locate(
            ['MYSQL_CLI_PATH'],
            ['mariadb.exe', 'mysql.exe', 'mariadb', 'mysql'],
            'MySQL client binary (mysql / mariadb) was not found on this server.'
        );
    }

    public static function mysqlbinlog(): ?string
    {
        try {
            return self::locate(
                ['MYSQLBINLOG_PATH'],
                ['mariadb-binlog.exe', 'mysqlbinlog.exe', 'mariadb-binlog', 'mysqlbinlog'],
                ''
            );
        } catch (RuntimeException) {
            return null;
        }
    }

    /**
     * Run a CLI command cleanly with optional stdin pipe and environment overrides (e.g. MYSQL_PWD).
     * Never exposes credentials in argv.
     */
    public static function runProcess(array $cmd, array $envOverrides = [], ?string $stdinFile = null, ?string $stdoutFile = null): array
    {
        $spec = [
            0 => $stdinFile !== null ? ['file', $stdinFile, 'r'] : ['pipe', 'r'],
            1 => $stdoutFile !== null ? ['file', $stdoutFile, 'w'] : ['pipe', 'w'],
            2 => ['pipe', 'w'],
        ];

        $command = PHP_OS_FAMILY === 'Windows'
            ? implode(' ', array_map(fn ($p) => self::escapeWindowsArg((string) $p), $cmd))
            : implode(' ', array_map(fn ($p) => escapeshellarg((string) $p), $cmd));

        $env = array_merge($_ENV, getenv() ?: [], $envOverrides);
        // Remove non-scalar entries so proc_open never emits warnings on Windows
        $cleanEnv = [];
        foreach ($env as $k => $v) {
            if (is_string($k) && (is_string($v) || is_numeric($v))) {
                $cleanEnv[$k] = (string) $v;
            }
        }

        $pipes = [];
        $proc = @proc_open($command, $spec, $pipes, null, $cleanEnv);
        if (!is_resource($proc)) {
            throw new RuntimeException('Failed to spawn server database process.', 500);
        }

        if ($stdinFile === null && isset($pipes[0]) && is_resource($pipes[0])) {
            fclose($pipes[0]);
        }
        $stdout = ($stdoutFile === null && isset($pipes[1]) && is_resource($pipes[1]))
            ? stream_get_contents($pipes[1])
            : '';
        if (isset($pipes[1]) && is_resource($pipes[1])) {
            fclose($pipes[1]);
        }
        $stderr = (isset($pipes[2]) && is_resource($pipes[2]))
            ? stream_get_contents($pipes[2])
            : '';
        if (isset($pipes[2]) && is_resource($pipes[2])) {
            fclose($pipes[2]);
        }

        $exitCode = proc_close($proc);
        return [
            'exit_code' => $exitCode,
            'stdout' => (string) $stdout,
            'stderr' => trim((string) $stderr),
        ];
    }

    private static function escapeWindowsArg(string $arg): string
    {
        if ($arg === '') {
            return '""';
        }
        if (preg_match('/^[a-zA-Z0-9_.\-:\/\\\\=]+$/', $arg) === 1) {
            return $arg;
        }
        return '"' . str_replace('"', '\"', $arg) . '"';
    }

    private static function locate(array $envKeys, array $names, string $errorMessage): string
    {
        foreach ($envKeys as $envKey) {
            $configured = trim((string) Env::get($envKey, ''));
            if ($configured !== '' && is_file($configured)) {
                return $configured;
            }
        }

        $phpRoot = dirname(PHP_BINARY, 2); // e.g., A:\xampp when PHP_BINARY is A:\xampp\php\php.exe
        $candidateDirs = array_unique(array_filter([
            'A:\\xampp\\mysql\\bin',
            'C:\\xampp\\mysql\\bin',
            'D:\\xampp\\mysql\\bin',
            $phpRoot . DIRECTORY_SEPARATOR . 'mysql' . DIRECTORY_SEPARATOR . 'bin',
            '/usr/bin',
            '/usr/local/bin',
            '/usr/local/mysql/bin',
            '/opt/homebrew/bin',
        ]));

        foreach ($candidateDirs as $dir) {
            foreach ($names as $name) {
                $full = rtrim($dir, '/\\') . DIRECTORY_SEPARATOR . $name;
                if (is_file($full)) {
                    return $full;
                }
            }
        }

        $finder = PHP_OS_FAMILY === 'Windows' ? 'where' : 'which';
        foreach ($names as $name) {
            $out = [];
            $code = 1;
            @exec($finder . ' ' . escapeshellarg($name) . ' 2>NUL', $out, $code);
            if ($code === 0 && !empty($out[0]) && is_file(trim($out[0]))) {
                return trim($out[0]);
            }
        }

        if ($errorMessage === '') {
            throw new RuntimeException('Binary not found.', 500);
        }
        throw new RuntimeException($errorMessage, 500);
    }
}
