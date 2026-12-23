<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Helpers\Request;
use App\Helpers\Response;
use App\Services\CMSService;

final class FAQController
{
    private CMSService $cms;

    public function __construct()
    {
        $this->cms = new CMSService();
    }

    public function publicIndex(Request $request): never
    {
        Response::success('FAQs retrieved.', ['faqs' => $this->cms->listCollection('faqs', true)]);
    }

    public function adminIndex(Request $request): never
    {
        Response::success('FAQs retrieved.', ['faqs' => $this->cms->listCollection('faqs', false)]);
    }

    public function store(Request $request): never
    {
        $actor = $request->user();
        $item = $this->cms->createCollectionItem('faqs', $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('FAQ created.', $item, 201);
    }

    public function update(Request $request): never
    {
        $actor = $request->user();
        $item = $this->cms->updateCollectionItem('faqs', (int) $request->param('id'), $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('FAQ updated.', $item);
    }

    public function updateStatus(Request $request): never
    {
        $actor = $request->user();
        $item = $this->cms->updateCollectionItemStatus('faqs', (int) $request->param('id'), $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('FAQ status updated.', $item);
    }

    public function destroy(Request $request): never
    {
        $actor = $request->user();
        $this->cms->deleteCollectionItem('faqs', (int) $request->param('id'), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('FAQ deleted.');
    }
}
