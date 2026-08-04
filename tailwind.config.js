// /** @type {import('tailwindcss').Config} */
// module.exports = {
//   darkMode: "class", // enables dark mode via a .dark class
//   content: [
//     "./src/**/*.{js,ts,jsx,tsx,mdx}",
//     "./pages/**/*.{js,ts,jsx,tsx,mdx}",
//     "./components/**/*.{js,ts,jsx,tsx,mdx}",
//     "./app/**/*.{js,ts,jsx,tsx,mdx}",
//   ],
//   theme: { 
//     extend: {
//       screens: {
//         xx: "343px",       // Extra-extra small
//         iphone7: "375px",  // iPhone 7 specific
//         xs: "375px",       // Extra small
//         sm: "480px",       // Small
//         md: "768px",       // Medium
//         lg: "1024px",      // Large
//         xl: "1280px",      // Extra large
//         "2xl": "1440px",   // 2X large
//         "3xl": "1920px",   // 3X large
//       },
      
//       // ── ADDED: Container dimensions matched to your custom screens ──
//       containers: {
//         xx: "343px",
//         iphone7: "375px",
//         xs: "375px",
//         sm: "480px",
//         md: "768px",
//         lg: "1024px",
//         xl: "1280px",
//         "2xl": "1440px",
//         "3xl": "1920px",
//       },

//       colors: {
//         brand: {
//           // This is the variable that changes value between light/dark mode
//           primary: "var(--color-brand-primary)", 
//         }
//       },

//       fontFamily: { 
//         inter: ["Inter", "sans-serif"],
//         poppins: ["Poppins", "sans-serif"],
//       },
//       animation: {
//         marquee: "marquee 30s linear infinite",
//       },
//       keyframes: {
//         marquee: {
//           "0%": { transform: "translateX(0%)" },
//           "100%": { transform: "translateX(-50%)" },
//         },
//       },
//     },
//   },
//   plugins: [
//     // ── ADDED: Tailwind container queries plugin ──
//     require('@tailwindcss/container-queries'),
//   ],
// };



/** @type {import('tailwindcss').Config} */

/**
 * Sellexplore Tailwind Configuration — Merged (FIXED)
 *
 * Previous version replaced theme.spacing/fontSize/colors/fontFamily/screens
 * wholesale, which silently deletes every default Tailwind key not listed —
 * that's what broke `px-8` (CssSyntaxError: `lg:px-8` does not exist).
 *
 * This version puts everything under `extend`, so nothing is removed —
 * only added or, for radius/shadow, deliberately overridden on specific keys.
 *
 * Spacing scale note: the spec's --space-1..6 (4/8/12/16/24/32px) maps
 * directly onto Tailwind's EXISTING default keys 1/2/3/4/6/8
 * (p-1=4px, p-2=8px, p-3=12px, p-4=16px, p-6=24px, p-8=32px) — so no
 * custom spacing config is needed at all. Use p-6 where the spec says
 * --space-5, and p-8 where it says --space-6.
 */
