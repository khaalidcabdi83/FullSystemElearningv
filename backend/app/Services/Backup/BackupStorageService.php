<?php

declare(strict_types=1);

namespace App\Services\Backup;

use App\Config\Database;
use App\Helpers\Security;
use App\Services\ActivityLogService;
use RuntimeException;

/**
 * Manages backup storage destinations (Protected Local Vault, AWS S3 / S3-Compatible via SigV4, Remote HTTP).
 * Strictly protects credentials at rest and never exposes secrets to frontend APIs.
 */
final class BackupStorageService
{
    public function listLocations(): array
    {
        $rows = Database::connection()->query(
            'SELECT id, name, storage_type, endpoint_url, bucket_or_path, region, path_prefix,
                    is_default, is_active, last_tested_at, last_test_status, last_test_message,
                    (encrypted_credentials IS NOT NULL AND encrypted_credentials <> "") AS has_credentials,
                    created_at, updated_at
             FROM backup_storage_locations
             ORDER BY is_default DESC, id ASC'
        )->fetchAll();

        foreach ($rows as &$row) {
            $row['has_credentials'] = (bool) $row['has_credentials'];
            $row['is_default'] = (bool) $row['is_default'];
            $row['is_active'] = (bool) $row['is_active'];
        }
        return $rows;
    }

    public function getLocationRaw(int $id): array
    {
        $stmt = Database::connection()->prepare('SELECT * FROM backup_storage_locations WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            throw new RuntimeException('Backup storage location not found.', 404);
        }
        return $row;
    }

    public function getDefaultLocation(): array
    {
        $pdo = Database::connection();
        $row = $pdo->query('SELECT * FROM backup_storage_locations WHERE is_default = 1 AND is_active = 1 LIMIT 1')->fetch();
        if (!$row) {
            $row = $pdo->query('SELECT * FROM backup_storage_locations WHERE is_active = 1 ORDER BY id ASC LIMIT 1')->fetch();
        }
        if (!$row) {
            throw new RuntimeException('No active backup storage location is configured.', 500);
        }
        return $row;
    }

