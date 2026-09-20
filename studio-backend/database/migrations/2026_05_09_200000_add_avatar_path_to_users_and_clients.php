<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('avatar_path', 512)->nullable()->after('salary_due_day');
        });

        Schema::table('clients', function (Blueprint $table) {
            $table->string('avatar_path', 512)->nullable()->after('total_points');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('avatar_path');
        });

        Schema::table('clients', function (Blueprint $table) {
            $table->dropColumn('avatar_path');
        });
    }
};
