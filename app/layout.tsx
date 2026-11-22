import { Metadata } from "next";
import { Inter } from "next/font/google";
import { UserProvider } from "./(root)/components/Providers";
import { ThemeProvider } from "@/(root)/components/Providers/ThemeProvider";
import { domain } from "./lib/shared/util";
import VisitTracking from "./(root)/components/Tracking/VisitTracking";

export const metadata: Metadata = {
	title: {
		template: "%s - CTrade",
		default: "CTrade"
	},
	description: "The new marketplace to buy and sell TF2 items with ease. Enjoy low fees and great deals on CTrade.TF. Pay with Paypal, Card or Keys!",
	keywords: ["tf2", "team fortress 2", "trading", "items", "marketplace", "mannco", "scm"],
	creator: "Brom127",
	applicationName: "CTrade",
	category: "Shopping",
	openGraph: {
		title: "CTrade - Buy and sell TF2 items securely",
		description: "The new marketplace to buy and sell TF2 items with ease. Enjoy low fees and great deals on CTrade.TF. Pay with Paypal, Card or Keys!",
		url: domain(),
		locale: "en_US",
		type: "website",
		images: domain() + "/logo.jpg"
	},
	twitter: {
		card: "summary",
		description: "The new marketplace to buy and sell TF2 items with ease. Enjoy low fees and great deals on CTrade.TF. Pay with Paypal, Card or Keys!",
		images: domain() + "/logo.jpg"
	}
};

// alternatives: Nunito, Red_Hat_Display, Sarabun, Saira, geist
const inter = Inter({
	weight: ["400"],
	subsets: ["latin"],
	display: "swap",
	variable: "--font-sans"
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
	// suppress for theme modifier
	return (
		<html lang="en" className={`${inter.variable} antialiased`} suppressHydrationWarning data-scroll-behavior="smooth">
			<body>
				<ThemeProvider attribute="class" enableSystem>
					<VisitTracking />
					<UserProvider>{children}</UserProvider>
				</ThemeProvider>
			</body>
		</html>
	);
}
