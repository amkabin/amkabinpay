/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: '#061528',
        'navy-dark': '#041527',
        secondary: '#213B52',
        cyan: '#06CBF6',
        workspace: '#F4F8FB',
        success: '#10B981',
        failure: '#EF4444',
        pending: '#F59E0B',
      },
    },
  },
  plugins: [],
}
