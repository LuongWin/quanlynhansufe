/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/**/*.{html,ts}",
  ],
  theme: {
    extend: {
      "colors": {
      "error": "var(--sys-color-error)",
      "inverse-primary": "var(--sys-color-inverse-primary)",
      "surface-variant": "var(--sys-color-surface-variant)",
      "on-error-container": "var(--sys-color-on-error-container)",
      "on-primary": "var(--sys-color-on-primary)",
      "on-tertiary-fixed": "var(--sys-color-on-tertiary-fixed)",
      "inverse-surface": "var(--sys-color-inverse-surface)",
      "tertiary-container": "var(--sys-color-tertiary-container)",
      "on-secondary": "var(--sys-color-on-secondary)",
      "on-surface-variant": "var(--sys-color-on-surface-variant)",
      "tertiary": "var(--sys-color-tertiary)",
      "surface-tint": "var(--sys-color-surface-tint)",
      "surface-container-highest": "var(--sys-color-surface-container-highest)",
      "background": "var(--sys-color-background)",
      "on-tertiary-fixed-variant": "var(--sys-color-on-tertiary-fixed-variant)",
      "tertiary-fixed": "var(--sys-color-tertiary-fixed)",
      "surface-bright": "var(--sys-color-surface-bright)",
      "inverse-on-surface": "var(--sys-color-inverse-on-surface)",
      "tertiary-fixed-dim": "var(--sys-color-tertiary-fixed-dim)",
      "on-secondary-fixed": "var(--sys-color-on-secondary-fixed)",
      "secondary-container": "var(--sys-color-secondary-container)",
      "on-primary-container": "var(--sys-color-on-primary-container)",
      "surface": "var(--sys-color-surface)",
      "on-primary-fixed-variant": "var(--sys-color-on-primary-fixed-variant)",
      "surface-container": "var(--sys-color-surface-container)",
      "primary-fixed": "var(--sys-color-primary-fixed)",
      "secondary-fixed-dim": "var(--sys-color-secondary-fixed-dim)",
      "primary-fixed-dim": "var(--sys-color-primary-fixed-dim)",
      "on-secondary-fixed-variant": "var(--sys-color-on-secondary-fixed-variant)",
      "secondary": "var(--sys-color-secondary)",
      "on-surface": "var(--sys-color-on-surface)",
      "on-secondary-container": "var(--sys-color-on-secondary-container)",
      "surface-container-low": "var(--sys-color-surface-container-low)",
      "outline-variant": "var(--sys-color-outline-variant)",
      "secondary-fixed": "var(--sys-color-secondary-fixed)",
      "primary-container": "var(--sys-color-primary-container)",
      "surface-dim": "var(--sys-color-surface-dim)",
      "on-primary-fixed": "var(--sys-color-on-primary-fixed)",
      "on-tertiary-container": "var(--sys-color-on-tertiary-container)",
      "surface-container-high": "var(--sys-color-surface-container-high)",
      "on-error": "var(--sys-color-on-error)",
      "outline": "var(--sys-color-outline)",
      "error-container": "var(--sys-color-error-container)",
      "primary": "var(--sys-color-primary)",
      "on-background": "var(--sys-color-on-background)",
      "on-tertiary": "var(--sys-color-on-tertiary)",
      "surface-container-lowest": "var(--sys-color-surface-container-lowest)"
    },
      "boxShadow": {
        "soft": "0 4px 20px -2px rgba(0, 0, 0, 0.04)",
        "card": "0 8px 30px rgba(0, 0, 0, 0.04)",
        "hover": "0 10px 40px rgba(0, 0, 0, 0.06)"
      },
      "borderRadius": {
              "DEFAULT": "0.125rem",
              "lg": "0.5rem",
              "xl": "0.75rem",
              "2xl": "1rem",
              "3xl": "1.5rem",
              "full": "9999px"
      },
      "spacing": {
              "lg": "24px",
              "gutter": "24px",
              "container-max": "1280px",
              "margin-mobile": "16px",
              "xs": "4px",
              "md": "16px",
              "xl": "32px",
              "unit": "4px",
              "sm": "8px"
      },
      "fontFamily": {
              "display-lg": ["Inter", "sans-serif"],
              "headline-md": ["Inter", "sans-serif"],
              "headline-sm": ["Inter", "sans-serif"],
              "body-md": ["Inter", "sans-serif"],
              "label-md": ["Inter", "sans-serif"],
              "body-lg": ["Inter", "sans-serif"]
      }
    }
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/container-queries')
  ],
}
