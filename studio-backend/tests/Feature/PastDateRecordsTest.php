<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Client;
use App\Models\Notification;
use App\Models\Session;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class PastDateRecordsTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Schema::dropIfExists('task_transfers');
        Schema::dropIfExists('task_user');
        Schema::dropIfExists('studio_notifications');
        Schema::dropIfExists('tasks');
        Schema::dropIfExists('studio_sessions');
        Schema::dropIfExists('bookings');
        Schema::dropIfExists('client_packages');
        Schema::dropIfExists('packages');
        Schema::dropIfExists('categories');
        Schema::dropIfExists('clients');
        Schema::dropIfExists('users');

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->text('name');
            $table->string('email')->unique();
            $table->text('phone')->nullable();
            $table->string('phone_hash')->nullable();
            $table->string('password');
            $table->string('role')->default('receptionist');
            $table->boolean('is_first_login')->default(false);
            $table->boolean('is_active')->default(true);
            $table->text('notes')->nullable();
            $table->decimal('base_salary', 10, 2)->default(0);
            $table->integer('salary_due_day')->default(1);
            $table->string('avatar_path')->nullable();
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('clients', function (Blueprint $table) {
            $table->id();
            $table->text('name');
            $table->text('phone');
            $table->string('phone_hash')->nullable();
            $table->text('notes')->nullable();
            $table->decimal('balance', 10, 2)->default(0);
            $table->decimal('total_spent', 10, 2)->default(0);
            $table->integer('total_points')->default(0);
            $table->string('avatar_path')->nullable();
            $table->timestamps();
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->decimal('price_per_hour', 10, 2)->default(0);
            $table->integer('points_per_session')->default(0);
            $table->integer('montir_points_per_hour')->default(0);
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('packages', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->decimal('total_hours', 8, 2);
            $table->decimal('price', 10, 2);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('client_packages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id');
            $table->foreignId('package_id');
            $table->decimal('total_hours', 8, 2);
            $table->decimal('used_hours', 8, 2)->default(0);
            $table->decimal('total_price', 10, 2);
            $table->decimal('discount', 10, 2)->default(0);
            $table->decimal('amount_paid', 10, 2)->default(0);
            $table->boolean('is_completed')->default(false);
            $table->timestamps();
        });

        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id');
            $table->foreignId('category_id')->nullable();
            $table->foreignId('booked_by');
            $table->date('booking_date');
            $table->dateTime('start_time');
            $table->dateTime('end_time');
            $table->dateTime('actual_start_time')->nullable();
            $table->dateTime('actual_end_time')->nullable();
            $table->decimal('duration_hours', 6, 2)->default(0);
            $table->decimal('total_price', 10, 2)->default(0);
            $table->decimal('discount', 10, 2)->default(0);
            $table->decimal('amount_paid', 10, 2)->default(0);
            $table->decimal('remaining_amount', 10, 2)->default(0);
            $table->integer('points_earned')->default(0);
            $table->string('status')->default('pending');
            $table->text('notes')->nullable();
            $table->text('shooting_description')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->foreignId('client_package_id')->nullable();
            $table->decimal('package_deducted_hours', 6, 2)->nullable();
            $table->integer('reels_count')->nullable();
            $table->text('task_assignments')->nullable();
            $table->timestamps();
        });

        Schema::create('studio_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id');
            $table->foreignId('category_id')->nullable();
            $table->foreignId('conducted_by');
            $table->foreignId('booking_id')->nullable();
            $table->date('session_date');
            $table->dateTime('start_time');
            $table->dateTime('end_time');
            $table->decimal('duration_hours', 6, 2)->default(0);
            $table->decimal('total_price', 10, 2)->default(0);
            $table->decimal('discount', 10, 2)->default(0);
            $table->decimal('amount_paid', 10, 2)->default(0);
            $table->decimal('remaining_amount', 10, 2)->default(0);
            $table->integer('points_earned')->default(0);
            $table->string('status')->default('completed');
            $table->text('notes')->nullable();
            $table->foreignId('client_package_id')->nullable();
            $table->decimal('package_deducted_hours', 6, 2)->default(0);
            $table->timestamps();
        });

        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('description')->nullable();
            $table->foreignId('assigned_to')->nullable();
            $table->string('taskable_type');
            $table->unsignedBigInteger('taskable_id');
            $table->string('status')->default('pending');
            $table->string('priority')->default('medium');
            $table->string('task_role', 32)->nullable();
            $table->dateTime('due_date')->nullable();
            $table->dateTime('started_at')->nullable();
            $table->dateTime('completed_at')->nullable();
            $table->decimal('duration_hours', 6, 2)->default(0);
            $table->string('project_link')->nullable();
            $table->boolean('is_approved')->default(false);
            $table->timestamps();
        });

        Schema::create('studio_notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id');
            $table->string('title');
            $table->text('message');
            $table->string('type')->default('info');
            $table->boolean('is_read')->default(false);
            $table->text('data')->nullable();
            $table->timestamps();
        });

        Schema::create('task_user', function (Blueprint $table) {
            $table->id();
            $table->foreignId('task_id');
            $table->foreignId('user_id');
            $table->string('status', 32)->default('pending');
            $table->dateTime('due_date')->nullable();
            $table->dateTime('started_at')->nullable();
            $table->dateTime('completed_at')->nullable();
            $table->integer('duration_minutes')->nullable();
            $table->string('project_link')->nullable();
            $table->timestamps();
            $table->unique(['task_id', 'user_id']);
        });

        Schema::create('task_transfers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('task_id');
            $table->foreignId('from_user_id');
            $table->foreignId('to_user_id');
            $table->text('reason')->nullable();
            $table->string('status', 32)->default('pending');
            $table->foreignId('reviewed_by')->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();
        });
    }

    private function seedActors(): array
    {
        $receptionist = User::create([
            'name' => 'Receptionist',
            'email' => 'rec@example.com',
            'phone' => '01000000001',
            'phone_hash' => hash('sha256', '01000000001'),
            'password' => 'secret123',
            'role' => 'receptionist',
            'is_active' => true,
        ]);

        $montir = User::create([
            'name' => 'Montir',
            'email' => 'montir@example.com',
            'phone' => '01000000002',
            'phone_hash' => hash('sha256', '01000000002'),
            'password' => 'secret123',
            'role' => 'montir',
            'is_active' => true,
        ]);

        $client = Client::create([
            'name' => 'Test Client',
            'phone' => '01000000003',
            'phone_hash' => hash('sha256', '01000000003'),
        ]);

        $category = Category::create([
            'name' => 'فوتو',
            'price_per_hour' => 500,
            'points_per_session' => 10,
            'montir_points_per_hour' => 5,
            'is_active' => true,
        ]);

        return compact('receptionist', 'montir', 'client', 'category');
    }

    public function test_receptionist_can_create_past_session_without_montir_task(): void
    {
        $actors = $this->seedActors();
        $pastDate = now()->subDays(10)->toDateString();

        $response = $this->actingAs($actors['receptionist'])->postJson('/api/sessions', [
            'client_id' => $actors['client']->id,
            'category_id' => $actors['category']->id,
            'session_date' => $pastDate,
            'start_time' => "{$pastDate} 10:00:00",
            'end_time' => "{$pastDate} 12:00:00",
            'amount_paid' => 1000,
            'create_montir_task' => false,
        ]);

        $response->assertStatus(201);
        $sessionId = $response->json('session.id');

        $this->assertDatabaseHas('studio_sessions', [
            'id' => $sessionId,
            'total_price' => 1000,
        ]);
        $this->assertSame($pastDate, Session::find($sessionId)->session_date->toDateString());
        $this->assertSame(0, Task::count());
        $this->assertSame(0, Notification::where('user_id', $actors['montir']->id)->count());
    }

    public function test_receptionist_can_create_past_session_with_montir_task(): void
    {
        $actors = $this->seedActors();
        $pastDate = now()->subDays(5)->toDateString();

        $response = $this->actingAs($actors['receptionist'])->postJson('/api/sessions', [
            'client_id' => $actors['client']->id,
            'category_id' => $actors['category']->id,
            'session_date' => $pastDate,
            'start_time' => "{$pastDate} 14:00:00",
            'end_time' => "{$pastDate} 16:00:00",
            'amount_paid' => 1000,
            'create_montir_task' => true,
            'task_assignments' => [
                'mode' => 'single',
                'single_user_ids' => [$actors['montir']->id],
            ],
        ]);

        $response->assertStatus(201);
        $sessionId = $response->json('session.id');

        $this->assertDatabaseHas('tasks', [
            'taskable_type' => Session::class,
            'taskable_id' => $sessionId,
            'status' => 'pending',
        ]);
        $this->assertSame(1, Notification::where('user_id', $actors['montir']->id)->count());
    }

    public function test_receptionist_can_create_and_complete_past_booking_with_task_choice(): void
    {
        $actors = $this->seedActors();
        $pastDate = now()->subDays(7)->toDateString();

        $createRes = $this->actingAs($actors['receptionist'])->postJson('/api/bookings', [
            'client_id' => $actors['client']->id,
            'booking_date' => $pastDate,
            'start_time' => "{$pastDate} 10:00:00",
            'end_time' => "{$pastDate} 12:00:00",
            'notes' => 'حجز قديم',
        ]);
        $createRes->assertStatus(201);
        $bookingId = $createRes->json('booking.id');

        $confirmRes = $this->actingAs($actors['receptionist'])->postJson("/api/bookings/{$bookingId}/confirm", [
            'category_id' => $actors['category']->id,
        ]);
        $confirmRes->assertStatus(200);

        $completeRes = $this->actingAs($actors['receptionist'])->postJson("/api/bookings/{$bookingId}/complete", [
            'duration_mode' => 'time_range',
            'actual_start_time' => "{$pastDate} 10:00:00",
            'actual_end_time' => "{$pastDate} 12:00:00",
            'amount_paid' => 1000,
            'create_montir_task' => false,
        ]);
        $completeRes->assertStatus(200);

        $sessionId = $completeRes->json('session.id');
        $this->assertSame($pastDate, Session::find($sessionId)->session_date->toDateString());
        $this->assertSame(0, Task::where('taskable_type', Session::class)->where('taskable_id', $sessionId)->count());
        $this->assertSame(0, Notification::where('user_id', $actors['montir']->id)->count());
    }

    public function test_completing_past_booking_with_create_montir_task_creates_task(): void
    {
        $actors = $this->seedActors();
        $pastDate = now()->subDays(3)->toDateString();

        $bookingId = $this->actingAs($actors['receptionist'])->postJson('/api/bookings', [
            'client_id' => $actors['client']->id,
            'booking_date' => $pastDate,
            'start_time' => "{$pastDate} 13:00:00",
            'end_time' => "{$pastDate} 14:00:00",
        ])->json('booking.id');

        $this->actingAs($actors['receptionist'])->postJson("/api/bookings/{$bookingId}/confirm", [
            'category_id' => $actors['category']->id,
        ])->assertStatus(200);

        $completeRes = $this->actingAs($actors['receptionist'])->postJson("/api/bookings/{$bookingId}/complete", [
            'duration_mode' => 'time_range',
            'actual_start_time' => "{$pastDate} 13:00:00",
            'actual_end_time' => "{$pastDate} 14:00:00",
            'amount_paid' => 500,
            'create_montir_task' => true,
            'task_assignments' => [
                'mode' => 'single',
                'single_user_ids' => [$actors['montir']->id],
            ],
        ]);
        $completeRes->assertStatus(200);

        $sessionId = $completeRes->json('session.id');
        $this->assertDatabaseHas('tasks', [
            'taskable_type' => Session::class,
            'taskable_id' => $sessionId,
            'status' => 'pending',
        ]);
        $this->assertSame(1, Notification::where('user_id', $actors['montir']->id)->count());
    }

    public function test_session_split_task_assignments_creates_tasks_for_any_staff(): void
    {
        $actors = $this->seedActors();
        $admin = User::create([
            'name' => 'Admin',
            'email' => 'admin@example.com',
            'phone' => '01000000009',
            'phone_hash' => hash('sha256', '01000000009'),
            'password' => 'secret123',
            'role' => 'super_admin',
            'is_active' => true,
        ]);

        $date = now()->toDateString();
        $res = $this->actingAs($actors['receptionist'])->postJson('/api/sessions', [
            'client_id' => $actors['client']->id,
            'category_id' => $actors['category']->id,
            'session_date' => $date,
            'start_time' => "{$date} 10:00:00",
            'end_time' => "{$date} 12:00:00",
            'amount_paid' => 1000,
            'create_montir_task' => true,
            'task_assignments' => [
                'mode' => 'split',
                'shooting_user_id' => $actors['receptionist']->id,
                'editing_user_id' => $actors['montir']->id,
                'uploading_user_id' => $admin->id,
            ],
        ]);
        $res->assertStatus(201);
        $sessionId = $res->json('session.id');

        $this->assertDatabaseHas('tasks', [
            'taskable_type' => Session::class,
            'taskable_id' => $sessionId,
            'task_role' => 'shooting',
            'assigned_to' => $actors['receptionist']->id,
        ]);
        $this->assertDatabaseHas('tasks', [
            'taskable_type' => Session::class,
            'taskable_id' => $sessionId,
            'task_role' => 'editing',
            'assigned_to' => $actors['montir']->id,
        ]);
        $this->assertDatabaseHas('tasks', [
            'taskable_type' => Session::class,
            'taskable_id' => $sessionId,
            'task_role' => 'uploading',
            'assigned_to' => $admin->id,
        ]);

        $shootingTask = Task::where('task_role', 'shooting')->first();
        $this->actingAs($actors['receptionist'])
            ->patchJson("/api/tasks/{$shootingTask->id}", ['status' => 'completed'])
            ->assertStatus(200);
    }

    public function test_booking_single_and_split_task_assignments_relink_on_complete(): void
    {
        $actors = $this->seedActors();
        $date = now()->addDays(2)->toDateString();

        $createRes = $this->actingAs($actors['receptionist'])->postJson('/api/bookings', [
            'client_id' => $actors['client']->id,
            'booking_date' => $date,
            'start_time' => "{$date} 11:00:00",
            'end_time' => "{$date} 13:00:00",
            'task_assignments' => [
                'mode' => 'single',
                'single_user_id' => $actors['receptionist']->id,
            ],
        ]);
        $createRes->assertStatus(201);
        $bookingId = $createRes->json('booking.id');

        $this->assertDatabaseHas('tasks', [
            'taskable_type' => \App\Models\Booking::class,
            'taskable_id' => $bookingId,
            'task_role' => 'all',
            'assigned_to' => $actors['receptionist']->id,
        ]);

        $this->actingAs($actors['receptionist'])->postJson("/api/bookings/{$bookingId}/confirm", [
            'category_id' => $actors['category']->id,
        ])->assertStatus(200);

        $completeRes = $this->actingAs($actors['receptionist'])->postJson("/api/bookings/{$bookingId}/complete", [
            'duration_mode' => 'time_range',
            'actual_start_time' => "{$date} 11:00:00",
            'actual_end_time' => "{$date} 13:00:00",
            'amount_paid' => 1000,
        ]);
        $completeRes->assertStatus(200);
        $sessionId = $completeRes->json('session.id');

        $this->assertDatabaseHas('tasks', [
            'taskable_type' => Session::class,
            'taskable_id' => $sessionId,
            'task_role' => 'all',
            'assigned_to' => $actors['receptionist']->id,
        ]);
        $this->assertSame(1, Task::where('taskable_type', Session::class)->where('taskable_id', $sessionId)->count());
    }

    public function test_session_update_respects_discount_for_remaining_amount(): void
    {
        $actors = $this->seedActors();
        $date = now()->toDateString();

        $res = $this->actingAs($actors['receptionist'])->postJson('/api/sessions', [
            'client_id' => $actors['client']->id,
            'category_id' => $actors['category']->id,
            'session_date' => $date,
            'start_time' => "{$date} 10:00:00",
            'end_time' => "{$date} 12:00:00",
            'discount' => 1000,
            'amount_paid' => 0,
            'create_montir_task' => false,
        ]);
        $res->assertStatus(201);
        $sessionId = $res->json('session.id');

        $this->assertSame('0.00', (string) Session::find($sessionId)->remaining_amount);

        // Update discount to 600 and amount_paid to 200 -> remaining should be 200 (1000 - 600 - 200)
        $upd = $this->actingAs($actors['receptionist'])->putJson("/api/sessions/{$sessionId}", [
            'total_price' => 1000,
            'discount' => 600,
            'amount_paid' => 200,
        ]);
        $upd->assertStatus(200);
        $this->assertSame('200.00', (string) Session::find($sessionId)->remaining_amount);
        $this->assertSame('200.00', (string) $actors['client']->fresh()->balance);
    }

    public function test_booking_store_supports_category_discount_and_amount_paid(): void
    {
        $actors = $this->seedActors();
        $date = now()->addDays(1)->toDateString();

        $res = $this->actingAs($actors['receptionist'])->postJson('/api/bookings', [
            'client_id' => $actors['client']->id,
            'booking_date' => $date,
            'start_time' => "{$date} 10:00:00",
            'end_time' => "{$date} 12:00:00",
            'category_id' => $actors['category']->id,
            'discount' => 200,
            'amount_paid' => 300,
        ]);
        $res->assertStatus(201);

        $booking = $res->json('booking');
        $this->assertSame('confirmed', $booking['status']);
        $this->assertEquals(1000.0, (float) $booking['total_price']);
        $this->assertEquals(200.0, (float) $booking['discount']);
        $this->assertEquals(300.0, (float) $booking['amount_paid']);
        $this->assertEquals(500.0, (float) $booking['remaining_amount']);
    }

    public function test_task_can_be_assigned_to_multiple_employees_and_returned_with_assignees(): void
    {
        $actors = $this->seedActors();
        $admin = User::create([
            'name' => 'Admin',
            'email' => 'admin2@example.com',
            'phone' => '01000000019',
            'phone_hash' => hash('sha256', '01000000019'),
            'password' => 'secret123',
            'role' => 'super_admin',
            'is_active' => true,
        ]);

        $date = now()->toDateString();
        $res = $this->actingAs($actors['receptionist'])->postJson('/api/sessions', [
            'client_id' => $actors['client']->id,
            'category_id' => $actors['category']->id,
            'session_date' => $date,
            'start_time' => "{$date} 10:00:00",
            'end_time' => "{$date} 12:00:00",
            'create_montir_task' => true,
            'task_assignments' => [
                'mode' => 'single',
                'single_user_ids' => [$actors['receptionist']->id, $actors['montir']->id],
            ],
        ]);
        $res->assertStatus(201);

        $listRes = $this->actingAs($admin)->getJson('/api/tasks');
        $listRes->assertStatus(200);
        $task = $listRes->json('data.0');
        $this->assertCount(2, $task['assignees']);

        // Reassign via PATCH /tasks/{id} to all 3 staff
        $patchRes = $this->actingAs($actors['receptionist'])->patchJson("/api/tasks/{$task['id']}", [
            'assigned_user_ids' => [$actors['receptionist']->id, $actors['montir']->id, $admin->id],
        ]);
        $patchRes->assertStatus(200);
        $this->assertCount(3, $patchRes->json('task.assignees'));
    }

    public function test_unassigned_session_task_is_rejected_when_create_task_enabled(): void
    {
        $actors = $this->seedActors();
        $date = now()->toDateString();

        $res = $this->actingAs($actors['receptionist'])->postJson('/api/sessions', [
            'client_id' => $actors['client']->id,
            'category_id' => $actors['category']->id,
            'session_date' => $date,
            'start_time' => "{$date} 10:00:00",
            'end_time' => "{$date} 12:00:00",
            'create_montir_task' => true,
        ]);

        $res->assertStatus(422);
    }

    public function test_per_employee_deadlines_tracking_and_approved_transfer_flow(): void
    {
        $actors = $this->seedActors();
        $montir2 = User::create([
            'name' => 'Montir Two',
            'email' => 'montir2@example.com',
            'phone' => '01000000088',
            'phone_hash' => hash('sha256', '01000000088'),
            'password' => 'secret123',
            'role' => 'montir',
            'is_active' => true,
        ]);

        $date = now()->toDateString();
        $deadline1 = now()->addDays(1)->format('Y-m-d H:i:s');
        $deadline2 = now()->addDays(2)->format('Y-m-d H:i:s');

        $res = $this->actingAs($actors['receptionist'])->postJson('/api/sessions', [
            'client_id' => $actors['client']->id,
            'category_id' => $actors['category']->id,
            'session_date' => $date,
            'start_time' => "{$date} 10:00:00",
            'end_time' => "{$date} 12:00:00",
            'create_montir_task' => true,
            'task_assignments' => [
                'mode' => 'single',
                'single_user_ids' => [$actors['montir']->id, $montir2->id],
                'single_deadlines' => [
                    (string) $actors['montir']->id => $deadline1,
                    (string) $montir2->id => $deadline2,
                ],
            ],
        ]);
        $res->assertStatus(201);

        $task = Task::first();

        // Montir 1 starts and completes his part -> parent task stays in_progress
        $this->actingAs($actors['montir'])
            ->patchJson("/api/tasks/{$task->id}", ['status' => 'in_progress'])
            ->assertStatus(200);

        $this->actingAs($actors['montir'])
            ->patchJson("/api/tasks/{$task->id}", [
                'status' => 'completed',
                'project_link' => 'https://example.com/part1',
            ])
            ->assertStatus(200);

        $this->assertSame('in_progress', $task->fresh()->status);
        $m1Pivot = $task->assignees()->where('users.id', $actors['montir']->id)->first()->pivot;
        $this->assertSame('completed', $m1Pivot->status);
        $this->assertNotNull($m1Pivot->duration_minutes);
        $this->assertSame($deadline1, $m1Pivot->due_date);

        // Montir 2 requests transfer to receptionist -> pending approval
        $montir3 = User::create([
            'name' => 'Montir Three',
            'email' => 'montir3@example.com',
            'phone' => '01000000099',
            'phone_hash' => hash('sha256', '01000000099'),
            'password' => 'secret123',
            'role' => 'montir',
            'is_active' => true,
        ]);

        $trRes = $this->actingAs($montir2)->postJson("/api/tasks/{$task->id}/transfer-request", [
            'to_user_id' => $montir3->id,
            'reason' => 'مضغوط اليوم',
        ]);
        $trRes->assertStatus(201);
        $transferId = $trRes->json('transfer.id');

        // Montir cannot approve transfers
        $this->actingAs($actors['montir'])
            ->postJson("/api/task-transfers/{$transferId}/approve")
            ->assertStatus(403);

        // Receptionist approves transfer
        $this->actingAs($actors['receptionist'])
            ->postJson("/api/task-transfers/{$transferId}/approve")
            ->assertStatus(200);

        $this->assertFalse($task->assignees()->where('users.id', $montir2->id)->exists());
        $m3Pivot = $task->assignees()->where('users.id', $montir3->id)->first()->pivot;
        $this->assertSame('pending', $m3Pivot->status);
        $this->assertSame($deadline2, $m3Pivot->due_date);

        // Montir 3 completes his part -> parent task becomes completed
        $this->actingAs($montir3)
            ->patchJson("/api/tasks/{$task->id}", [
                'status' => 'completed',
                'project_link' => 'https://example.com/final',
            ])
            ->assertStatus(200);

        $this->assertSame('completed', $task->fresh()->status);

        // Tracking endpoint returns summary, per-employee metrics, assignments, and transfer audit log
        $this->actingAs($actors['montir'])->getJson('/api/tasks/tracking')->assertStatus(403);
        $trackRes = $this->actingAs($actors['receptionist'])->getJson('/api/tasks/tracking');
        $trackRes->assertStatus(200);
        $this->assertSame(2, $trackRes->json('summary.total_assignments'));
        $this->assertSame(2, $trackRes->json('summary.completed_count'));
        $this->assertCount(1, $trackRes->json('transfers'));
    }

    public function test_bookings_and_sessions_accept_quarter_half_and_three_quarter_hours(): void
    {
        $actors = $this->seedActors();
        $category = Category::create([
            'name' => 'تصوير فوتوغرافي',
            'price_per_hour' => 200,
            'points_per_session' => 5,
            'montir_points_per_hour' => 10,
            'is_active' => true,
        ]);

        $date = now()->toDateString();

        // 1) Booking: 15 min (0.25h), 30 min (0.5h), 45 min (0.75h)
        foreach ([
            ['end' => '10:15:00', 'hours' => 0.25, 'price' => 50.0],
            ['end' => '10:30:00', 'hours' => 0.50, 'price' => 100.0],
            ['end' => '10:45:00', 'hours' => 0.75, 'price' => 150.0],
        ] as $case) {
            $res = $this->actingAs($actors['receptionist'])->postJson('/api/bookings', [
                'client_id' => $actors['client']->id,
                'category_id' => $category->id,
                'booking_date' => $date,
                'start_time' => "{$date} 10:00:00",
                'end_time' => "{$date} {$case['end']}",
            ]);
            $res->assertStatus(201);
            $booking = $res->json('booking');
            $this->assertEquals($case['hours'], (float) $booking['duration_hours']);
            $this->assertEquals($case['price'], (float) $booking['total_price']);
        }

        // 2) Complete a 1h package booking as 0.5h (half hour) in hours mode without explicit actual_start/end
        $package = \App\Models\Package::create([
            'name' => 'باقة 5 ساعات',
            'total_hours' => 5,
            'price' => 500,
            'is_active' => true,
        ]);
        $clientPkg = \App\Models\ClientPackage::create([
            'client_id' => $actors['client']->id,
            'package_id' => $package->id,
            'total_hours' => 5,
            'used_hours' => 0,
            'total_price' => 500,
            'discount' => 0,
            'amount_paid' => 500,
            'is_completed' => false,
        ]);

        $pkgBookingRes = $this->actingAs($actors['receptionist'])->postJson('/api/bookings', [
            'client_id' => $actors['client']->id,
            'client_package_id' => $clientPkg->id,
            'package_deducted_hours' => 1,
            'booking_date' => $date,
            'start_time' => "{$date} 12:00:00",
            'end_time' => "{$date} 13:00:00",
        ]);
        $pkgBookingRes->assertStatus(201);
        $pkgBookingId = $pkgBookingRes->json('booking.id');

        $completeRes = $this->actingAs($actors['receptionist'])->postJson("/api/bookings/{$pkgBookingId}/complete", [
            'duration_mode' => 'hours',
            'actual_hours' => 0.5,
            'create_montir_task' => false,
        ]);
        $completeRes->assertStatus(200);
        $this->assertEquals(0.5, (float) $completeRes->json('session.duration_hours'));
        $this->assertEquals(0.5, (float) $completeRes->json('session.package_deducted_hours'));
        $this->assertSame(
            30,
            (int) \Carbon\Carbon::parse($completeRes->json('session.start_time'))
                ->diffInMinutes(\Carbon\Carbon::parse($completeRes->json('session.end_time')))
        );
        $this->assertEquals(0.5, (float) $clientPkg->fresh()->used_hours);

        // 3) Direct Session: 15 min (0.25h), 30 min (0.5h), 45 min (0.75h)
        foreach ([
            ['end' => '14:15:00', 'hours' => 0.25, 'price' => 50.0],
            ['end' => '14:30:00', 'hours' => 0.50, 'price' => 100.0],
            ['end' => '14:45:00', 'hours' => 0.75, 'price' => 150.0],
        ] as $case) {
            $sRes = $this->actingAs($actors['receptionist'])->postJson('/api/sessions', [
                'client_id' => $actors['client']->id,
                'category_id' => $category->id,
                'session_date' => $date,
                'start_time' => "{$date} 14:00:00",
                'end_time' => "{$date} {$case['end']}",
                'create_montir_task' => false,
            ]);
            $sRes->assertStatus(201);
            $session = $sRes->json('session');
            $this->assertEquals($case['hours'], (float) $session['duration_hours']);
            $this->assertEquals($case['price'], (float) $session['total_price']);
        }

        // 4) Direct Package Session: 15 min (0.25h) and 45 min (0.75h)
        foreach (['15:15:00' => 0.25, '15:45:00' => 0.75] as $endTime => $expectedHours) {
            $pkgSessionRes = $this->actingAs($actors['receptionist'])->postJson('/api/sessions', [
                'client_id' => $actors['client']->id,
                'client_package_id' => $clientPkg->id,
                'session_date' => $date,
                'start_time' => "{$date} 15:00:00",
                'end_time' => "{$date} {$endTime}",
                'create_montir_task' => false,
            ]);
            $pkgSessionRes->assertStatus(201);
            $this->assertEquals($expectedHours, (float) $pkgSessionRes->json('session.duration_hours'));
            $this->assertEquals($expectedHours, (float) $pkgSessionRes->json('session.package_deducted_hours'));
        }

        // Total package used: 0.5 + 0.25 + 0.75 = 1.5 hours
        $this->assertEquals(1.5, (float) $clientPkg->fresh()->used_hours);
    }
}
