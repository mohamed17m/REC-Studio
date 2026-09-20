<?php

namespace Database\Seeders;

use App\Models\User;
use App\Models\Category;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        User::firstOrCreate(
            ['email' => 'admin@studio.com'],
            [
                'name' => 'مدير النظام',
                'phone' => '01000000000',
                'phone_hash' => hash('sha256', '01000000000'),
                'password' => Hash::make('admin123'),
                'role' => 'super_admin',
                'is_first_login' => false,
                'is_active' => true,
            ]
        );

        // Create 4 Categories
        $categories = [
            [
                'name' => 'تصوير فوتوغرافي',
                'price_per_hour' => 200.00,
                'points_per_session' => 10,
                'description' => 'جلسات التصوير الفوتوغرافي الاحترافي',
            ],
            [
                'name' => 'تصوير فيديو',
                'price_per_hour' => 350.00,
                'points_per_session' => 15,
                'description' => 'جلسات تصوير الفيديو والأفلام القصيرة',
            ],
            [
                'name' => 'مونتاج',
                'price_per_hour' => 150.00,
                'points_per_session' => 8,
                'description' => 'خدمات المونتاج وتحرير الفيديو',
            ],
            [
                'name' => 'تصميم جرافيك',
                'price_per_hour' => 180.00,
                'points_per_session' => 12,
                'description' => 'خدمات التصميم الجرافيكي والهوية البصرية',
            ],
        ];

        foreach ($categories as $category) {
            Category::firstOrCreate(['name' => $category['name']], $category);
        }
    }
}