module.exports = {
  darkMode: 'class',
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // --- Your existing custom breakpoints, unchanged ---
      screens: {
        xx: '343px',
        iphone7: '375px',
        xs: '375px',
        sm: '480px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1440px',
        '3xl': '1920px',
      },
      containers: {
        xx: '343px',
        iphone7: '375px',
        xs: '375px',
        sm: '480px',
        md: '768px',
        lg: '1024px',
        xl: '1280px',
        '2xl': '1440px',
        '3xl': '1920px',
      },

      // --- Semantic color tokens, ADDED alongside Tailwind's default palette ---
      colors: {
        bg: {
          primary: 'var(--color-bg-primary)',
          secondary: 'var(--color-bg-secondary)',
          surface: 'var(--color-bg-surface)',
        },
        text: {
          primary: 'var(--color-text-primary)',
          secondary: 'var(--color-text-secondary)',
          muted: 'var(--color-text-muted)',
        },
        brand: {
          primary: 'var(--color-brand-primary)',
          hover: 'var(--color-brand-hover)',
          light: 'var(--color-brand-light)',
          dark: 'var(--color-brand-dark)',
          on: 'var(--color-on-brand)',
        },
        accent: {
          DEFAULT: 'var(--color-accent)',
          on: 'var(--color-on-accent)',
        },
        success: { DEFAULT: 'var(--color-success)', on: 'var(--color-on-success)' },
        info: { DEFAULT: 'var(--color-info)', on: 'var(--color-on-info)' },
        warning: { DEFAULT: 'var(--color-warning)', on: 'var(--color-on-warning)' },
        danger: { DEFAULT: 'var(--color-danger)', on: 'var(--color-on-danger)' },
        border: {
          DEFAULT: 'var(--color-border-default)',
          strong: 'var(--color-border-strong)',
        },
        'row-hover': 'var(--color-row-hover)',
        'secondary-text': 'var(--color-secondary-text)',
        card: {
          1: { bg: 'var(--card-bg-1)', text: 'var(--card-text-1)' },
          2: { bg: 'var(--card-bg-2)', text: 'var(--card-text-2)' },
          3: { bg: 'var(--card-bg-3)', text: 'var(--card-text-3)' },
          4: { bg: 'var(--card-bg-4)', text: 'var(--card-text-4)' },
          5: { bg: 'var(--card-bg-5)', text: 'var(--card-text-5)' },
        },
        dashboard: { card: 'var(--dashboard-card-bg)' },
      },

      // --- Radius: deliberately overrides sm/md/lg/xl to spec's exact px
      //     values (site-wide effect on existing rounded-lg etc., as flagged
      //     earlier); everything else (none, DEFAULT, 2xl, 3xl, full) is
      //     untouched since extend only overrides the keys you specify.
      borderRadius: {
        sm: 'var(--radius-sm)',   // 4px
        md: 'var(--radius-md)',   // 8px
        lg: 'var(--radius-lg)',   // 12px
        xl: 'var(--radius-xl)',   // 16px
        pill: 'var(--radius-pill)',
      },

      // --- Shadow: overrides sm/md/lg to spec values, adds xs; xl/2xl/inner/none preserved
      boxShadow: {
        xs: 'var(--shadow-xs)',
        sm: 'var(--shadow-sm)',
        md: 'var(--shadow-md)',
        lg: 'var(--shadow-lg)',
      },

      // --- Font sizes: ADDED, named keys don't collide with default sm/base/lg/xl scale ---
      fontSize: {
        'display-xl': ['36px', '40px'],
        h1: ['24px', '32px'],
        h2: ['18px', '24px'],
        h3: ['16px', '24px'],
        h4: ['14px', '20px'],
        'body-lg': ['16px', '24px'],
        'body-default': ['14px', '20px'],
        'body-sm': ['13px', '18px'],
        caption: ['12px', '16px'],   // operational text floor — Section 4
        tiny: ['11px', '14px'],      // non-operational exception only
        label: ['13px', '18px'],
        button: ['14px', '20px'],
        'table-header': ['13px', '18px'],
        'table-cell': ['13px', '20px'],
        input: ['14px', '20px'],
        'input-mobile': ['16px', '24px'],
      },

      // --- Fonts: your existing families kept, mono added (was missing) ---
      fontFamily: {
        inter: ['Inter', 'sans-serif'],
        poppins: ['Poppins', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },

      animation: {
        marquee: 'marquee 30s linear infinite',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },

      ringColor: { DEFAULT: 'var(--focus-ring-color)' },
      ringWidth: { DEFAULT: 'var(--focus-ring-width)' },
      ringOffsetWidth: { DEFAULT: 'var(--focus-ring-offset)' },
      scale: { pressed: 'var(--scale-pressed)' },
      minHeight: { touch: '44px' },
      minWidth: { touch: '44px' },
    },
  },
  plugins: [
    require('@tailwindcss/container-queries'),
  ],
};