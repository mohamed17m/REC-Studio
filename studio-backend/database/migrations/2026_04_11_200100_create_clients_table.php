<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clients', function (Blueprint $table) {
            $table->id();
            $table->text('name'); // encrypted
            $table->text('phone'); // encrypted
            $table->string('phone_hash', 64)->unique(); // SHA-256 for searching
            $table->text('notes')->nullable(); // encrypted
            $table->decimal('balance', 10, 2)->default(0);
            $table->decimal('total_spent', 10, 2)->default(0);
            $table->integer('total_points')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clients');
    }
};
