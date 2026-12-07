<?php

namespace App\Http\Requests\Auth;

use App\Models\User;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'username' => ['required_without:email', 'nullable', 'string', 'max:255'],
            'email' => ['required_without:username', 'nullable', 'string', 'max:255'],
            'pin' => ['required_without:password', 'nullable', 'string', 'regex:/^\d{6}$/'],
            'password' => ['required_without:pin', 'nullable', 'string', 'regex:/^\d{6}$/'],
        ];
    }

    public function messages(): array
    {
        return [
            'username.required_without' => 'Username wajib diisi.',
            'email.required_without' => 'Username wajib diisi.',
            'pin.required_without' => 'PIN wajib diisi.',
            'pin.regex' => 'PIN harus terdiri dari tepat 6 digit angka.',
            'password.required_without' => 'PIN wajib diisi.',
            'password.regex' => 'PIN harus terdiri dari tepat 6 digit angka.',
        ];
    }

    public function authenticate(): void
    {
        $this->ensureIsNotRateLimited();

        $login = trim((string) ($this->input('username') ?? $this->input('email') ?? ''));
        $loginLower = mb_strtolower($login);
        $pin = (string) ($this->input('pin') ?? $this->input('password') ?? '');
        $remember = $this->boolean('remember');

        // Cari kandidat user berdasarkan:
        // 1. Kolom email (menyimpan username) sama persis (case-insensitive)
        // 2. Kolom name (nama lengkap) sama persis (case-insensitive)
        // 3. Jika input tanpa '@', cocokkan juga dengan prefix sebelum '@' (misal "staff" -> "staff@sanzaya.com")
        $candidates = User::where(function ($query) use ($loginLower) {
            $query->whereRaw('LOWER(email) = ?', [$loginLower])
                  ->orWhereRaw('LOWER(name) = ?', [$loginLower]);

            if (! str_contains($loginLower, '@') && $loginLower !== '') {
                $escapedLogin = addcslashes($loginLower, '%_\\');
                $query->orWhereRaw('LOWER(email) LIKE ?', [$escapedLogin . '@%']);
            }
        })->get();

        $matchedUser = null;
        foreach ($candidates as $candidate) {
            if (Hash::check($pin, $candidate->password)) {
                $matchedUser = $candidate;
                break;
            }
        }

        if (! $matchedUser) {
            RateLimiter::hit($this->throttleKey());

            throw ValidationException::withMessages([
                'username' => 'Username atau PIN tidak sesuai.',
            ]);
        }

        if (! $matchedUser->is_active) {
            RateLimiter::hit($this->throttleKey());

            throw ValidationException::withMessages([
                'username' => 'Akun Anda telah dinonaktifkan.',
            ]);
        }

        Auth::login($matchedUser, $remember);

        RateLimiter::clear($this->throttleKey());
    }

    public function ensureIsNotRateLimited(): void
    {
        if (! RateLimiter::tooManyAttempts($this->throttleKey(), 5)) {
            return;
        }

        event(new Lockout($this));

        $seconds = RateLimiter::availableIn($this->throttleKey());

        throw ValidationException::withMessages([
            'username' => trans('auth.throttle', [
                'seconds' => $seconds,
                'minutes' => ceil($seconds / 60),
            ]),
        ]);
    }

    public function throttleKey(): string
    {
        $raw = (string) ($this->input('username') ?? $this->input('email') ?? '');
        return Str::transliterate(Str::lower(trim($raw)).'|'.$this->ip());
    }
}
