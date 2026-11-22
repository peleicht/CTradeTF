import Banner from "./components/Banner";
import Footer from "./components/Footer";
import ThirdPartyScripts from "./components/ThirdPartyScripts";
import Header from "./components/Header/Header";
import Maintenance from "./components/Maintenance";
import { BannerProvider, CartProvider } from "./components/Providers";
import CartFromQuery from "./components/Tracking/CartFromQuery";
import { NotificationProvider } from "./components/Providers/NotificationProvider";
import { TooltipProvider } from "@/components/ui/tooltip";
import "../globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
	if (process.env.MAINTENANCE == "1") {
		return <Maintenance />;
	}

	return (
		<div>
			<Providers>
				<div className="flex min-h-screen flex-col justify-between">
					<div>
						<Header />
						<main>
							<div className="mx-auto max-w-[1980px] px-1 pt-4 pb-10 md:px-3">
								<Banner />

								{children}
							</div>
						</main>
					</div>

					<Footer />
				</div>
			</Providers>

			{process.env.NODE_ENV === "production" && <ThirdPartyScripts />}
		</div>
	);
}

function Providers({ children }: { children: React.ReactNode }) {
	return (
		<TooltipProvider>
			<CartProvider>
				<CartFromQuery />
				<BannerProvider>
					<NotificationProvider>{children}</NotificationProvider>
				</BannerProvider>
			</CartProvider>
		</TooltipProvider>
	);
}
