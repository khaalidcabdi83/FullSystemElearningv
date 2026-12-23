<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Helpers\Request;
use App\Helpers\Response;
use App\Middleware\RateLimitMiddleware;
use App\Services\SetupService;

final class SetupController
{
    private SetupService $setup;

    public function __construct()
    {
        $this->setup = new SetupService();
    }

    public function status(Request $request): never
    {
        $data = $this->setup->getStatus();
        Response::success('Setup status retrieved.', $data);
    }

    public function createSuperAdmin(Request $request): never
    {
        RateLimitMiddleware::check($request, 'setup_super_admin', 10, 15);
        $admin = $this->setup->createInitialSuperAdmin($request->all(), $request->ip());
        Response::success('Initial Super Admin created successfully.', $admin, 201);
    }
}
