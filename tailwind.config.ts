import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class", '[data-theme="dark"]'],
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "var(--mt-color-primary)",
          hover: "var(--mt-color-primary-hover)",
          active: "var(--mt-color-primary-active)",
          foreground: "var(--mt-color-primary-fg)",
        },
        secondary: {
          DEFAULT: "var(--mt-color-secondary)",
          foreground: "var(--mt-color-secondary-fg)",
        },
        accent: {
          DEFAULT: "var(--mt-color-accent)",
          subtle: "var(--mt-color-accent-subtle)",
        },
        electric: {
          DEFAULT: "var(--mt-color-electric)",
          cyan: "var(--mt-color-cyan)",
          subtle: "var(--mt-color-cyan-subtle)",
        },
        canvas: "var(--mt-color-bg)",
        surface: {
          DEFAULT: "var(--mt-color-surface)",
          elevated: "var(--mt-color-surface-elevated)",
          muted: "var(--mt-color-surface-muted)",
          tertiary: "var(--mt-color-bg-tertiary, var(--mt-color-surface-muted))",
          navbar: "var(--mt-surface-navbar)",
          footer: "var(--mt-surface-footer)",
          card: "var(--mt-surface-card)",
          input: "var(--mt-surface-input)",
          modal: "var(--mt-surface-modal)",
          glass: "var(--mt-surface-glass)",
        },
        ink: {
          heading: "var(--mt-color-heading)",
          body: "var(--mt-color-body)",
          muted: "var(--mt-color-muted)",
          navbar: "var(--mt-text-navbar)",
        },
        line: {
          DEFAULT: "var(--mt-color-border)",
          subtle: "var(--mt-color-border-subtle, var(--mt-color-border))",
          strong: "var(--mt-color-border-strong)",
          glass: "var(--mt-border-glass)",
        },
        link: {
          DEFAULT: "var(--mt-color-link)",
          hover: "var(--mt-color-link-hover)",
          active: "var(--mt-color-link-active)",
        },
        status: {
          success: "var(--mt-color-success)",
          warning: "var(--mt-color-warning)",
          error: "var(--mt-color-error)",
        },
      },
      boxShadow: {
        card: "var(--mt-shadow-card)",
        elevated: "var(--mt-shadow-elevated)",
        glow: "var(--mt-shadow-glow)",
      },
      backgroundImage: {
        "brand-gradient": "var(--mt-gradient-brand)",
        "hero-glow": "var(--mt-gradient-hero)",
      },
      borderRadius: {
        sm: "var(--mt-radius-sm)",
        control: "var(--mt-radius-control)",
        card: "var(--mt-radius-card)",
        feature: "var(--mt-radius-feature)",
        "soale-btn": "var(--mt-radius-soale-btn, 1.0625rem)",
        "soale-card": "var(--mt-radius-soale-card, 1.5rem)",
        "soale-chip": "var(--mt-radius-soale-chip, 0.875rem)",
      },
      spacing: {
        "section-sm": "var(--mt-section-py-sm)",
        section: "var(--mt-section-py)",
        "section-lg": "var(--mt-section-py-lg)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "system-ui", "-apple-system", "sans-serif"],
        display: [
          "var(--mt-font-heading, var(--font-sans))",
          "Inter",
          "system-ui",
          "sans-serif",
        ],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