    public function saveLocation(?int $id, array $input, int $actorId, string $actorRole, string $ip): array
    {
        $pdo = Database::connection();
        $name = Security::cleanString((string) ($input['name'] ?? ''));
        $type = (string) ($input['storage_type'] ?? 'local');
        $allowedTypes = ['local', 's3', 's3_compatible', 'remote_sftp', 'remote_http'];
        if ($name === '' || !in_array($type, $allowedTypes, true)) {
            throw new RuntimeException('Valid storage name and storage_type are required.', 422);
        }

        $bucketOrPath = Security::cleanString((string) ($input['bucket_or_path'] ?? 'storage/backups'));
        if ($bucketOrPath === '') {
            throw new RuntimeException('Bucket name or protected directory path is required.', 422);
        }

        // Prevent setting public webroot folders as local backup destinations
        if ($type === 'local') {
            $normalized = str_replace('\\', '/', strtolower($bucketOrPath));
            if (str_contains($normalized, 'public/') || str_starts_with($normalized, 'dist') || str_contains($normalized, '..')) {
                throw new RuntimeException('Local backup vault cannot reside in a public web directory or use path traversal.', 422);
            }
        }

        $endpoint = Security::cleanString((string) ($input['endpoint_url'] ?? '')) ?: null;
        $region = Security::cleanString((string) ($input['region'] ?? 'us-east-1')) ?: null;
        $prefix = trim(Security::cleanString((string) ($input['path_prefix'] ?? 'aqoonlearn-backups/')), '/') . '/';
        $isDefault = !empty($input['is_default']) ? 1 : 0;
        $isActive = array_key_exists('is_active', $input) ? (!empty($input['is_active']) ? 1 : 0) : 1;

        $creds = [];
        foreach (['access_key', 'secret_key', 'bearer_token', 'username', 'password'] as $ck) {
            if (!empty($input[$ck])) {
                $creds[$ck] = trim((string) $input[$ck]);
            }
        }
        $encrypted = !empty($creds) ? BackupCryptoService::encryptCredentials($creds) : null;

        if ($isDefault === 1) {
            $pdo->exec('UPDATE backup_storage_locations SET is_default = 0');
        }

        if ($id !== null && $id > 0) {
            $existing = $this->getLocationRaw($id);
            $pdo->prepare(
                'UPDATE backup_storage_locations
                 SET name = :nm, storage_type = :st, endpoint_url = :ep, bucket_or_path = :bp,
                     region = :rg, path_prefix = :px,
                     encrypted_credentials = :ec, credentials_iv = :iv,
                     is_default = :df, is_active = :act
                 WHERE id = :id'
            )->execute([
                ':nm' => $name,
                ':st' => $type,
                ':ep' => $endpoint,
                ':bp' => $bucketOrPath,
                ':rg' => $region,
                ':px' => $prefix,
                ':ec' => $encrypted ? $encrypted['cipher'] : $existing['encrypted_credentials'],
                ':iv' => $encrypted ? $encrypted['iv'] : $existing['credentials_iv'],
                ':df' => $isDefault,
                ':act' => $isActive,
                ':id' => $id,
            ]);
            ActivityLogService::log($actorId, $actorRole, 'BACKUP_STORAGE_UPDATED', "Updated backup storage target '{$name}'.", 'backup_storage', $id, 'Completed', $ip);
        } else {
            $pdo->prepare(
                'INSERT INTO backup_storage_locations
                 (name, storage_type, endpoint_url, bucket_or_path, region, path_prefix, encrypted_credentials, credentials_iv, is_default, is_active, created_by)
                 VALUES (:nm, :st, :ep, :bp, :rg, :px, :ec, :iv, :df, :act, :cb)'
            )->execute([
                ':nm' => $name,
                ':st' => $type,
                ':ep' => $endpoint,
                ':bp' => $bucketOrPath,
                ':rg' => $region,
                ':px' => $prefix,
                ':ec' => $encrypted['cipher'] ?? null,
                ':iv' => $encrypted['iv'] ?? null,
                ':df' => $isDefault,
                ':act' => $isActive,
                ':cb' => $actorId,
            ]);
            $id = (int) $pdo->lastInsertId();
            ActivityLogService::log($actorId, $actorRole, 'BACKUP_STORAGE_CREATED', "Created backup storage target '{$name}' ({$type}).", 'backup_storage', $id, 'Completed', $ip);
        }

        return array_values(array_filter($this->listLocations(), fn ($r) => (int) $r['id'] === $id))[0] ?? [];
    }

    public function deleteLocation(int $id, int $actorId, string $actorRole, string $ip): void
    {
        $row = $this->getLocationRaw($id);
        if ((int) $row['is_default'] === 1) {
            throw new RuntimeException('Cannot delete the active default storage location.', 422);
        }
        Database::connection()->prepare('DELETE FROM backup_storage_locations WHERE id = :id')->execute([':id' => $id]);
        ActivityLogService::log($actorId, $actorRole, 'BACKUP_STORAGE_DELETED', "Deleted storage location '{$row['name']}'.", 'backup_storage', $id, 'Completed', $ip);
    }

