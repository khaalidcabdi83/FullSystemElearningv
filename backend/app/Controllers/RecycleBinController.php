<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Helpers\Request;
use App\Helpers\Response;
use App\Services\RecycleBinService;

final class RecycleBinController
{
    private RecycleBinService $bin;

    public function __construct()
    {
        $this->bin = new RecycleBinService();
    }

    public function index(Request $request): never
    {
        $type = (string) $request->query('type', 'all');
        $items = $this->bin->listItems($type);
        Response::success('Recycle Bin items retrieved.', [
            'items' => $items,
            'retention_days' => RecycleBinService::RETENTION_DAYS,
        ]);
    }

    public function restore(Request $request): never
    {
        $this->bin->restoreItem(
            (string) $request->param('type'),
            (int) $request->param('id'),
            $request->user(),
            $request->ip()
        );
        Response::success('Item restored from Recycle Bin.');
    }

    public function destroy(Request $request): never
    {
        $this->bin->permanentlyDeleteItem(
            (string) $request->param('type'),
            (int) $request->param('id'),
            $request->user(),
            $request->ip()
        );
        Response::success('Item permanently deleted.');
    }

    public function purgeExpired(Request $request): never
    {
        $user = $request->user();
        $result = $this->bin->purgeExpired((int) $user['id'], (string) $user['role'], $request->ip());
        Response::success('Expired Recycle Bin cleanup completed.', $result);
    }
}
