<?php

declare(strict_types=1);

namespace App\Services\Backup;

use App\Config\Env;
use RuntimeException;

/**
 * Streaming AES-256-GCM encryption & integrity service for backup archives and storage credentials.
 * Uses server-side HKDF key derivation from BACKUP_ENCRYPTION_KEY or APP_SECRET (never stored in SQL or sent to frontend).
 */
final class BackupCryptoService
{
    private const MAGIC = 'AQENC1';
    private const CIPHER = 'aes-256-gcm';
    private const CHUNK_BYTES = 2097152; // 2 MB streaming chunks
    private const IV_BYTES = 12;
    private const TAG_BYTES = 16;

    public static function deriveKey(): string
    {
        $raw = (string) (Env::get('BACKUP_ENCRYPTION_KEY', '') ?: Env::get('APP_SECRET', ''));
        if (strlen($raw) < 16) {
            throw new RuntimeException('Server encryption secret is not configured cleanly in backend/.env.', 500);
        }
        return hash_hkdf('sha256', $raw, 32, 'aqoonlearn-backup-aes-256-gcm-v1');
    }

    /**
     * Encrypts a file chunk-by-chunk with AES-256-GCM so archives of any size use ~2MB RAM.
     * Format: [6B MAGIC 'AQENC1'] repeated ([4B uint32BE len][12B IV][16B TAG][ciphertext])
     */
    public static function encryptFile(string $srcPath, string $dstPath): array
    {
        if (!is_file($srcPath)) {
            throw new RuntimeException('Source file missing for encryption.', 500);
        }
        $key = self::deriveKey();

        $in = fopen($srcPath, 'rb');
        $out = fopen($dstPath, 'wb');
        if (!$in || !$out) {
            if ($in) fclose($in);
            if ($out) fclose($out);
            throw new RuntimeException('Unable to open streams for backup encryption.', 500);
        }

        $firstIvHex = '';
        $firstTagHex = '';

        try {
            fwrite($out, self::MAGIC);
            while (!feof($in)) {
                $chunk = fread($in, self::CHUNK_BYTES);
                if ($chunk === false) {
                    throw new RuntimeException('Failed reading source backup stream.', 500);
                }
                if ($chunk === '' && feof($in)) {
                    break;
                }
                $iv = random_bytes(self::IV_BYTES);
                $tag = '';
                $cipher = openssl_encrypt($chunk, self::CIPHER, $key, OPENSSL_RAW_DATA, $iv, $tag, '', self::TAG_BYTES);
                if ($cipher === false || strlen($tag) !== self::TAG_BYTES) {
                    throw new RuntimeException('AES-256-GCM encryption failed.', 500);
                }
                if ($firstIvHex === '') {
                    $firstIvHex = bin2hex($iv);
                    $firstTagHex = bin2hex($tag);
                }
                fwrite($out, pack('N', strlen($cipher)) . $iv . $tag . $cipher);
            }
        } finally {
            fclose($in);
            fclose($out);
        }

        $sha256 = hash_file('sha256', $dstPath) ?: '';
        return [
            'iv_hex' => $firstIvHex,
            'tag_hex' => $firstTagHex,
            'sha256' => $sha256,
            'size_bytes' => (int) (filesize($dstPath) ?: 0),
        ];
    }

    /**
     * Decrypts and authenticates an AQENC1 encrypted backup file.
     * Throws immediately if the file is truncated, tampered, or encrypted with a different secret.
     */
    public static function decryptFile(string $srcPath, string $dstPath): array
    {
        return self::streamVerifyOrDecrypt($srcPath, $dstPath);
    }

    /**
     * Verifies every chunk's AES-256-GCM authentication tag without keeping plaintext on disk.
     */
    public static function verifyEncryptedFile(string $srcPath): array
    {
        return self::streamVerifyOrDecrypt($srcPath, null);
    }

