<?php

/**
 * قراءة APP_API_PREFIX قبل تحميل Laravel (.env لا يُقرأ بعد في bootstrap/app.php).
 */
if (! function_exists('studio_api_route_prefix')) {
    function studio_api_route_prefix(): string
    {
        static $prefix = null;

        if ($prefix !== null) {
            return $prefix;
        }

        $envFile = dirname(__DIR__).'/.env';

        if (! is_readable($envFile)) {
            return $prefix = 'api';
        }

        foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $line = trim($line);

            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }

            if (! str_starts_with($line, 'APP_API_PREFIX=')) {
                continue;
            }

            $value = trim(substr($line, strlen('APP_API_PREFIX=')));

            return $prefix = trim($value, "\"'");
        }

        return $prefix = 'api';
    }
}
