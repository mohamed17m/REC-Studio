<?php

namespace App\Console\Commands;

use App\Models\Client;
use Illuminate\Console\Command;

/**
 * إعادة حساب الإنفاق والمديونية من سجلات الباقات والجلسات والحجوزات (عند حدوث خلل بعد إصلاح الخصومات).
 *
 * تحذير: إن كان عندكم جلسة تكمّل حجزاً ويُحسب المبلغ مرتين في النظام، لا تستخدم --all دون مراجعة.
 */
class RecalculateClientFinancials extends Command
{
    protected $signature = 'clients:recalculate-financials
                            {client_id? : معرف عميل واحد (مُستحسن)}
                            {--all : جميع العملاء}
                            {--dry-run : عرض النتائج دون حفظ}';

    protected $description = 'إعادة حساب total_spent و balance من البيانات التفصيلية';

    public function handle(): int
    {
        $dry = $this->option('dry-run');

        $clientId = $this->argument('client_id');
        $all = $this->option('all');

        if (!$clientId && !$all) {
            $this->error('حدد معرف العميل (مثال: php artisan clients:recalculate-financials 21) أو أضف --all لجميع العملاء.');

            return self::FAILURE;
        }

        $query = Client::query();
        if ($clientId) {
            $query->where('id', $clientId);
        }

        foreach ($query->cursor() as $client) {
            $pkgSpent = (float) $client->clientPackages()->get()->sum(
                fn ($p) => max(0, (float) $p->total_price - (float) ($p->discount ?? 0))
            );
            $pkgDebt = (float) $client->clientPackages()->get()->sum(
                fn ($p) => max(
                    0,
                    max(0, (float) $p->total_price - (float) ($p->discount ?? 0)) - (float) $p->amount_paid
                )
            );

            $sessionSpent = (float) $client->sessions()->whereNull('client_package_id')->get()->sum(
                fn ($s) => max(0, (float) $s->total_price - (float) ($s->discount ?? 0))
            );
            $sessionDebt = (float) $client->sessions()->sum('remaining_amount');

            $bookingSpent = (float) $client->bookings()->get()->sum(
                fn ($b) => max(0, (float) $b->total_price - (float) ($b->discount ?? 0))
            );
            $bookingDebt = (float) $client->bookings()->sum('remaining_amount');

            $newSpent = round($pkgSpent + $sessionSpent + $bookingSpent, 2);
            $newBalance = round($pkgDebt + $sessionDebt + $bookingDebt, 2);

            $oldSpent = (float) $client->total_spent;
            $oldBalance = (float) $client->balance;

            if (abs($oldSpent - $newSpent) < 0.01 && abs($oldBalance - $newBalance) < 0.01) {
                continue;
            }

            $this->line(sprintf(
                'عميل #%d — إنفاق: %.2f ← %.2f | مديونية: %.2f ← %.2f%s',
                $client->id,
                $oldSpent,
                $newSpent,
                $oldBalance,
                $newBalance,
                $dry ? ' (معاينة)' : ''
            ));

            if (!$dry) {
                $client->total_spent = $newSpent;
                $client->balance = max(0, $newBalance);
                $client->save();
            }
        }

        $this->info($dry ? 'اكتملت المعاينة. أزل --dry-run للحفظ.' : 'تم حفظ الإجماليات المحدثة.');

        return self::SUCCESS;
    }
}