    private static function streamVerifyOrDecrypt(string $srcPath, ?string $dstPath): array
    {
        if (!is_file($srcPath)) {
            throw new RuntimeException('Encrypted backup archive does not exist on disk.', 404);
        }
        $key = self::deriveKey();
        $in = fopen($srcPath, 'rb');
        $out = $dstPath !== null ? fopen($dstPath, 'wb') : null;

        if (!$in || ($dstPath !== null && !$out)) {
            if ($in) fclose($in);
            if ($out) fclose($out);
            throw new RuntimeException('Unable to open encrypted backup stream.', 500);
        }

        $chunksVerified = 0;
        $plaintextBytes = 0;

        try {
            $magic = fread($in, strlen(self::MAGIC));
            if ($magic !== self::MAGIC) {
                throw new RuntimeException('Invalid encrypted backup header (expected AQENC1).', 422);
            }

            while (!feof($in)) {
                $lenBin = fread($in, 4);
                if ($lenBin === '' || $lenBin === false) {
                    if (feof($in)) {
                        break;
                    }
                    throw new RuntimeException('Corrupted chunk length in encrypted archive.', 422);
                }
                if (strlen($lenBin) !== 4) {
                    throw new RuntimeException('Truncated chunk header in encrypted archive.', 422);
                }
                $unpacked = unpack('Nlen', $lenBin);
                $cipherLen = (int) ($unpacked['len'] ?? 0);
                if ($cipherLen <= 0 || $cipherLen > self::CHUNK_BYTES + 1024) {
                    throw new RuntimeException('Invalid chunk size in encrypted archive.', 422);
                }

                $iv = self::readExact($in, self::IV_BYTES);
                $tag = self::readExact($in, self::TAG_BYTES);
                $cipher = self::readExact($in, $cipherLen);

                $plain = openssl_decrypt($cipher, self::CIPHER, $key, OPENSSL_RAW_DATA, $iv, $tag);
                if ($plain === false) {
                    throw new RuntimeException('Encrypted backup authentication failed (tampered archive or mismatched encryption key).', 422);
                }

                $chunksVerified++;
                $plaintextBytes += strlen($plain);
                if ($out !== null) {
                    fwrite($out, $plain);
                }
            }
        } finally {
            fclose($in);
            if ($out !== null) {
                fclose($out);
            }
        }

        return [
            'chunks_verified' => $chunksVerified,
            'plaintext_bytes' => $plaintextBytes,
        ];
    }

    private static function readExact($handle, int $length): string
    {
        $buf = '';
        while (strlen($buf) < $length && !feof($handle)) {
            $part = fread($handle, $length - strlen($buf));
            if ($part === false || $part === '') {
                break;
            }
            $buf .= $part;
        }
        if (strlen($buf) !== $length) {
            throw new RuntimeException('Unexpected EOF while reading encrypted backup archive.', 422);
        }
        return $buf;
    }

    /**
     * Encrypts storage credentials JSON for safe at-rest DB storage (never returned raw to clients).
     */
    public static function encryptCredentials(array $credentials): array
    {
        $key = self::deriveKey();
        $iv = random_bytes(self::IV_BYTES);
        $tag = '';
        $json = json_encode($credentials, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';
        $cipher = openssl_encrypt($json, self::CIPHER, $key, OPENSSL_RAW_DATA, $iv, $tag, '', self::TAG_BYTES);
        if ($cipher === false) {
            throw new RuntimeException('Unable to encrypt storage credentials.', 500);
        }
        return [
            'cipher' => base64_encode($tag . $cipher),
            'iv' => bin2hex($iv),
        ];
    }

    public static function decryptCredentials(?string $cipherB64, ?string $ivHex): array
    {
        if (!$cipherB64 || !$ivHex) {
            return [];
        }
        $key = self::deriveKey();
        $raw = base64_decode($cipherB64, true);
        $iv = @hex2bin($ivHex);
        if ($raw === false || $iv === false || strlen($raw) <= self::TAG_BYTES) {
            return [];
        }
        $tag = substr($raw, 0, self::TAG_BYTES);
        $cipher = substr($raw, self::TAG_BYTES);
        $json = openssl_decrypt($cipher, self::CIPHER, $key, OPENSSL_RAW_DATA, $iv, $tag);
        if ($json === false) {
            return [];
        }
        return json_decode($json, true) ?: [];
    }
}
