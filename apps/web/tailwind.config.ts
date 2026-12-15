import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: { DEFAULT: '1rem', md: '2rem', lg: '2.5rem' }, screens: { '2xl': '1280px' } },
    extend: {
      colors: {
        background: token('background'),
        foreground: token('foreground'),
        card: token('card'),
        muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
        border: token('border'),
        input: token('border'),
        ring: token('primary'),
        primary: { DEFAULT: token('primary'), foreground: token('primary-foreground') },
        accent: { DEFAULT: token('accent'), foreground: token('accent-foreground') },
        secondary: { DEFAULT: token('secondary'), foreground: token('foreground') },
        destructive: { DEFAULT: token('destructive'), foreground: '255 255 255' },
        success: token('success'),
        champagne: token('champagne'),
        canvas: token('canvas'),
        highlight: token('highlight'),
        warning: token('warning'),
        sage: token('sage'),
        gold: token('gold'),
        mist: token('mist'),
        slate: token('slate'),
        ink: token('ink'),
      },
      fontFamily: {
        display: ['var(--font-ui)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        sans: ['var(--font-ui)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        // Headings are Inter too; `font-serif` is kept as an alias so older markup stays consistent.
        serif: ['var(--font-ui)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: { lg: 'var(--radius)', md: 'calc(var(--radius) - 4px)', sm: 'calc(var(--radius) - 8px)', xl: 'calc(var(--radius) + 6px)' },
      boxShadow: {
        card: '0 1px 2px rgb(17 19 24 / 0.04)',
        lift: '0 1px 2px rgb(17 19 24 / 0.04), 0 24px 48px -24px rgb(17 19 24 / 0.22)',
        float: '0 2px 4px rgb(17 19 24 / 0.06), 0 30px 60px -20px rgb(17 19 24 / 0.35)',
      },

      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'none' } },
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
      },
      animation: { 'fade-up': 'fade-up 0.4s ease-out both', marquee: 'marquee 60s linear infinite' },
    },
  },
  plugins: [animate],
};

export default config;
