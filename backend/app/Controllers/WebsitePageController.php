<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\FileUpload;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Services\CMSService;

final class WebsitePageController
{
    private CMSService $cms;

    public function __construct()
    {
        $this->cms = new CMSService();
    }

    public function bootstrap(Request $request): never
    {
        Response::success('Site CMS bootstrap loaded.', $this->cms->getBootstrap());
    }

    public function publicPage(Request $request): never
    {
        $pageKey = (string) $request->param('pageKey');
        Response::success('Page content loaded.', $this->cms->getPublicPage($pageKey));
    }

    public function publicNavigation(Request $request): never
    {
        Response::success('Navigation retrieved.', $this->cms->listCollection('navigation', true));
    }

    public function publicFooter(Request $request): never
    {
        Response::success('Footer retrieved.', $this->cms->getPublicPage('footer'));
    }

    public function publicHeroes(Request $request): never
    {
        Response::success('Hero sections retrieved.', ['heroes' => $this->cms->listCollection('heroes', true)]);
    }

    public function publicTestimonials(Request $request): never
    {
        Response::success('Testimonials retrieved.', ['testimonials' => $this->cms->listCollection('testimonials', true)]);
    }

    public function publicStatistics(Request $request): never
    {
        $pdo = Database::connection();
        $students = (int) $pdo->query("SELECT COUNT(*) FROM users u INNER JOIN roles r ON r.id = u.role_id WHERE r.slug = 'student' AND u.deleted_at IS NULL")->fetchColumn();
        $courses = (int) $pdo->query("SELECT COUNT(*) FROM courses WHERE status = 'Published' AND deleted_at IS NULL")->fetchColumn();
        $instructors = (int) $pdo->query("SELECT COUNT(*) FROM instructors WHERE status = 'Active'")->fetchColumn();
        $certs = (int) $pdo->query("SELECT COUNT(*) FROM certificates WHERE status = 'Active'")->fetchColumn();
        $stats = [
            ['label' => 'Registered Students', 'value' => $students],
            ['label' => 'Published Courses', 'value' => $courses],
            ['label' => 'Expert Instructors', 'value' => $instructors],
            ['label' => 'Certificates Issued', 'value' => $certs],
        ];
        Response::success('Statistics retrieved.', ['statistics' => $stats]);
    }

    public function publicWhyChooseUs(Request $request): never
    {
        Response::success('Why choose us retrieved.', ['items' => []]);
    }

    public function publicSeo(Request $request): never
    {
        $pageKey = (string) $request->param('pageKey');
        $page = $this->cms->getPublicPage($pageKey);
        Response::success('SEO metadata retrieved.', [
            'seo_title' => $page['seo_title'] ?? 'AQOONLEARN',
            'seo_description' => $page['seo_description'] ?? '',
        ]);
    }

    public function adminGetPage(Request $request): never
    {
        Response::success('Admin page loaded.', $this->cms->getAdminPage((string) $request->param('pageKey')));
    }

    public function adminSavePage(Request $request): never
    {
        $actor = $request->user();
        $saved = $this->cms->saveAdminPage(
            (string) $request->param('pageKey'),
            $request->all(),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip()
        );
        Response::success('Page saved.', $saved);
    }

    public function adminUpdatePageStatus(Request $request): never
    {
        $actor = $request->user();
        $pageKey = (string) $request->param('pageKey');
        $current = $this->cms->getAdminPage($pageKey);
        $current['status'] = (string) $request->input('status', 'Published');
        $current['is_active'] = $current['status'] === 'Published';
        $saved = $this->cms->saveAdminPage($pageKey, $current, (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Page status updated.', $saved);
    }

    public function adminPageRevisions(Request $request): never
    {
        $revs = $this->cms->getPageRevisions((string) $request->param('pageKey'));
        Response::success('Page revisions retrieved.', ['revisions' => $revs]);
    }

    public function adminRestoreRevision(Request $request): never
    {
        $actor = $request->user();
        $restored = $this->cms->restorePageRevision(
            (string) $request->param('pageKey'),
            (int) $request->param('revId'),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip()
        );
        Response::success('Page revision restored.', $restored);
    }

    public function adminCollectionIndex(Request $request): never
    {
        $resource = (string) $request->param('resource');
        Response::success('Collection loaded.', ['items' => $this->cms->listCollection($resource, false)]);
    }

    public function adminCollectionStore(Request $request): never
    {
        $actor = $request->user();
        $item = $this->cms->createCollectionItem(
            (string) $request->param('resource'),
            $request->all(),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip()
        );
        Response::success('Item created.', $item, 201);
    }

    public function adminCollectionUpdate(Request $request): never
    {
        $actor = $request->user();
        $item = $this->cms->updateCollectionItem(
            (string) $request->param('resource'),
            (int) $request->param('id'),
            $request->all(),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip()
        );
        Response::success('Item updated.', $item);
    }

    public function adminCollectionStatus(Request $request): never
    {
        $actor = $request->user();
        $item = $this->cms->updateCollectionItemStatus(
            (string) $request->param('resource'),
            (int) $request->param('id'),
            $request->all(),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip()
        );
        Response::success('Item status updated.', $item);
    }

    public function adminCollectionDestroy(Request $request): never
    {
        $actor = $request->user();
        $this->cms->deleteCollectionItem(
            (string) $request->param('resource'),
            (int) $request->param('id'),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip()
        );
        Response::success('Item deleted.');
    }

    public function uploadMedia(Request $request): never
    {
        $file = $_FILES['file'] ?? $_FILES['image'] ?? [];
        $rel = FileUpload::storeImage($file, 'cms');
        $url = '/uploads/' . $rel;
        Response::success('Media uploaded.', ['url' => $url, 'path' => $url]);
    }
}
