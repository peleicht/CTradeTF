const quality_ids = [0, 1, 3, 5, 6, 7, 8, 9, 11, 13, 14, 15];

/** @type {import('tailwindcss').Config} */
module.exports = {
	content: ["./app/**/*.{js,ts,jsx,tsx,mdx}"],
	theme: {
		extend: {
			colors: {
				transparent: "transparent",
				current: "currentColor",
				"quality-0": {
				200: "#d6d6d6",
				DEFAULT: "#B2B2B2"
			},
			"quality-1": {
				200: "#7cbe89",
				DEFAULT: "#4D7455"
			},
			"quality-3": {
				200: "#aec7f1",
				400: "#7196d6",
				DEFAULT: "#476291"
			},
			"quality-5": {
				200: "#c36eff",
				DEFAULT: "#8650AC"
			},
			"quality-6": {
				700: "#f0cc00",
				DEFAULT: "#FFD700"
			},
			"quality-7": { DEFAULT: "#70B04A" },
			"quality-8": { DEFAULT: "#A50F79" },
			"quality-9": { DEFAULT: "#70B04A" },
			"quality-11": {
				400: "#e97638",
				DEFAULT: "#CF6A32"
			},
			"quality-13": { DEFAULT: "#38F3AB" },
			"quality-14": {
				400: "#eb2828",
				DEFAULT: "#AA0000"
			},
			"quality-15": {
				700: "#444444",
				DEFAULT: "#FAFAFA"
			},
			"grade-0": {
				DEFAULT: "#B0C3D9"
			},
			"grade-1": {
				DEFAULT: "#5E98D9"
			},
			"grade-2": {
				DEFAULT: "#4B69FF"
			},
			"grade-3": {
				DEFAULT: "#8847FF"
			},
			"grade-4": {
				DEFAULT: "#D32CE6"
			},
				"grade-5": {
					DEFAULT: "#EB4B4B"
				}
			},
			margin: {
				cards: "-1rem"
			},
			padding: {
				cards: "1rem"
			}
		},
		screens: {
			xs: "360px",
			sm: "640px",
			md: "768px",
			lg: "1024px",
			xl: "1280px",
			xxl: "1536px"
		}
	},
	options: {},
	darkMode: "class",
	plugins: []
};
