/** @type {import('tailwindcss').Config} */
module.exports = {
  // NOTE: Update this to include the paths to all of your component files.
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  // La app cambia el tema con su propio hook (useTheme), no con clases dark:.
  // En modo "media" NativeWind tira un error en la web de desarrollo al cargar el CSS.
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["Outfit_400Regular"],
      },
    },
  },
  plugins: [],
}
