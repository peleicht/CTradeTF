import PDFMake from "pdfmake";

const fonts_dir = process.cwd() + "/app/resources/fonts";
const fonts = {
	Inter: {
		normal: process.cwd() + "/app/resources/fonts/Inter_18pt-Medium.ttf",
		bold: process.cwd() + "/app/resources/fonts/Inter_18pt-SemiBold.ttf"
	}
};

let fonts_loaded = false;

export function loadFontsIfNotLoaded() {
	if (fonts_loaded) return;

	PDFMake.addFonts(fonts);
	fonts_loaded = true;

	PDFMake.setUrlAccessPolicy(() => false);
	PDFMake.setLocalAccessPolicy(path => {
		const normalized = path.replace(/\\/g, "/");
		return normalized.startsWith(fonts_dir.replace(/\\/g, "/"));
	});
}
