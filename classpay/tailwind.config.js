export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)', card: 'var(--card)', ink: 'var(--ink)', muted: 'var(--muted)',
        line: 'var(--line)', accent: 'var(--accent)', good: 'var(--good)', bad: 'var(--bad)',
      },
      fontFamily: { sans: ['"Inter Variable"', 'Inter', '-apple-system', 'system-ui', 'sans-serif'] },
    },
  },
}
