<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Helpers\Request;
use App\Helpers\Response;
use App\Services\CMSService;

final class BannerController
{
    private CMSService $cms;

    public function __construct()
    {
        $this->cms = new CMSService();
    }

    public function publicIndex(Request $request): never
    {
        Response::success('Banners retrieved.', ['banners' => $this->cms->listCollection('banners', true)]);
    }

    public function adminIndex(Request $request): never
    {
        Response::success('Banners retrieved.', ['banners' => $this->cms->listCollection('banners', false)]);
    }

    public function store(Request $request): never
    {
        $actor = $request->user();
        $item = $this->cms->createCollectionItem('banners', $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Banner created.', $item, 201);
    }

    public function update(Request $request): never
    {
        $actor = $request->user();
        $item = $this->cms->updateCollectionItem('banners', (int) $request->param('id'), $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Banner updated.', $item);
    }

    public function updateStatus(Request $request): never
    {
        $actor = $request->user();
        $item = $this->cms->updateCollectionItemStatus('banners', (int) $request->param('id'), $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Banner status updated.', $item);
    }

    public function destroy(Request $request): never
    {
        $actor = $request->user();
        $this->cms->deleteCollectionItem('banners', (int) $request->param('id'), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Banner deleted.');
    }
}
