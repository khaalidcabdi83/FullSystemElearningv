<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Helpers\Request;
use App\Helpers\Response;
use App\Middleware\RateLimitMiddleware;
use App\Services\ActivityLogService;
use App\Services\AuthService;
use App\Services\TokenService;

final class AuthController
{
    private AuthService $auth;

    public function __construct()
    {
        $this->auth = new AuthService();
    }

    public function register(Request $request): never
    {
        RateLimitMiddleware::check($request, 'student_register', 10, 15);
        $data = $this->auth->registerStudent($request->all(), $request->ip(), $request->userAgent());
        Response::success('Registration successful.', $data, 201);
    }

    public function login(Request $request): never
    {
        RateLimitMiddleware::check($request, 'student_login', 15, 15);
        $data = $this->auth->login($request->all(), 'student', $request->ip(), $request->userAgent());
        Response::success('Login successful.', $data);
    }

    public function adminLogin(Request $request): never
    {
        RateLimitMiddleware::check($request, 'admin_login', 12, 15);
        $data = $this->auth->login($request->all(), 'admin', $request->ip(), $request->userAgent());
        Response::success('Administrator login successful.', $data);
    }

    public function me(Request $request): never
    {
        $user = $this->auth->findPublicUserById((int) $request->userId());
        Response::success('Authenticated user fetched.', ['user' => $user]);
    }

    public function logout(Request $request): never
    {
        $token = $request->bearerToken();
        if ($token) {
            TokenService::revokeToken($token);
        }
        $user = $request->user();
        if ($user) {
            ActivityLogService::log(
                (int) $user['id'],
                (string) $user['role'],
                'LOGOUT',
                "{$user['full_name']} logged out.",
                'auth',
                $user['id'],
                'Completed',
                $request->ip()
            );
        }
        Response::success('Logged out successfully.');
    }

    public function refresh(Request $request): never
    {
        $user = $request->user();
        $oldToken = $request->bearerToken();
        if ($oldToken) {
            TokenService::revokeToken($oldToken);
        }
        $portal = in_array($user['role'] ?? '', ['admin', 'super_admin'], true) ? 'admin' : 'student';
        $newToken = TokenService::issue((int) $user['id'], $portal, $request->ip(), $request->userAgent());
        Response::success('Token refreshed.', ['token' => $newToken]);
    }

    public function changePassword(Request $request): never
    {
        $user = $request->user();
        $this->auth->changePassword((int) $user['id'], (string) $user['role'], $request->all(), $request->ip());
        Response::success('Password changed successfully. Please sign in again.');
    }

    public function forgotPassword(Request $request): never
    {
        RateLimitMiddleware::check($request, 'forgot_password', 8, 15);
        $res = $this->auth->forgotPassword((string) $request->input('email', ''), $request->ip());
        Response::success('If an account exists for that email, reset instructions have been processed.', $res);
    }

    public function resetPassword(Request $request): never
    {
        RateLimitMiddleware::check($request, 'reset_password', 10, 15);
        $this->auth->resetPassword($request->all(), $request->ip());
        Response::success('Password has been reset successfully.');
    }

    public function verifyEmail(Request $request): never
    {
        $this->auth->verifyEmail((string) $request->input('token', ''));
        Response::success('Email verified successfully.');
    }

    public function getTheme(Request $request): never
    {
        $theme = $this->auth->getUserThemePreference((int) $request->userId());
        Response::success('Theme preference retrieved.', ['theme_preference' => $theme, 'theme' => $theme]);
    }

    public function updateTheme(Request $request): never
    {
        $user = $request->user();
        $requested = (string) ($request->input('theme_preference') ?? $request->input('theme') ?? '');
        $saved = $this->auth->setUserThemePreference((int) $user['id'], (string) $user['role'], $requested, $request->ip());
        Response::success('Theme preference saved.', ['theme_preference' => $saved, 'theme' => $saved]);
    }

    public function getLanguage(Request $request): never
    {
        $lang = $this->auth->getUserLanguagePreference((int) $request->userId());
        Response::success('Language preference retrieved.', ['language_preference' => $lang, 'language' => $lang]);
    }

    public function updateLanguage(Request $request): never
    {
        $user = $request->user();
        $requested = (string) ($request->input('language_preference') ?? $request->input('language') ?? '');
        $saved = $this->auth->setUserLanguagePreference((int) $user['id'], (string) $user['role'], $requested, $request->ip());
        Response::success('Language preference saved.', ['language_preference' => $saved, 'language' => $saved]);
    }
}
