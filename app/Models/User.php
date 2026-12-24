<?php

namespace App\Models;

use App\Traits\LogsActivity;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    use LogsActivity;

    use HasFactory, Notifiable, HasRoles;

    protected $guarded = ['id'];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'birth_date' => 'date',
            'start_date' => 'date',
            'is_active' => 'boolean',
            'require_password_change' => 'boolean',
            'preferences' => 'array',
            'allowed_companies' => 'array',
            'tanpa_keterlambatan' => 'boolean',
            'tanpa_lembur' => 'boolean',
            'tanpa_potongan_bpjs' => 'boolean',
        ];
    }



    public function division()
    {
        return $this->belongsTo(Division::class);
    }

    public function position()
    {
        return $this->belongsTo(Position::class);
    }

    public function marketingAreas()
    {
        return $this->belongsToMany(MarketingArea::class);
    }

    public function company()
    {
        return $this->belongsTo(Company::class);
    }

    public function payrolls()
    {
        return $this->hasMany(Payroll::class);
    }

    public function latestPayroll()
    {
        return $this->hasOne(Payroll::class)->latestOfMany();
    }

    /**
     * Get list of allowed company IDs for this user.
     * Returns null if user is Super Admin or has unrestricted access.
     */
    public function getAllowedCompanyIds(): ?array
    {
        if ($this->isSuperAdminUser()) {
            return null; // Null means all access
        }
        if ($this->allowed_companies !== null && is_array($this->allowed_companies)) {
            return array_values(array_map('intval', array_filter($this->allowed_companies)));
        }
        if ($this->company_id) {
            return [(int)$this->company_id];
        }
        return null;
    }

    /**
     * Get list of allowed company names for this user.
     * Returns null if user has unrestricted access.
     */
    public function getAllowedCompanyNames(): ?array
    {
        $ids = $this->getAllowedCompanyIds();
        if ($ids === null) {
            return null;
        }
        return \App\Models\Company::whereIn('id', $ids)->pluck('name')->toArray();
    }

    /**
     * Check if user has role case-insensitively, handling various formats (e.g. 'super_admin', 'Superadmin', 'SUPERADMIN').
     */
    public function hasRoleCaseInsensitive($roles): bool
    {
        if (empty($roles)) {
            return false;
        }

        $roles = is_array($roles) ? $roles : [$roles];
        $normTargets = array_map(function ($r) {
            return strtolower(preg_replace('/[^a-zA-Z0-9]/', '', (string)$r));
        }, $roles);

        $this->loadMissing('roles');
        foreach ($this->roles as $role) {
            $normRole = strtolower(preg_replace('/[^a-zA-Z0-9]/', '', (string)$role->name));
            if (in_array($normRole, $normTargets, true)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Check if user is Superadmin (case-insensitive across all naming variations).
     */
    public function isSuperAdminUser(): bool
    {
        return $this->hasRoleCaseInsensitive([
            'Super Admin', 'super_admin', 'super-admin', 'Superadmin',
            'superadmin', 'SUPERADMIN', 'SUPER ADMIN', 'super admin'
        ]);
    }

    /**
     * Check if user has admin-level role.
     * Centralized helper to avoid hardcoded role arrays across controllers.
     */
    public function isAdminUser(): bool
    {
        return $this->isSuperAdminUser() || $this->hasRoleCaseInsensitive([
            'Admin', 'Manager', 'Direktur', 'Manajemen', 'ADMIN', 'MANAGER', 'DIREKTUR', 'MANAJEMEN'
        ]);
    }

    /**
     * Check if user has a Marketing/Sales role (case-insensitive).
     */
    public function hasMarketingRole(): bool
    {
        return $this->hasRoleCaseInsensitive([
            'Marketing', 'Sales', 'Sales Marketing', 'Staff Marketing',
        ]);
    }

    /**
     * Check if user's position is Staff (case-insensitive).
     */
    public function hasStaffPosition(): bool
    {
        $this->loadMissing('position');
        $posName = strtolower(trim((string) ($this->position?->name ?? '')));
        if ($posName === '') {
            return false;
        }

        return (bool) preg_match('/\b(staff|staf)\b/i', $posName);
    }

    /**
     * Check if user's position is Manager / Supervisor / Head / Lead (case-insensitive).
     */
    public function hasLeadershipPosition(): bool
    {
        $this->loadMissing('position');
        $posName = strtolower(trim((string) ($this->position?->name ?? '')));
        if ($posName === '') {
            return false;
        }

        return (bool) preg_match('/\b(manager|manajer|supervisor|spv|head|kepala|kabag|koordinator|leader|lead|direktur|director)\b/i', $posName);
    }

    /**
     * Check if user is marketing manager / admin.
     */
    public function isAdminMarketing(): bool
    {
        if ($this->isAdminUser()) {
            return true;
        }

        if ($this->hasRoleCaseInsensitive([
            'Manager Marketing', 'Supervisor Marketing', 'Head of Marketing', 'Admin Marketing', 'Marketing Manager'
        ])) {
            return true;
        }

        return $this->hasMarketingRole() && $this->hasLeadershipPosition();
    }

    /**
     * Check if user has satpam (security guard) role or division.
     */
    public function isSatpam(): bool
    {
        if ($this->hasRoleCaseInsensitive(['satpam', 'security'])) {
            return true;
        }
        if ($this->division && in_array(strtoupper(trim($this->division->name)), ['SATPAM', 'SECURITY', 'SATPAM/SECURITY'])) {
            return true;
        }
        return false;
    }

    /**
     * Check if user is Marketing Staff who must only view their own sales data.
     * Applies STRICTLY to users with Marketing/Sales role AND Staff position (or explicit "Staff Marketing" role).
     * Marketing Managers/Supervisors, Finance, Logistik, Manajemen, and Superadmin are unrestricted.
     */
    public function isMarketingScopedUser(): bool
    {
        if ($this->isSuperAdminUser() || $this->isAdminUser() || $this->isAdminMarketing()) {
            return false;
        }

        if ($this->hasRoleCaseInsensitive(['Staff Marketing'])) {
            return true;
        }

        return $this->hasMarketingRole() && $this->hasStaffPosition();
    }

    /**
     * Normalized lowercase sales name identifiers belonging to this user.
     */
    public function getSalesMatchNames(): array
    {
        $names = [];
        foreach ([$this->spreadsheet_sales_name, $this->name] as $candidate) {
            $norm = mb_strtolower(trim((string) ($candidate ?? '')));
            if ($norm !== '' && !in_array($norm, $names, true)) {
                $names[] = $norm;
            }
        }

        return $names;
    }

    /**
     * Primary display/storage sales name for this user.
     */
    public function getPrimarySalesLabel(): string
    {
        $primary = trim((string) ($this->spreadsheet_sales_name ?? ''));
        return $primary !== '' ? $primary : trim((string) ($this->name ?? ''));
    }

    /**
     * Restrict an Eloquent query to only rows belonging to this Marketing/Sales user.
     * Fail-closed if the user has no identifiable sales name.
     */
    public function applySalesScope($query, string $column = 'nama_sales')
    {
        if (!$this->isMarketingScopedUser()) {
            return $query;
        }

        $names = $this->getSalesMatchNames();
        if (empty($names)) {
            return $query->whereRaw('1 = 0');
        }

        $placeholders = implode(',', array_fill(0, count($names), '?'));
        return $query->whereRaw("LOWER(TRIM(COALESCE({$column}, ''))) IN ({$placeholders})", $names);
    }

    /**
     * Verify whether a single sales name string belongs to this user.
     */
    public function matchesSalesName(?string $salesName): bool
    {
        if (!$this->isMarketingScopedUser()) {
            return true;
        }

        $norm = mb_strtolower(trim((string) ($salesName ?? '')));
        if ($norm === '') {
            return false;
        }

        return in_array($norm, $this->getSalesMatchNames(), true);
    }
}
