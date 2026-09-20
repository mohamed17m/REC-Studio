/**
 * بناء الإنتاج ونسخ dist إلى studio-backend/public
 * (يحافظ على index.php و .htaccess)
 */
import { execSync } from 'child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const frontendRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(frontendRoot, 'dist');
const publicDir = join(frontendRoot, '..', 'studio-backend', 'public');
const assetsDir = join(publicDir, 'assets');

if (!existsSync(distDir)) {
  console.error('مجلد dist غير موجود. شغّل vite build أولاً.');
  process.exit(1);
}

cpSync(join(distDir, 'index.html'), join(publicDir, 'index.html'));

if (!existsSync(assetsDir)) {
  mkdirSync(assetsDir, { recursive: true });
}

for (const name of readdirSync(assetsDir)) {
  if (/^index-[A-Za-z0-9_-]+\.(js|css)$/.test(name)) {
    rmSync(join(assetsDir, name), { force: true });
  }
}

cpSync(join(distDir, 'assets'), assetsDir, { recursive: true });

// مجلد public/api/index.php يكسر POST /api/login (Laravel يرى /login فقط)
const legacyApiDir = join(publicDir, 'api');
if (existsSync(join(legacyApiDir, 'index.php'))) {
  rmSync(legacyApiDir, { recursive: true, force: true });
  console.log('تم حذف public/api/ القديم (كان يسبب خطأ 405)');
}

try {
  execSync('php artisan route:clear', {
    cwd: join(publicDir, '..'),
    stdio: 'inherit',
  });
} catch {
  console.warn('تعذّر تشغيل route:clear — نفّذه يدوياً على السيرفر');
}

console.log('تم النسخ إلى studio-backend/public');
console.log('');
console.log('=== رفع Hostinger ===');
console.log('public_html/  ← محتويات studio-backend/public (index.html + assets + .htaccess)');
console.log('public_html/api/  ← مشروع Laravel كامل (app, vendor, routes, index.php, .htaccess من جذر studio-backend)');
console.log('');
console.log('.env داخل api/ يجب أن يحتوي:');
console.log('  APP_URL=https://recc-studio.com/api');
console.log('  APP_API_PREFIX=   (فارغ — مهم جداً)');
console.log('');
console.log('اختبر: https://recc-studio.com/api/ping');
console.log('لا تستخدم: php artisan db:show');
