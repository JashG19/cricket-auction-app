/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        primary: "#1a3a52",
        secondary: "#ffc107",
        accent: "#2c5aa0",
        darkBg: "#0F1419",
        navy: "#0a1220",
        ink: "#0f2233",
        lightBg: "#f8f9fa",
        text: "#1a1a1a",
        textLight: "#6b7280",
        border: "#e5e7eb",
        success: "#10b981",
        danger: "#ef4444",
        warning: "#f59e0b",
        // Round 4 viewer theme: ivory and greys, gold is the only accent
        bb: {
          bg: "#07090F",
          surf: "#0F131C",
          surf2: "#161B26",
          line: "rgba(255,255,255,0.07)",
          txt: "#F5F3EE",
          muted: "#A7AEBB",
          faint: "#7E8796",
          gold: "#F2B630",
          goldl: "#FFE3A1",
          ink: "#1A1300",
          live: "#3DDC84",
          unsold: "#FF6B7A",
        },
      },
      fontFamily: {
        sans: ["Inter Variable", "Inter", "system-ui", "Avenir", "Helvetica", "Arial", "sans-serif"],
        // Viewer pages: Plus Jakarta Sans for text, Unbounded for numbers
        jakarta: ["Plus Jakarta Sans Variable", "Plus Jakarta Sans", "system-ui", "sans-serif"],
        num: ["Unbounded Variable", "Unbounded", "system-ui", "sans-serif"],
      },
      animation: {
        "pulse-bid": "pulse-bid 0.6s ease-in-out",
        "fade-in-up": "fadeInUp 0.4s ease-out",
        "count-up": "countUp 0.3s ease-out",
      },
      keyframes: {
        "pulse-bid": {
          "0%, 100%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.05)" },
        },
        fadeInUp: {
          "0%": { opacity: "0", transform: "translateY(16px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        countUp: {
          "0%": { transform: "translateY(8px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};