    public function testLocation(int $id): array
    {
        $loc = $this->getLocationRaw($id);
        $status = 'unreachable';
        $message = '';

        try {
            if ($loc['storage_type'] === 'local') {
                $dir = self::resolveLocalPath((string) $loc['bucket_or_path']);
                if (!is_dir($dir) && !@mkdir($dir, 0750, true) && !is_dir($dir)) {
                    throw new RuntimeException("Directory '{$dir}' could not be created.");
                }
                $probe = $dir . '/.write_probe_' . bin2hex(random_bytes(4));
                if (@file_put_contents($probe, 'ok') === false) {
                    throw new RuntimeException("Directory '{$dir}' is not writable.");
                }
                @unlink($probe);
                $status = 'reachable';
                $message = "Protected local directory writable ({$dir}).";
            } elseif (in_array($loc['storage_type'], ['s3', 's3_compatible'], true)) {
                $res = $this->s3Request($loc, 'HEAD', '');
                if ($res['code'] >= 200 && $res['code'] < 400) {
                    $status = 'reachable';
                    $message = "S3 bucket '{$loc['bucket_or_path']}' reachable (HTTP {$res['code']}).";
                } else {
                    throw new RuntimeException("S3 connectivity returned HTTP {$res['code']}.");
                }
            } elseif ($loc['storage_type'] === 'remote_http') {
                $res = $this->httpProbe($loc);
                $status = $res['ok'] ? 'reachable' : 'unreachable';
                $message = $res['message'];
            } else {
                throw new RuntimeException('Remote SFTP testing requires CLI sftp/ssh2 extension on this host.');
            }
        } catch (\Throwable $e) {
            $status = 'unreachable';
            $message = $e->getMessage();
        }

        Database::connection()->prepare(
            'UPDATE backup_storage_locations SET last_tested_at = NOW(), last_test_status = :st, last_test_message = :msg WHERE id = :id'
        )->execute([':st' => $status, ':msg' => substr($message, 0, 500), ':id' => $id]);

        return [
            'id' => $id,
            'status' => $status,
            'message' => $message,
        ];
    }

    /**
     * Uploads a local vault file to an independent remote storage location (if remote type is configured).
     */
    public function pushArtifact(array $loc, string $localFile, string $remoteObjectKey): bool
    {
        $type = (string) ($loc['storage_type'] ?? 'local');
        if ($type === 'local') {
            return false;
        }
        if (in_array($type, ['s3', 's3_compatible'], true)) {
            $res = $this->s3Request($loc, 'PUT', $remoteObjectKey, $localFile);
            if ($res['code'] >= 200 && $res['code'] < 300) {
                return true;
            }
            throw new RuntimeException("S3 upload failed with HTTP {$res['code']}: {$res['body']}", 502);
        }
        if ($type === 'remote_http') {
            $creds = BackupCryptoService::decryptCredentials($loc['encrypted_credentials'] ?? null, $loc['credentials_iv'] ?? null);
            $url = rtrim((string) $loc['endpoint_url'], '/') . '/' . ltrim($remoteObjectKey, '/');
            $ch = curl_init($url);
            $fh = fopen($localFile, 'rb');
            $headers = ['Content-Type: application/octet-stream'];
            if (!empty($creds['bearer_token'])) {
                $headers[] = 'Authorization: Bearer ' . $creds['bearer_token'];
            }
            curl_setopt_array($ch, [
                CURLOPT_PUT => true,
                CURLOPT_INFILE => $fh,
                CURLOPT_INFILESIZE => (int) filesize($localFile),
                CURLOPT_HTTPHEADER => $headers,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 120,
            ]);
            $body = (string) curl_exec($ch);
            $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            if ($fh) fclose($fh);
            if ($code >= 200 && $code < 300) {
                return true;
            }
            throw new RuntimeException("Remote HTTP backup upload failed (HTTP {$code}): {$body}", 502);
        }
        throw new RuntimeException("Remote transport '{$type}' is not available on this host.", 422);
    }

