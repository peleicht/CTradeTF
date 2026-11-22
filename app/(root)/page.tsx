import { getCommonItems, getFeaturedItems } from "@/api/controllers/listings";
import { Button } from "@/components/ui/button";
import { BiLogoDiscordAlt } from "react-icons/bi";
import { RiArrowDropRightLine } from "react-icons/ri";
import FailedLoginBanner from "./FailedLoginBanner";
import HomeSearch from "./HomeSearch";
import "./styles.css";
import TextLink from "./components/TextLink";

export const revalidate = 20;

interface HomeSearchParams {
	authFailed?: string;
}

export default async function Home(props: { searchParams?: Promise<HomeSearchParams> }) {
	const searchParams = await props.searchParams;

	const [common_items, featured_items] = await Promise.all([getCommonItems(), getFeaturedItems()]);

	return (
		<div>
			<FailedLoginBanner show={Boolean(searchParams?.authFailed == "1")} />

			{/* top waves */}
			<div className="absolute top-0 right-0 left-0 -z-10 mt-15">
				<div className="from-primary-400 relative w-full overflow-clip bg-linear-to-b to-[#ffac7c] dark:to-[#5e3b31]">
					<div className="custom-shape-divider-top-1712393555 h-10 w-full overflow-clip md:h-10 lg:h-16">
						<svg data-name="Layer 1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 120" preserveAspectRatio="none">
							<path
								d="M0,0V46.29c47.79,22.2,103.59,32.17,158,28,70.36-5.37,136.33-33.31,206.8-37.5C438.64,32.43,512.34,53.67,583,72.05c69.27,18,138.3,24.88,209.4,13.08,36.15-6,69.85-17.84,104.45-29.34C989.49,25,1113-14.29,1200,52.47V0Z"
								opacity=".25"
								className="shape-fill"
							></path>
							<path
								d="M0,0V15.81C13,36.92,27.64,56.86,47.69,72.05,99.41,111.27,165,111,224.58,91.58c31.15-10.15,60.09-26.07,89.67-39.8,40.92-19,84.73-46,130.83-49.67,36.26-2.85,70.9,9.42,98.6,31.56,31.77,25.39,62.32,62,103.63,73,40.44,10.79,81.35-6.69,119.13-24.28s75.16-39,116.92-43.05c59.73-5.85,113.28,22.88,168.9,38.84,30.2,8.66,59,6.17,87.09-7.5,22.43-10.89,48-26.93,60.65-49.24V0Z"
								opacity=".5"
								className="shape-fill"
							></path>
							<path
								d="M0,0V5.63C149.93,59,314.09,71.32,475.83,42.57c43-7.64,84.23-20.12,127.61-26.46,59-8.63,112.48,12.24,165.56,35.4C827.93,77.22,886,95.24,951.2,90c86.53-7,172.46-45.71,248.8-84.81V0Z"
								className="shape-fill"
							></path>
						</svg>
					</div>

					{/* bg gradient height */}
					<div className="xs:h-96 h-120 sm:h-76" />
				</div>

				{/* Middle waves */}
				<div className="waves spacer z-10 -mt-2 w-full" />
			</div>

			<div className="flex w-full flex-col justify-center gap-4">
				{/* Hero Content */}
				<div className="mt-7 lg:mt-14">
					<TopInfoText />
				</div>
				{/* Search */}
				<div className="mt-8 sm:mt-14">
					<HomeSearch initial_items={common_items.concat(featured_items)} />
				</div>
				{/* Bottom text */}
				<div className="mt-16 w-full p-4">
					<SEOText />
				</div>

				<div className="mt-2 w-full p-4">
					<div className="flex w-full flex-col gap-2">
						<p className="text-2xl font-semibold">Crypto Payments</p>
						<p>
							CTrade has limited options for cryptocurrencie payments. If you want to pay with crypto, check out our friends over at{" "}
							<TextLink href="https://www.tf2keys.net">TF2Keys.net</TextLink>!
						</p>
						<InfoText text="TF2Keys.net is a trusted partner of CTrade and offers a wide range of cryptocurrencies for payments." />
						<InfoText
							text={
								<div className="flex w-full flex-row gap-1">
									<p>They specialize in buying and selling TF2 keys for the best prices on the market, so pay them a visit</p>
									<TextLink href="https://www.tf2keys.net" className="text-brand hover:underline">
										here
									</TextLink>
									<p>if you're looking to buy or sell keys!</p>
								</div>
							}
						/>
					</div>
				</div>
			</div>
		</div>
	);
}

function TopInfoText() {
	return (
		<div className="flex w-full flex-col gap-4 text-center">
			<h1 className="w-full text-center text-3xl font-semibold">CTrade - The Independent TF2 Shop</h1>

			<div className="flex w-full flex-row text-2xl">
				<div className="dark:text-foreground flex w-full flex-col gap-6 text-gray-800">
					<p>Instant Delivery</p>
					<p>Pay with Paypal, Card or Keys</p>
					<p>Zero Fees for Buyers - You pay only what you see</p>
				</div>
			</div>

			<div className="flew-row -mb-2 flex w-full flex-wrap items-center justify-center gap-2">
				<p className="text-xl font-semibold">Join our community on </p>
				<a href="https://discord.gg/U3qxnFXHa4" target="_blank">
					<Button className="from-primary-700 to-primary-500 dark:border-background-300 transform rounded-full bg-linear-to-tr text-white hover:scale-105 hover:opacity-90 dark:border-2">
						<BiLogoDiscordAlt className="text-xl" /> Discord
					</Button>
				</a>
			</div>
		</div>
	);
}

function SEOText() {
	return (
		<div className="flex w-full flex-col">
			<p className="text-2xl font-semibold">About us</p>
			<p className="text-md">
				Dive into the vibrant world of TF2 item trading with CTrade, your trusted digital webshop. We connect players around the world, empowering you to buy,
				sell, and trade a vast array of weapons, cosmetics, tools, and more.
			</p>
			<div className="mt-2 ml-1 flex flex-col gap-3">
				<InfoText
					text="Unbeatable Security: Safeguard your trades with our robust platform built on industry-leading security measures. Secure transactions
			ensure peace of mind for every exchange."
				/>
				<InfoText
					text="Zero Buyer Fees: Enjoy complete transparency with no hidden charges for buyers. You only pay the seller-listed price, making CTrade your wallet's
			best friend."
				/>
				<InfoText
					text="Service First Philosophy: Our dedication to your satisfaction is paramount. We offer unwavering support, clear communication, and a commitment to
			resolving any issues promptly and fairly."
				/>
				<InfoText
					text="Limitless Choice: Explore a treasure trove of TF2 items, from the popular and sought-after to the rare and unique. With regular additions and
			updates, you'll always find something new to spark your interest."
				/>
				<InfoText
					text="Thriving Community: Join our active and friendly Discord community to connect with fellow players, discuss strategies, share discoveries, and find
			the perfect trading partners."
				/>
			</div>
		</div>
	);
}
function InfoText({ text }: { text: string | React.ReactNode }) {
	return (
		<span className="flew-row flex">
			<RiArrowDropRightLine className="inline shrink-0 text-2xl" />
			{text}
		</span>
	);
}
