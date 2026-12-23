<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Helpers\Request;
use App\Helpers\Response;
use App\Helpers\Security;
use App\Services\ActivityLogService;
use App\Services\AdminService;

final class AdminController
{
    private AdminService $admins;

    public function __construct()
    {
        $this->admins = new AdminService();
    }

    public function dashboard(Request $request): never
    {
        $summary = $this->admins->getDashboardSummary();
        $analytics = $this->admins->getAnalytics();
        Response::success('Admin dashboard loaded.', array_merge($summary, $analytics));
    }

    public function summary(Request $request): never
    {
        Response::success('Summary metrics retrieved.', $this->admins->getDashboardSummary());
    }

    public function analytics(Request $request): never
    {
        $range = (string) $request->query('range', '12m');
        Response::success('Analytics retrieved.', $this->admins->getAnalytics($range));
    }

    public function search(Request $request): never
    {
        $results = $this->admins->globalSearch((string) $request->query('q', ''));
        Response::success('Search complete.', ['results' => $results]);
    }

    public function index(Request $request): never
    {
        Response::success('Administrators retrieved.', ['administrators' => $this->admins->listAdmins()]);
    }

    public function show(Request $request): never
    {
        Response::success('Administrator retrieved.', $this->admins->getAdminById((int) $request->param('id')));
    }

    public function store(Request $request): never
    {
        $actor = $request->user();
        $created = $this->admins->createAdmin($request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Administrator created.', $created, 201);
    }

    public function update(Request $request): never
    {
        $actor = $request->user();
        $updated = $this->admins->updateAdmin((int) $request->param('id'), $request->all(), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Administrator updated.', $updated);
    }

    public function updateStatus(Request $request): never
    {
        $actor = $request->user();
        $updated = $this->admins->updateAdminStatus(
            (int) $request->param('id'),
            (string) $request->input('status', ''),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip()
        );
        Response::success('Administrator status updated.', $updated);
    }

    public function resetPassword(Request $request): never
    {
        $actor = $request->user();
        $this->admins->resetAdminPassword(
            (int) $request->param('id'),
            (string) $request->input('password', ''),
            (int) $actor['id'],
            (string) $actor['role'],
            $request->ip()
        );
        Response::success('Administrator password reset successfully.');
    }

    public function destroy(Request $request): never
    {
        $actor = $request->user();
        $this->admins->deleteAdmin((int) $request->param('id'), (int) $actor['id'], (string) $actor['role'], $request->ip());
        Response::success('Administrator deleted.');
    }

    public function roles(Request $request): never
    {
        $pdo = Database::connection();
        $roles = $pdo->query('SELECT *, role_name AS name FROM roles ORDER BY id ASC')->fetchAll();
        $pStmt = $pdo->prepare('SELECT p.permission_name FROM role_permissions rp INNER JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = :rid');
        foreach ($roles as &$r) {
            $pStmt->execute([':rid' => $r['id']]);
            $r['permissions'] = array_column($pStmt->fetchAll(), 'permission_name');
        }
        Response::success('Roles retrieved.', ['roles' => $roles]);
    }

    public function createRole(Request $request): never
    {
        $pdo = Database::connection();
        $name = Security::cleanString((string) $request->input('name', $request->input('role_name', '')));
        $slug = Security::slugify((string) $request->input('slug', $name));
        if ($name === '' || $slug === '') {
            Response::error('Role name and slug are required.', 422);
        }
        $pdo->prepare('INSERT INTO roles (role_name, slug, description) VALUES (:n, :s, :d)')
            ->execute([':n' => $name, ':s' => $slug, ':d' => Security::cleanString((string) $request->input('description', ''))]);
        Response::success('Role created.', ['id' => (int) $pdo->lastInsertId(), 'name' => $name, 'slug' => $slug], 201);
    }

    public function updateRole(Request $request): never
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        $name = Security::cleanString((string) $request->input('name', $request->input('role_name', '')));
        $slug = Security::slugify((string) $request->input('slug', $name));
        $pdo->prepare('UPDATE roles SET role_name = :n, slug = :s, description = :d WHERE id = :id')
            ->execute([':n' => $name, ':s' => $slug, ':d' => Security::cleanString((string) $request->input('description', '')), ':id' => $id]);
        Response::success('Role updated.');
    }

    public function deleteRole(Request $request): never
    {
        $id = (int) $request->param('id');
        $pdo = Database::connection();
        $isSys = (int) $pdo->query("SELECT is_system FROM roles WHERE id = {$id}")->fetchColumn();
        if ($isSys === 1) {
            Response::error('Built-in system roles cannot be deleted.', 422);
        }
        $pdo->prepare('DELETE FROM roles WHERE id = :id')->execute([':id' => $id]);
        Response::success('Role deleted.');
    }

    public function permissions(Request $request): never
    {
        $pdo = Database::connection();
        $rows = $pdo->query('SELECT permission_name, description, module FROM permissions ORDER BY id ASC')->fetchAll();
        Response::success('Permissions retrieved.', ['permissions' => array_column($rows, 'permission_name'), 'details' => $rows]);
    }

    public function updateRolePermissions(Request $request): never
    {
        $roleId = (int) $request->param('id');
        $perms = $request->input('permissions', []);
        if (!is_array($perms)) {
            Response::error('Permissions array required.', 422);
        }
        $pdo = Database::connection();
        $pdo->prepare('DELETE FROM role_permissions WHERE role_id = :rid')->execute([':rid' => $roleId]);
        $findPerm = $pdo->prepare('SELECT id FROM permissions WHERE permission_name = :k LIMIT 1');
        $ins = $pdo->prepare('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (:rid, :pid)');
        foreach ($perms as $key) {
            $findPerm->execute([':k' => (string) $key]);
            $pid = $findPerm->fetchColumn();
            if ($pid) {
                $ins->execute([':rid' => $roleId, ':pid' => (int) $pid]);
            }
        }
        $actor = $request->user();
        ActivityLogService::log((int) $actor['id'], (string) $actor['role'], 'ROLE_PERMISSIONS_UPDATED', "Updated permissions for role #{$roleId}.", 'role', $roleId, 'Completed', $request->ip());
        Response::success('Role permissions updated.');
    }
}
