<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use App\Traits\LogsActivity;

class VehicleUsage extends Model
{
    use HasFactory, LogsActivity;

    protected $appends = ['usage_photo_url', 'receipt_photo_urls'];

    protected $fillable = [
        'vehicle_id',
        'user_id',
        'last_odometer',
        'final_odometer',
        'destination',
        'usage_photo',
        'receipt_photo',
        'gas_expense',
        'status',
    ];

    protected $casts = [
        'receipt_photo' => 'array',
    ];

    public function getUsagePhotoUrlAttribute(): ?string
    {
        $raw = trim((string) ($this->usage_photo ?? ''));
        if ($raw === '') {
            return null;
        }

        if ($this->id) {
            try {
                return route('vehicle-usages.photo', [
                    'id' => $this->id,
                    'type' => 'usage',
                    'v' => $this->updated_at ? $this->updated_at->timestamp : 1,
                ]);
            } catch (\Throwable $e) {
                // Fallback below
            }
        }

        if (str_starts_with($raw, 'http://') || str_starts_with($raw, 'https://')) {
            if (str_contains($raw, '://i.ibb.co/') || str_contains($raw, '://i.ibb.co.com/')) {
                $cdnUrl = str_replace('://i.ibb.co/', '://i.ibb.co.com/', $raw);
                return 'https://wsrv.nl/?url=' . urlencode($cdnUrl);
            }
            return $raw;
        }

        return asset('storage/' . ltrim($raw, '/'));
    }

    public function getReceiptPhotoUrlsAttribute(): array
    {
        $raw = $this->receipt_photo;
        if (empty($raw)) {
            return [];
        }

        $items = is_array($raw) ? array_values(array_filter($raw)) : [trim((string) $raw)];
        $urls = [];

        foreach ($items as $idx => $path) {
            $pathStr = trim((string) $path);
            if ($pathStr === '') {
                continue;
            }
            if ($this->id) {
                try {
                    $urls[] = route('vehicle-usages.photo', [
                        'id' => $this->id,
                        'type' => 'receipt',
                        'index' => $idx,
                        'v' => $this->updated_at ? $this->updated_at->timestamp : 1,
                    ]);
                    continue;
                } catch (\Throwable $e) {
                    // Fallback below
                }
            }

            if (str_starts_with($pathStr, 'http://') || str_starts_with($pathStr, 'https://')) {
                if (str_contains($pathStr, '://i.ibb.co/') || str_contains($pathStr, '://i.ibb.co.com/')) {
                    $cdnUrl = str_replace('://i.ibb.co/', '://i.ibb.co.com/', $pathStr);
                    $urls[] = 'https://wsrv.nl/?url=' . urlencode($cdnUrl);
                } else {
                    $urls[] = $pathStr;
                }
            } else {
                $urls[] = asset('storage/' . ltrim($pathStr, '/'));
            }
        }

        return $urls;
    }

    public function vehicle()
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
