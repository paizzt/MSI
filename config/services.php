<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'image_upload' => [
        'primary' => env('IMAGE_UPLOAD_PRIMARY', 'imgbb'),
        'imgbb_key' => env('IMGBB_API_KEY', '5950b44b24860057ff810fe73f58868b'),
        'imgbb_timeout' => (int) env('IMGBB_TIMEOUT', 4),
        'gdrive_webhook_url' => env('GDRIVE_UPLOAD_WEBHOOK_URL', 'https://script.google.com/macros/s/AKfycbxtv_kq5s7U4vasvoHkB85q3AxvNIRImi9Og6I0eQoZ5gi9oGBYnnnjR2NU4jniIysVrw/exec'),
        'gdrive_timeout' => (int) env('GDRIVE_UPLOAD_TIMEOUT', 15),
    ],

];
