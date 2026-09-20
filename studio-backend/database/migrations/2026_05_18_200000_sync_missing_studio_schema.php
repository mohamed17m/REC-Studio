<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * مزامنة الجداول/الأعمدة المضافة في التطوير ولم تُنفَّذ على كل البيئات.
 * آمن للتشغيل أكثر من مرة (يتحقق قبل الإنشاء).
 */
return new class extends Migration
{
    public function up(): void
    {
        $this->syncNotesTables();
        $this->syncBookingsWorkflowColumns();
    }

    public function down(): void
    {
        if (Schema::hasTable('note_user')) {
            Schema::dropIfExists('note_user');
        }
        if (Schema::hasTable('notes')) {
            Schema::dropIfExists('notes');
        }

        if (Schema::hasTable('bookings')) {
            Schema::table('bookings', function (Blueprint $table) {
                $columns = ['shooting_description', 'actual_start_time', 'actual_end_time', 'confirmed_at', 'reels_count'];
                foreach ($columns as $col) {
                    if (Schema::hasColumn('bookings', $col)) {
                        $table->dropColumn($col);
                    }
                }
            });

            if ($this->bookingCategoryIdIsNullable()) {
                $this->dropBookingsCategoryForeignKey();
                Schema::table('bookings', function (Blueprint $table) {
                    $table->foreignId('category_id')->nullable(false)->change();
                    $table->foreign('category_id')->references('id')->on('categories');
                });
            }
        }
    }

    private function syncNotesTables(): void
    {
        if (!Schema::hasTable('notes')) {
            Schema::create('notes', function (Blueprint $table) {
                $table->id();
                $table->foreignId('created_by')->constrained('users')->cascadeOnDelete();
                $table->text('body');
                $table->string('color', 7)->default('#FEF3C7');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('note_user')) {
            Schema::create('note_user', function (Blueprint $table) {
                $table->id();
                $table->foreignId('note_id')->constrained('notes')->cascadeOnDelete();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->unique(['note_id', 'user_id']);
            });
        }
    }

    private function syncBookingsWorkflowColumns(): void
    {
        if (!Schema::hasTable('bookings')) {
            return;
        }

        if (!$this->bookingCategoryIdIsNullable()) {
            $this->dropBookingsCategoryForeignKey();
            Schema::table('bookings', function (Blueprint $table) {
                $table->foreignId('category_id')->nullable()->change();
            });
            Schema::table('bookings', function (Blueprint $table) {
                $table->foreign('category_id')->references('id')->on('categories')->nullOnDelete();
            });
        }

        Schema::table('bookings', function (Blueprint $table) {
            if (!Schema::hasColumn('bookings', 'shooting_description')) {
                $table->text('shooting_description')->nullable()->after('notes');
            }
            if (!Schema::hasColumn('bookings', 'actual_start_time')) {
                $table->dateTime('actual_start_time')->nullable()->after('end_time');
            }
            if (!Schema::hasColumn('bookings', 'actual_end_time')) {
                $table->dateTime('actual_end_time')->nullable()->after('actual_start_time');
            }
            if (!Schema::hasColumn('bookings', 'confirmed_at')) {
                $table->timestamp('confirmed_at')->nullable()->after('status');
            }
            if (!Schema::hasColumn('bookings', 'reels_count')) {
                $after = Schema::hasColumn('bookings', 'package_deducted_hours')
                    ? 'package_deducted_hours'
                    : 'client_package_id';
                $table->unsignedInteger('reels_count')->nullable()->after($after);
            }
        });
    }

    private function bookingCategoryIdIsNullable(): bool
    {
        if (!Schema::hasColumn('bookings', 'category_id')) {
            return true;
        }

        $db = Schema::getConnection()->getDatabaseName();
        $row = DB::selectOne(
            'SELECT IS_NULLABLE FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?',
            [$db, 'bookings', 'category_id']
        );

        return $row && strtoupper((string) $row->IS_NULLABLE) === 'YES';
    }

    private function dropBookingsCategoryForeignKey(): void
    {
        $db = Schema::getConnection()->getDatabaseName();
        $constraints = DB::select(
            'SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
             WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? AND REFERENCED_TABLE_NAME IS NOT NULL',
            [$db, 'bookings', 'category_id']
        );

        foreach ($constraints as $constraint) {
            $name = $constraint->CONSTRAINT_NAME;
            DB::statement("ALTER TABLE `bookings` DROP FOREIGN KEY `{$name}`");
        }
    }
};
