<?php

namespace App\Models;

use App\Traits\LogsActivity;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Vehicle extends Model
{
    use LogsActivity;

    use HasFactory;

    protected $appends = ['photo_url'];

    protected $fillable = [
        'license_plate',
        'chassis_number',
        'brand_type',
        'manufacture_year',
        'color',
        'capacity',
        'photo',
        'annual_tax_date',
        'five_year_tax_date',
        'plate_replacement_date',
        'stnk_expiry_date',
        'kir_expiry_date',
        'insurance_policy',
        'insurance_expiry_date',
        'scheduled_service_date',
        'repair_history',
        'last_odometer',
        'current_odometer',
        'oil_change_schedule',
        'engine_oil_target_km',
        'oil_filter_target_km',
        'air_filter_target_km',
        'ac_filter_target_km',
        'transmission_oil_target_km',
        'spark_plug_target_km',
        'brake_pad_target_km',
        'battery_target_date',
        'tire_target_date',
    ];

    public function getPhotoUrlAttribute(): ?string
    {
        $raw = trim((string) ($this->photo ?? ''));
        if ($raw === '') {
            return null;
        }

        if ($this->id) {
            try {
                return route('vehicles.photo', [
                    'vehicle' => $this->id,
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

    public function vehicleUsages()
    {
        return $this->hasMany(VehicleUsage::class);
    }
}
