/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/**/*.{html,ts}",
  ],
  theme: {
    extend: {
      colors: {
        background: "rgb(var(--sys-color-background) / <alpha-value>)",
        surface: "rgb(var(--sys-color-surface) / <alpha-value>)",
        "surface-container-lowest": "rgb(var(--sys-color-surface-container-lowest) / <alpha-value>)",
        "surface-container-low": "rgb(var(--sys-color-surface-container-low) / <alpha-value>)",
        "surface-container": "rgb(var(--sys-color-surface-container) / <alpha-value>)",
        "surface-container-high": "rgb(var(--sys-color-surface-container-high) / <alpha-value>)",
        "surface-container-highest": "rgb(var(--sys-color-surface-container-highest) / <alpha-value>)",
        "surface-variant": "rgb(var(--sys-color-surface-variant) / <alpha-value>)",
        "on-surface": "rgb(var(--sys-color-on-surface) / <alpha-value>)",
        "on-surface-variant": "rgb(var(--sys-color-on-surface-variant) / <alpha-value>)",
        "on-background": "rgb(var(--sys-color-on-background) / <alpha-value>)",
        outline: "rgb(var(--sys-color-outline) / <alpha-value>)",
        "outline-variant": "rgb(var(--sys-color-outline-variant) / <alpha-value>)",
        primary: "rgb(var(--sys-color-primary) / <alpha-value>)",
        "primary-hover": "rgb(var(--sys-color-primary-hover) / <alpha-value>)",
        "on-primary": "rgb(var(--sys-color-on-primary) / <alpha-value>)",
        "primary-container": "rgb(var(--sys-color-primary-container) / <alpha-value>)",
        "on-primary-container": "rgb(var(--sys-color-on-primary-container) / <alpha-value>)",
        "primary-fixed": "rgb(var(--sys-color-primary-fixed) / <alpha-value>)",
        "primary-fixed-dim": "rgb(var(--sys-color-primary-fixed-dim) / <alpha-value>)",
        secondary: "rgb(var(--sys-color-secondary) / <alpha-value>)",
        "on-secondary": "rgb(var(--sys-color-on-secondary) / <alpha-value>)",
        "secondary-container": "rgb(var(--sys-color-secondary-container) / <alpha-value>)",
        "on-secondary-container": "rgb(var(--sys-color-on-secondary-container) / <alpha-value>)",
        error: "rgb(var(--sys-color-error) / <alpha-value>)",
        "on-error": "rgb(var(--sys-color-on-error) / <alpha-value>)",
        "error-container": "rgb(var(--sys-color-error-container) / <alpha-value>)",
        "on-error-container": "rgb(var(--sys-color-on-error-container) / <alpha-value>)",
        warning: "rgb(var(--sys-color-warning) / <alpha-value>)",
        "warning-container": "rgb(var(--sys-color-warning-container) / <alpha-value>)"
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgba(16, 24, 20, 0.05)",
        soft: "0 2px 8px -2px rgba(16, 24, 20, 0.08), 0 1px 3px -1px rgba(16, 24, 20, 0.04)",
        card: "0 1px 3px 0 rgba(16, 24, 20, 0.06), 0 1px 2px -1px rgba(16, 24, 20, 0.04)",
        modal: "0 16px 36px -6px rgba(16, 24, 20, 0.16), 0 6px 14px -4px rgba(16, 24, 20, 0.08)",
        hover: "0 8px 20px -6px rgba(0, 104, 52, 0.14), 0 2px 6px -2px rgba(16, 24, 20, 0.06)"
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        sm: "0.25rem",
        md: "0.375rem",
        lg: "0.5rem",
        xl: "0.5rem",
        "2xl": "0.625rem",
        "3xl": "0.75rem",
        full: "9999px"
      },
      spacing: {
        unit: "4px",
        xs: "4px",
        sm: "8px",
        md: "12px",
        lg: "20px",
        xl: "24px",
        gutter: "20px",
        "container-max": "1360px",
        "margin-mobile": "16px"
      },
      fontFamily: {
        sans: ["'IBM Plex Sans'", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        mono: ["'IBM Plex Mono'", "ui-monospace", "SFMono-Regular", "monospace"],
        "display-lg": ["'IBM Plex Sans'", "sans-serif"],
        "headline-lg": ["'IBM Plex Sans'", "sans-serif"],
        "headline-md": ["'IBM Plex Sans'", "sans-serif"],
        "headline-sm": ["'IBM Plex Sans'", "sans-serif"],
        "body-lg": ["'IBM Plex Sans'", "sans-serif"],
        "body-md": ["'IBM Plex Sans'", "sans-serif"],
        "body-sm": ["'IBM Plex Sans'", "sans-serif"],
        "label-md": ["'IBM Plex Sans'", "sans-serif"]
      },
      fontSize: {
        "display-lg": ["2rem", { lineHeight: "2.5rem", fontWeight: "600", letterSpacing: "-0.02em" }],
        "headline-lg": ["1.375rem", { lineHeight: "1.875rem", fontWeight: "600", letterSpacing: "-0.015em" }],
        "headline-md": ["1.125rem", { lineHeight: "1.625rem", fontWeight: "600", letterSpacing: "-0.01em" }],
        "headline-sm": ["1rem", { lineHeight: "1.5rem", fontWeight: "600" }],
        "title-lg": ["1.0625rem", { lineHeight: "1.5rem", fontWeight: "600" }],
        "title-md": ["0.9375rem", { lineHeight: "1.375rem", fontWeight: "600" }],
        "body-lg": ["0.9375rem", { lineHeight: "1.5rem" }],
        "body-md": ["0.875rem", { lineHeight: "1.375rem" }],
        "body-sm": ["0.8125rem", { lineHeight: "1.25rem" }],
        "label-md": ["0.8125rem", { lineHeight: "1.125rem", fontWeight: "500" }]
      }
    }
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/container-queries')
  ],
};
