<?php

declare(strict_types=1);

namespace App\Services;

use App\Config\Database;
use App\Helpers\Security;
use RuntimeException;

/**
 * Manages all CMS modules using the normalized Master Prompt 3 tables:
 * website_pages, page_revisions, hero_sections, banners, testimonials,
 * faqs, navigation_menus, website_settings, and website_images.
 */
final class CMSService
{
    public function getBootstrap(): array
    {
        $footer = $this->getPublicPage('footer');
        $home = $this->getPublicPage('home');
        $nav = $this->listCollection('navigation', true);
        $banners = $this->listCollection('banners', true);

        return [
            'site' => [
                'name' => 'AQOONLEARN',
                'tagline' => $home['hero_badge'] ?? 'Enterprise LMS',
                'contact_email' => $footer['contact_email'] ?? 'support@aqoonlearn.edu',
                'contact_phone' => $footer['contact_phone'] ?? '+252 61 000 0000',
                'address' => $footer['address'] ?? '',
            ],
            'navigation' => $nav,
            'footer' => $footer,
            'banners' => $banners,
            'seo' => [
                'seo_title' => $home['seo_title'] ?? 'AQOONLEARN',
                'seo_description' => $home['seo_description'] ?? '',
            ],
        ];
    }

    public function getPublicPage(string $pageKey): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            "SELECT * FROM website_pages WHERE page_slug = :slug AND status = 'Published' LIMIT 1"
        );
        $stmt->execute([':slug' => $pageKey]);
        $row = $stmt->fetch();
        if (!$row) {
            return [];
        }
        $content = json_decode((string) $row['page_content'], true) ?: [];
        return array_merge($content, [
            'page_key' => $row['page_slug'],
            'title' => $content['title'] ?? $row['page_title'],
            'seo_title' => $row['meta_title'],
            'seo_description' => $row['meta_description'],
            'status' => $row['status'],
            'is_active' => $row['status'] === 'Published',
            'updated_at' => $row['updated_at'],
        ]);
    }

    public function getAdminPage(string $pageKey): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare('SELECT * FROM website_pages WHERE page_slug = :slug LIMIT 1');
        $stmt->execute([':slug' => $pageKey]);
        $row = $stmt->fetch();
        if (!$row) {
            return [
                'page_key' => $pageKey,
                'title' => ucfirst($pageKey),
                'status' => 'Draft',
                'is_active' => false,
            ];
        }
        $content = json_decode((string) $row['page_content'], true) ?: [];
        return array_merge($content, [
            'id' => $row['id'],
            'page_key' => $row['page_slug'],
            'title' => $content['title'] ?? $row['page_title'],
            'seo_title' => $row['meta_title'],
            'seo_description' => $row['meta_description'],
            'status' => $row['status'],
            'is_active' => $row['status'] === 'Published',
            'updated_at' => $row['updated_at'],
        ]);
    }

    public function saveAdminPage(string $pageKey, array $input, int $adminId, string $adminRole, string $ip): array
    {
        $pdo = Database::connection();

        $existingStmt = $pdo->prepare('SELECT * FROM website_pages WHERE page_slug = :slug LIMIT 1');
        $existingStmt->execute([':slug' => $pageKey]);
        $existing = $existingStmt->fetch();

        if ($existing) {
            $pdo->prepare(
                'INSERT INTO page_revisions (page_id, content_snapshot, changed_by, change_description) VALUES (:pid, :snap, :cb, :desc)'
            )->execute([
                ':pid' => $existing['id'],
                ':snap' => $existing['page_content'],
                ':cb' => $adminId,
                ':desc' => 'Updated page content via CMS editor',
            ]);
        }

        $status = $this->resolveStatus($input);
        $title = Security::cleanString($input['title'] ?? $input['heading'] ?? ucfirst($pageKey));
        $metaTitle = Security::cleanString($input['seo_title'] ?? $input['meta_title'] ?? '');
        $metaDesc = Security::cleanString($input['seo_description'] ?? $input['meta_description'] ?? '');

        $contentData = $input;
        unset(
            $contentData['id'],
            $contentData['page_key'],
            $contentData['status'],
            $contentData['is_active'],
            $contentData['seo_title'],
            $contentData['seo_description'],
            $contentData['meta_title'],
            $contentData['meta_description'],
            $contentData['updated_at']
        );

        $json = json_encode($contentData, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        $pdo->prepare(
            "INSERT INTO website_pages (page_title, page_slug, page_content, meta_title, meta_description, status, created_by, updated_by, published_at)
             VALUES (:pt, :ps, :pc, :mt, :md, :st, :cb, :ub, IF(:st2 = 'Published', NOW(), NULL))
             ON DUPLICATE KEY UPDATE
               page_title = VALUES(page_title), page_content = VALUES(page_content),
               meta_title = VALUES(meta_title), meta_description = VALUES(meta_description),
               status = VALUES(status), updated_by = VALUES(updated_by),
               published_at = IF(VALUES(status) = 'Published', COALESCE(published_at, NOW()), published_at)"
        )->execute([
            ':pt' => $title,
            ':ps' => $pageKey,
            ':pc' => $json,
            ':mt' => $metaTitle ?: null,
            ':md' => $metaDesc ?: null,
            ':st' => $status,
            ':cb' => $adminId,
            ':ub' => $adminId,
            ':st2' => $status,
        ]);

        ActivityLogService::log($adminId, $adminRole, 'CMS_PAGE_UPDATED', "Updated CMS page '{$pageKey}' ({$status}).", 'website_page', $pageKey, 'Completed', $ip);
        return $this->getAdminPage($pageKey);
    }

    public function getPageRevisions(string $pageKey): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT r.id, r.change_description, r.created_at, u.full_name AS editor_name
             FROM page_revisions r
             INNER JOIN website_pages p ON p.id = r.page_id
             LEFT JOIN users u ON u.id = r.changed_by
             WHERE p.page_slug = :slug
             ORDER BY r.id DESC LIMIT 25'
        );
        $stmt->execute([':slug' => $pageKey]);
        return $stmt->fetchAll();
    }

    public function restorePageRevision(string $pageKey, int $revId, int $adminId, string $adminRole, string $ip): array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT r.* FROM page_revisions r
             INNER JOIN website_pages p ON p.id = r.page_id
             WHERE r.id = :id AND p.page_slug = :slug LIMIT 1'
        );
        $stmt->execute([':id' => $revId, ':slug' => $pageKey]);
        $rev = $stmt->fetch();
        if (!$rev) {
            throw new RuntimeException('Revision not found.', 404);
        }

        $pdo->prepare('UPDATE website_pages SET page_content = :pc, updated_by = :ub WHERE id = :pid')
            ->execute([':pc' => $rev['content_snapshot'], ':ub' => $adminId, ':pid' => $rev['page_id']]);

        ActivityLogService::log($adminId, $adminRole, 'CMS_PAGE_RESTORED', "Restored CMS page '{$pageKey}' to revision #{$revId}.", 'website_page', $pageKey, 'Completed', $ip);
        return $this->getAdminPage($pageKey);
    }

    // Collection dispatchers mapped to dedicated normalized CMS tables
    public function listCollection(string $resource, bool $publicOnly = false): array
    {
        $pdo = Database::connection();
        $where = $publicOnly ? "WHERE status = 'Published'" : '';

        return match ($resource) {
            'heroes' => array_map(fn ($r) => [
                'id' => (int) $r['id'],
                'heading' => $r['title'],
                'title' => $r['title'],
                'badge' => $r['subtitle'],
                'subtitle' => $r['subtitle'],
                'description' => $r['description'],
                'image_url' => $r['image'],
                'primary_cta_label' => $r['button_text'],
                'primary_cta_url' => $r['button_link'],
                'sort_order' => (int) $r['sort_order'],
                'status' => $r['status'],
                'is_active' => $r['status'] === 'Published',
            ], $pdo->query("SELECT * FROM hero_sections {$where} ORDER BY sort_order ASC, id DESC")->fetchAll()),

            'banners' => array_map(fn ($r) => [
                'id' => (int) $r['id'],
                'badge' => 'Notice',
                'title' => $r['title'],
                'text' => $r['description'] ?: $r['title'],
                'description' => $r['description'],
                'image_url' => $r['image'],
                'link_url' => $r['target_url'],
                'start_date' => $r['start_date'],
                'end_date' => $r['end_date'],
                'status' => $r['status'],
                'is_active' => $r['status'] === 'Published',
            ], $pdo->query("SELECT * FROM banners {$where} ORDER BY id DESC")->fetchAll()),

            'testimonials' => array_map(fn ($r) => [
                'id' => (int) $r['id'],
                'student_name' => $r['student_name'],
                'student_image' => $r['student_image'],
                'program' => $r['course_name'],
                'course_name' => $r['course_name'],
                'quote' => $r['testimonial'],
                'testimonial' => $r['testimonial'],
                'rating' => (int) $r['rating'],
                'status' => $r['status'],
                'is_active' => $r['status'] === 'Published',
            ], $pdo->query("SELECT * FROM testimonials {$where} ORDER BY id DESC")->fetchAll()),

            'faqs' => array_map(fn ($r) => [
                'id' => (int) $r['id'],
                'question' => $r['question'],
                'answer' => $r['answer'],
                'category' => $r['category'],
                'sort_order' => (int) $r['sort_order'],
                'status' => $r['status'],
                'is_active' => $r['status'] === 'Published',
            ], $pdo->query("SELECT * FROM faqs {$where} ORDER BY sort_order ASC, id DESC")->fetchAll()),

            'navigation' => array_map(fn ($r) => [
                'id' => (int) $r['id'],
                'menu_name' => $r['menu_name'],
                'label' => $r['label'],
                'url' => $r['url'],
                'parent_id' => $r['parent_id'],
                'sort_order' => (int) $r['sort_order'],
                'status' => $r['status'],
                'is_active' => $r['status'] === 'Published',
            ], $pdo->query("SELECT * FROM navigation_menus {$where} ORDER BY sort_order ASC, id ASC")->fetchAll()),

            'images' => array_map(fn ($r) => [
                'id' => (int) $r['id'],
                'title' => $r['title'],
                'section' => $r['section'],
                'image_url' => $r['image_url'],
                'alt_text' => $r['alt_text'],
                'status' => $r['status'],
                'is_active' => $r['status'] === 'Published',
            ], $pdo->query("SELECT * FROM website_images {$where} ORDER BY id DESC")->fetchAll()),

            'seo' => array_map(fn ($r) => [
                'id' => (int) $r['id'],
                'page_key' => $r['page_slug'],
                'seo_title' => $r['meta_title'],
                'seo_description' => $r['meta_description'],
                'status' => $r['status'],
                'is_active' => $r['status'] === 'Published',
            ], $pdo->query("SELECT * FROM website_pages {$where} ORDER BY id ASC")->fetchAll()),

            default => [],
        };
    }

    public function createCollectionItem(string $resource, array $input, int $adminId, string $adminRole, string $ip): array
    {
        $pdo = Database::connection();
        $status = $this->resolveStatus($input);

        switch ($resource) {
            case 'heroes':
                $pdo->prepare(
                    'INSERT INTO hero_sections (title, subtitle, description, image, button_text, button_link, status, sort_order)
                     VALUES (:t, :sub, :d, :img, :bt, :bl, :st, :so)'
                )->execute([
                    ':t' => Security::cleanString((string) ($input['heading'] ?? $input['title'] ?? '')),
                    ':sub' => Security::cleanString((string) ($input['badge'] ?? $input['subtitle'] ?? '')),
                    ':d' => Security::cleanString((string) ($input['description'] ?? '')),
                    ':img' => Security::cleanString((string) ($input['image_url'] ?? $input['image'] ?? '')) ?: null,
                    ':bt' => Security::cleanString((string) ($input['primary_cta_label'] ?? $input['button_text'] ?? '')),
                    ':bl' => Security::cleanString((string) ($input['primary_cta_url'] ?? $input['button_link'] ?? '')),
                    ':st' => $status,
                    ':so' => (int) ($input['sort_order'] ?? 1),
                ]);
                break;

            case 'banners':
                $pdo->prepare(
                    'INSERT INTO banners (title, description, image, target_url, status, start_date, end_date)
                     VALUES (:t, :d, :img, :url, :st, :sd, :ed)'
                )->execute([
                    ':t' => Security::cleanString((string) ($input['title'] ?? '')),
                    ':d' => Security::cleanString((string) ($input['description'] ?? $input['text'] ?? '')),
                    ':img' => Security::cleanString((string) ($input['image_url'] ?? $input['image'] ?? '')) ?: null,
                    ':url' => Security::cleanString((string) ($input['link_url'] ?? $input['target_url'] ?? '')) ?: null,
                    ':st' => $status,
                    ':sd' => !empty($input['start_date']) ? $input['start_date'] : null,
                    ':ed' => !empty($input['end_date']) ? $input['end_date'] : null,
                ]);
                break;

            case 'testimonials':
                $pdo->prepare(
                    'INSERT INTO testimonials (student_name, student_image, course_name, testimonial, rating, status)
                     VALUES (:sn, :si, :cn, :tm, :rt, :st)'
                )->execute([
                    ':sn' => Security::cleanString((string) ($input['student_name'] ?? '')),
                    ':si' => Security::cleanString((string) ($input['student_image'] ?? '')) ?: null,
                    ':cn' => Security::cleanString((string) ($input['program'] ?? $input['course_name'] ?? '')),
                    ':tm' => Security::cleanString((string) ($input['quote'] ?? $input['testimonial'] ?? '')),
                    ':rt' => min(5, max(1, (int) ($input['rating'] ?? 5))),
                    ':st' => $status,
                ]);
                break;

            case 'faqs':
                $pdo->prepare(
                    'INSERT INTO faqs (question, answer, category, status, sort_order)
                     VALUES (:q, :a, :c, :st, :so)'
                )->execute([
                    ':q' => Security::cleanString((string) ($input['question'] ?? '')),
                    ':a' => Security::cleanString((string) ($input['answer'] ?? '')),
                    ':c' => Security::cleanString((string) ($input['category'] ?? 'General')),
                    ':st' => $status,
                    ':so' => (int) ($input['sort_order'] ?? 1),
                ]);
                break;

            case 'navigation':
                $pdo->prepare(
                    'INSERT INTO navigation_menus (menu_name, label, url, sort_order, status)
                     VALUES (:mn, :lbl, :url, :so, :st)'
                )->execute([
                    ':mn' => Security::cleanString((string) ($input['menu_name'] ?? 'header')),
                    ':lbl' => Security::cleanString((string) ($input['label'] ?? '')),
                    ':url' => Security::cleanString((string) ($input['url'] ?? '/')),
                    ':so' => (int) ($input['sort_order'] ?? 1),
                    ':st' => $status,
                ]);
                break;

            case 'images':
                $pdo->prepare(
                    'INSERT INTO website_images (title, section, image_url, alt_text, status)
                     VALUES (:t, :sec, :url, :alt, :st)'
                )->execute([
                    ':t' => Security::cleanString((string) ($input['title'] ?? '')),
                    ':sec' => Security::cleanString((string) ($input['section'] ?? 'general')),
                    ':url' => Security::cleanString((string) ($input['image_url'] ?? '')),
                    ':alt' => Security::cleanString((string) ($input['alt_text'] ?? '')),
                    ':st' => $status,
                ]);
                break;

            case 'seo':
                $slug = Security::slugify((string) ($input['page_key'] ?? 'home'));
                return $this->saveAdminPage($slug, [
                    'title' => ucfirst($slug),
                    'seo_title' => $input['seo_title'] ?? '',
                    'seo_description' => $input['seo_description'] ?? '',
                    'status' => $status,
                ], $adminId, $adminRole, $ip);

            default:
                throw new RuntimeException("Unsupported CMS resource: {$resource}", 422);
        }

        $id = (int) $pdo->lastInsertId();
        ActivityLogService::log($adminId, $adminRole, 'CMS_ITEM_CREATED', "Created {$resource} item #{$id}.", 'cms_' . $resource, $id, 'Completed', $ip);
        return ['id' => $id, 'status' => $status];
    }

    public function updateCollectionItem(string $resource, int $id, array $input, int $adminId, string $adminRole, string $ip): array
    {
        $pdo = Database::connection();
        $status = $this->resolveStatus($input);

        switch ($resource) {
            case 'heroes':
                $pdo->prepare(
                    'UPDATE hero_sections SET title = :t, subtitle = :sub, description = :d, image = :img, button_text = :bt, button_link = :bl, status = :st, sort_order = :so WHERE id = :id'
                )->execute([
                    ':t' => Security::cleanString((string) ($input['heading'] ?? $input['title'] ?? '')),
                    ':sub' => Security::cleanString((string) ($input['badge'] ?? $input['subtitle'] ?? '')),
                    ':d' => Security::cleanString((string) ($input['description'] ?? '')),
                    ':img' => Security::cleanString((string) ($input['image_url'] ?? $input['image'] ?? '')) ?: null,
                    ':bt' => Security::cleanString((string) ($input['primary_cta_label'] ?? $input['button_text'] ?? '')),
                    ':bl' => Security::cleanString((string) ($input['primary_cta_url'] ?? $input['button_link'] ?? '')),
                    ':st' => $status,
                    ':so' => (int) ($input['sort_order'] ?? 1),
                    ':id' => $id,
                ]);
                break;

            case 'banners':
                $pdo->prepare(
                    'UPDATE banners SET title = :t, description = :d, image = :img, target_url = :url, status = :st WHERE id = :id'
                )->execute([
                    ':t' => Security::cleanString((string) ($input['title'] ?? '')),
                    ':d' => Security::cleanString((string) ($input['description'] ?? $input['text'] ?? '')),
                    ':img' => Security::cleanString((string) ($input['image_url'] ?? $input['image'] ?? '')) ?: null,
                    ':url' => Security::cleanString((string) ($input['link_url'] ?? $input['target_url'] ?? '')) ?: null,
                    ':st' => $status,
                    ':id' => $id,
                ]);
                break;

            case 'testimonials':
                $pdo->prepare(
                    'UPDATE testimonials SET student_name = :sn, course_name = :cn, testimonial = :tm, rating = :rt, status = :st WHERE id = :id'
                )->execute([
                    ':sn' => Security::cleanString((string) ($input['student_name'] ?? '')),
                    ':cn' => Security::cleanString((string) ($input['program'] ?? $input['course_name'] ?? '')),
                    ':tm' => Security::cleanString((string) ($input['quote'] ?? $input['testimonial'] ?? '')),
                    ':rt' => min(5, max(1, (int) ($input['rating'] ?? 5))),
                    ':st' => $status,
                    ':id' => $id,
                ]);
                break;

            case 'faqs':
                $pdo->prepare(
                    'UPDATE faqs SET question = :q, answer = :a, category = :c, status = :st, sort_order = :so WHERE id = :id'
                )->execute([
                    ':q' => Security::cleanString((string) ($input['question'] ?? '')),
                    ':a' => Security::cleanString((string) ($input['answer'] ?? '')),
                    ':c' => Security::cleanString((string) ($input['category'] ?? 'General')),
                    ':st' => $status,
                    ':so' => (int) ($input['sort_order'] ?? 1),
                    ':id' => $id,
                ]);
                break;

            case 'navigation':
                $pdo->prepare(
                    'UPDATE navigation_menus SET label = :lbl, url = :url, sort_order = :so, status = :st WHERE id = :id'
                )->execute([
                    ':lbl' => Security::cleanString((string) ($input['label'] ?? '')),
                    ':url' => Security::cleanString((string) ($input['url'] ?? '/')),
                    ':so' => (int) ($input['sort_order'] ?? 1),
                    ':st' => $status,
                    ':id' => $id,
                ]);
                break;

            case 'images':
                $pdo->prepare(
                    'UPDATE website_images SET title = :t, section = :sec, image_url = :url, alt_text = :alt, status = :st WHERE id = :id'
                )->execute([
                    ':t' => Security::cleanString((string) ($input['title'] ?? '')),
                    ':sec' => Security::cleanString((string) ($input['section'] ?? 'general')),
                    ':url' => Security::cleanString((string) ($input['image_url'] ?? '')),
                    ':alt' => Security::cleanString((string) ($input['alt_text'] ?? '')),
                    ':st' => $status,
                    ':id' => $id,
                ]);
                break;

            case 'seo':
                $pdo->prepare('UPDATE website_pages SET meta_title = :mt, meta_description = :md, status = :st, updated_by = :ub WHERE id = :id')
                    ->execute([
                        ':mt' => Security::cleanString((string) ($input['seo_title'] ?? '')),
                        ':md' => Security::cleanString((string) ($input['seo_description'] ?? '')),
                        ':st' => $status,
                        ':ub' => $adminId,
                        ':id' => $id,
                    ]);
                break;
        }

        ActivityLogService::log($adminId, $adminRole, 'CMS_ITEM_UPDATED', "Updated {$resource} item #{$id}.", 'cms_' . $resource, $id, 'Completed', $ip);
        return ['id' => $id, 'status' => $status];
    }

    public function updateCollectionItemStatus(string $resource, int $id, array $input, int $adminId, string $adminRole, string $ip): array
    {
        $table = $this->resolveTable($resource);
        $status = $this->resolveStatus($input);
        $pdo = Database::connection();
        $pdo->prepare("UPDATE {$table} SET status = :st WHERE id = :id")->execute([':st' => $status, ':id' => $id]);
        ActivityLogService::log($adminId, $adminRole, 'CMS_ITEM_STATUS', "Changed {$resource} #{$id} status to {$status}.", 'cms_' . $resource, $id, 'Completed', $ip);
        return ['id' => $id, 'status' => $status];
    }

    public function deleteCollectionItem(string $resource, int $id, int $adminId, string $adminRole, string $ip): void
    {
        $table = $this->resolveTable($resource);
        $pdo = Database::connection();
        $pdo->prepare("DELETE FROM {$table} WHERE id = :id")->execute([':id' => $id]);
        ActivityLogService::log($adminId, $adminRole, 'CMS_ITEM_DELETED', "Deleted {$resource} item #{$id}.", 'cms_' . $resource, $id, 'Completed', $ip);
    }

    private function resolveTable(string $resource): string
    {
        return match ($resource) {
            'heroes' => 'hero_sections',
            'banners' => 'banners',
            'testimonials' => 'testimonials',
            'faqs' => 'faqs',
            'navigation' => 'navigation_menus',
            'images' => 'website_images',
            'seo' => 'website_pages',
            default => throw new RuntimeException("Unsupported CMS resource: {$resource}", 422),
        };
    }

    private function resolveStatus(array $input, string $default = 'Published'): string
    {
        $raw = (string) ($input['status'] ?? $default);
        return in_array($raw, ['Draft', 'Published', 'Pending', 'Archived'], true) ? $raw : $default;
    }
}
