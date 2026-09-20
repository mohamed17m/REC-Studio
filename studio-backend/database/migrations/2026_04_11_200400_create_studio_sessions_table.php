<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('studio_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->constrained()->cascadeOnDelete();
            $table->foreignId('category_id')->constrained();
            $table->foreignId('conducted_by')->constrained('users');
            $table->foreignId('booking_id')->nullable()->constrained()->nullOnDelete();
            $table->date('session_date');
            $table->datetime('start_time');
            $table->datetime('end_time');
            $table->decimal('duration_hours', 5, 2);
            $table->decimal('total_price', 10, 2);
            $table->integer('points_earned')->default(0);
            $table->enum('status', ['in_progress', 'completed', 'cancelled'])->default('in_progress');
            $table->text('notes')->nullable(); // encrypted
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('studio_sessions');
    }
};
