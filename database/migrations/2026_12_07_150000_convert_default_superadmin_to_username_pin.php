<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

return new class extends Migration
{
    public function up(): void
    {
        $user = DB::table('users')->where('email', 'staff@sanzaya.com')->first();
        if (! $user) {
            return;
        }

        $updates = [];
        if (! DB::table('users')->where('email', 'superadmin')->exists()) {
            $updates['email'] = 'superadmin';
        }
        if (Hash::check('password123', (string) $user->password)) {
            $updates['password'] = Hash::make('123456');
        }
        if (! empty($updates)) {
            $updates['updated_at'] = now();
            DB::table('users')->where('id', $user->id)->update($updates);
        }
    }

    public function down(): void
    {
        // Intentionally left non-destructive to avoid resetting custom PINs.
    }
};
