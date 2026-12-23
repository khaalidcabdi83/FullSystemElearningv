<?php

declare(strict_types=1);

namespace App\Helpers;

final class Validator
{
    public static function validate(array $data, array $rules): array
    {
        $errors = [];

        foreach ($rules as $field => $ruleString) {
            $ruleList = is_array($ruleString) ? $ruleString : explode('|', $ruleString);
            $value = $data[$field] ?? null;
            $isEmpty = $value === null || (is_string($value) && trim($value) === '');

            foreach ($ruleList as $rule) {
                $parts = explode(':', $rule, 2);
                $name = $parts[0];
                $arg = $parts[1] ?? null;

                if ($name === 'required' && $isEmpty) {
                    $errors[$field][] = "{$field} is required.";
                    break;
                }

                if ($isEmpty) {
                    continue;
                }

                if ($name === 'email' && !filter_var((string) $value, FILTER_VALIDATE_EMAIL)) {
                    $errors[$field][] = "{$field} must be a valid email address.";
                } elseif ($name === 'min' && strlen((string) $value) < (int) $arg) {
                    $errors[$field][] = "{$field} must be at least {$arg} characters.";
                } elseif ($name === 'max' && strlen((string) $value) > (int) $arg) {
                    $errors[$field][] = "{$field} must not exceed {$arg} characters.";
                } elseif ($name === 'numeric' && !is_numeric($value)) {
                    $errors[$field][] = "{$field} must be a valid number.";
                } elseif ($name === 'in') {
                    $allowed = explode(',', (string) $arg);
                    if (!in_array((string) $value, $allowed, true)) {
                        $errors[$field][] = "{$field} must be one of: " . implode(', ', $allowed) . '.';
                    }
                } elseif ($name === 'strong_password' && !Security::isStrongPassword((string) $value)) {
                    $errors[$field][] = "{$field} must be at least 8 characters and include uppercase, lowercase, and a number.";
                } elseif ($name === 'same') {
                    if ($value !== ($data[$arg] ?? null)) {
                        $errors[$field][] = "{$field} must match {$arg}.";
                    }
                } elseif ($name === 'username' && preg_match('/^[a-zA-Z0-9_.-]{3,32}$/', (string) $value) !== 1) {
                    $errors[$field][] = "{$field} must be 3-32 characters (letters, numbers, _, ., -).";
                }
            }
        }

        return $errors;
    }

    public static function validateOrFail(array $data, array $rules): void
    {
        $errors = self::validate($data, $rules);
        if (!empty($errors)) {
            $firstField = array_key_first($errors);
            $firstMessage = $errors[$firstField][0] ?? 'Validation failed.';
            Response::error($firstMessage, 422, $errors);
        }
    }
}
