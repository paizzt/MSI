<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class PasswordController extends Controller
{
    /**
     * Update the user's 6-digit PIN.
     */
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'digits:6', 'confirmed'],
        ], [
            'current_password.required' => 'PIN saat ini wajib diisi.',
            'current_password.current_password' => 'PIN saat ini tidak sesuai.',
            'password.required' => 'PIN baru wajib diisi.',
            'password.digits' => 'PIN baru harus terdiri dari tepat 6 digit angka.',
            'password.confirmed' => 'Konfirmasi PIN baru tidak cocok.',
        ]);

        $request->user()->update([
            'password' => Hash::make($validated['password']),
        ]);

        return back();
    }
}
