import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.jsx',
        './node_modules/react-tailwindcss-datepicker/dist/index.esm.js',
    ],

    theme: {
        extend: {
            fontFamily: {
                sans: ['Figtree', ...defaultTheme.fontFamily.sans],
            },
            colors: {
                // Primary brand accent mapped directly from Logo.png (MSI Emerald Green, WCAG AA verified)
                blue: {
                    50: '#EDF7F0',
                    100: '#D4ECDC',
                    200: '#ABDAB9',
                    300: '#75C08E',
                    400: '#4AA569',
                    500: '#2F8550',
                    600: '#1F6E43',
                    700: '#185835',
                    800: '#12452A',
                    900: '#0D3420',
                    950: '#071E12',
                },
                // Danger / crimson ribbon & subtitle bar mapped directly from Logo.png (#9C1A1C)
                red: {
                    50: '#FDF2F2',
                    100: '#FCE3E3',
                    200: '#F8C4C5',
                    300: '#F0999B',
                    400: '#DF6467',
                    500: '#BD2F33',
                    600: '#9C1A1C',
                    700: '#821416',
                    800: '#6B1214',
                    900: '#581113',
                    950: '#320708',
                },
                // Semantic success harmonized with deep teal-emerald base of Logo.png (#207860)
                emerald: {
                    50: '#ECF8F4',
                    100: '#D1EFE5',
                    200: '#A6DFCD',
                    300: '#6EC8AE',
                    400: '#39AD8E',
                    500: '#238F73',
                    600: '#1B735C',
                    700: '#165C4A',
                    800: '#134A3C',
                    900: '#103D32',
                    950: '#07221C',
                },
                // Explicit MSI Logo.png named scales (cerulean frame #308CC5 for info / Lembur / secondary chart series)
                'msi-blue': {
                    50: '#EFF7FC',
                    100: '#DCEFF9',
                    200: '#BAE0F4',
                    300: '#84C6E9',
                    400: '#4BA6D8',
                    500: '#308CC5',
                    600: '#19699B',
                    700: '#13537C',
                    800: '#0E3F5F',
                    900: '#0A2E46',
                },
                'msi-green': {
                    500: '#449558',
                    600: '#1F6E43',
                    700: '#185835',
                    900: '#0D281D',
                },
                'msi-red': {
                    600: '#9C1A1C',
                    700: '#821416',
                },
            },
        },
    },

    plugins: [forms],
};