    public static function resolveLocalPath(string $configuredPath = 'storage/backups'): string
    {
        $clean = trim(str_replace(['..', '\\'], ['', '/'], $configuredPath), '/');
        if (preg_match('/^[a-zA-Z]:\//', $clean) === 1 || str_starts_with($configuredPath, '/')) {
            return rtrim($configuredPath, '/\\');
        }
        return dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $clean ?: 'storage/backups');
    }

    private function httpProbe(array $loc): array
    {
        $url = trim((string) ($loc['endpoint_url'] ?? ''));
        if ($url === '') {
            return ['ok' => false, 'message' => 'Endpoint URL is missing.'];
        }
        $creds = BackupCryptoService::decryptCredentials($loc['encrypted_credentials'] ?? null, $loc['credentials_iv'] ?? null);
        $headers = [];
        if (!empty($creds['bearer_token'])) {
            $headers[] = 'Authorization: Bearer ' . $creds['bearer_token'];
        }
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_NOBODY => true,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 10,
        ]);
        curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        if ($code >= 200 && $code < 400) {
            return ['ok' => true, 'message' => "Remote HTTP endpoint reachable (HTTP {$code})."];
        }
        return ['ok' => false, 'message' => $err ?: "HTTP status {$code}"];
    }

    /**
     * Pure-PHP AWS SigV4 request for AWS S3 and S3-compatible services (MinIO, R2, Spaces, B2).
     */
    private function s3Request(array $loc, string $method, string $objectKey, ?string $uploadFile = null): array
    {
        $creds = BackupCryptoService::decryptCredentials($loc['encrypted_credentials'] ?? null, $loc['credentials_iv'] ?? null);
        $accessKey = (string) ($creds['access_key'] ?? '');
        $secretKey = (string) ($creds['secret_key'] ?? '');
        $region = (string) ($loc['region'] ?? 'us-east-1');
        $bucket = trim((string) $loc['bucket_or_path'], '/');

        if ($accessKey === '' || $secretKey === '' || $bucket === '') {
            throw new RuntimeException('S3 access_key, secret_key, and bucket are required.', 422);
        }

        $endpoint = trim((string) ($loc['endpoint_url'] ?? ''));
        if ($endpoint === '') {
            $endpoint = "https://{$bucket}.s3.{$region}.amazonaws.com";
            $canonicalUri = '/' . ltrim($objectKey, '/');
        } else {
            $endpoint = rtrim($endpoint, '/');
            $canonicalUri = '/' . $bucket . ($objectKey !== '' ? '/' . ltrim($objectKey, '/') : '');
        }

        $parsed = parse_url($endpoint);
        $host = ($parsed['host'] ?? '') . (isset($parsed['port']) ? ':' . $parsed['port'] : '');
        $url = ($parsed['scheme'] ?? 'https') . '://' . $host . $canonicalUri;

        $amzDate = gmdate('Ymd\THis\Z');
        $dateStamp = gmdate('Ymd');
        $payloadHash = $uploadFile !== null ? (hash_file('sha256', $uploadFile) ?: '') : hash('sha256', '');

        $canonicalHeaders = "host:{$host}\nx-amz-content-sha256:{$payloadHash}\nx-amz-date:{$amzDate}\n";
        $signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
        $canonicalReq = "{$method}\n{$canonicalUri}\n\n{$canonicalHeaders}\n{$signedHeaders}\n{$payloadHash}";

        $scope = "{$dateStamp}/{$region}/s3/aws4_request";
        $stringToSign = "AWS4-HMAC-SHA256\n{$amzDate}\n{$scope}\n" . hash('sha256', $canonicalReq);

        $kDate = hash_hmac('sha256', $dateStamp, 'AWS4' . $secretKey, true);
        $kRegion = hash_hmac('sha256', $region, $kDate, true);
        $kService = hash_hmac('sha256', 's3', $kRegion, true);
        $kSigning = hash_hmac('sha256', 'aws4_request', $kService, true);
        $signature = hash_hmac('sha256', $stringToSign, $kSigning);

        $authHeader = "AWS4-HMAC-SHA256 Credential={$accessKey}/{$scope}, SignedHeaders={$signedHeaders}, Signature={$signature}";
        $headers = [
            "Authorization: {$authHeader}",
            "x-amz-date: {$amzDate}",
            "x-amz-content-sha256: {$payloadHash}",
        ];

        $ch = curl_init($url);
        $opts = [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 120,
        ];
        if ($method === 'HEAD') {
            $opts[CURLOPT_NOBODY] = true;
        }
        $fh = null;
        if ($uploadFile !== null && $method === 'PUT') {
            $fh = fopen($uploadFile, 'rb');
            $opts[CURLOPT_UPLOAD] = true;
            $opts[CURLOPT_INFILE] = $fh;
            $opts[CURLOPT_INFILESIZE] = (int) filesize($uploadFile);
        }
        curl_setopt_array($ch, $opts);
        $body = (string) curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        if ($fh) fclose($fh);

        if ($code === 0 && $err !== '') {
            throw new RuntimeException("S3 connection error: {$err}", 502);
        }
        return ['code' => $code, 'body' => $body];
    }
}
