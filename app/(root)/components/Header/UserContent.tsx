"use client";

import { getCartItemCount, logout } from "@/lib/client";
import { formatCentsToDollar } from "@/lib/shared/util";
import { PersonalUserInfo } from "@/types";
import ERoles from "@/types/enums/ERoles";
import { Button } from "@/components/ui/button";
import { NavbarContent, NavbarItem } from "@/components/ui/navbar";
import { NotificationBadge } from "@/components/ui/notification-badge";
import { useClientTheme } from "../hooks/useClientTheme";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FaLightbulb, FaRegLightbulb, FaSteam } from "react-icons/fa6";
import { RiShoppingCartLine } from "react-icons/ri";
import { useBannerContext, useCartContext } from "../Providers";
import { useUserContext } from "../Providers/UserProvider";
import UserDropdown from "./UserDropdown";

export default function UserContent({ jwt, jwt_user }: { jwt?: string; jwt_user?: PersonalUserInfo }) {
	let { user, removeUser } = useUserContext();
	const { clearBanners } = useBannerContext();
	const { theme: client_theme, toggleTheme } = useClientTheme();

	if (!user && jwt_user) user = jwt_user;

	const pathname = usePathname();
	const searchParams = useSearchParams();
	const search = searchParams.toString();

	const [login_url, setLoginURL] = useState("");
	const [balance, setBalance] = useState<number | undefined>();

	const [sell_url, setSellURL] = useState("/sell");
	useEffect(() => {
		setBalance(user?.balance || 0);
	}, [user]);
	useEffect(() => {
		if ((jwt && !jwt_user) || (user && !jwt_user)) {
			logout(removeUser, clearBanners);
		}
	}, [jwt, jwt_user, user]);
	useEffect(() => {
		if (!user) {
			const currentURL = pathname + (search ? `?${search}` : "");
			const redirect_segment = currentURL && pathname != "/" ? `?redirectTo=${encodeURIComponent(currentURL)}` : "";
			setLoginURL(`/api/private/user/auth${redirect_segment}`);
		}
	}, [user, pathname, search]);
	useEffect(() => {
		if (user?.roles?.includes(ERoles.SELLER)) {
			setSellURL("/dashboard");
		}
	}, [user]);

	if (!user) {
		return (
			<NavbarContent className="max-w-fit">
				<NavbarItem className="hidden md:block">
					<Link href={sell_url} className="hover:text-secondary-foreground/80 transition-colors">
						Sell
					</Link>
				</NavbarItem>
				<NavbarItem>
					<Button variant="ghost" size="icon" className="" onClick={toggleTheme}>
						{client_theme == "dark" ? <FaLightbulb className="size-5" /> : <FaRegLightbulb className="size-5" />}
					</Button>
				</NavbarItem>
				<NavbarItem>
					<a href={login_url}>
						<Image src="/steam_login_button.png" width={180} height={35} alt="Steam Login" className="xs:block hidden" />
						<Button variant="ghost" size="icon" className="xs:hidden text-secondary-foreground">
							<FaSteam size={30} className="block md:hidden" />
						</Button>
					</a>
				</NavbarItem>
			</NavbarContent>
		);
	}

	return (
		<NavbarContent className="max-w-fit">
			<NavbarItem className="hidden sm:mr-4 sm:block">
				<Link href="/search" className="hover:text-secondary-foreground/80 transition-colors">
					Browse
				</Link>
			</NavbarItem>
			<NavbarItem className="hidden md:mr-2 md:block">
				<Link href={sell_url} className="hover:text-secondary-foreground/80 transition-colors">
					Sell
				</Link>
			</NavbarItem>
			<NavbarItem className="mr-2 hidden min-w-14 text-right sm:block">
				<Link href="/fund" className="hover:text-secondary-foreground/80 transition-colors">
					{balance ? formatCentsToDollar(balance, false) : "Add Funds"}
				</Link>
			</NavbarItem>
			<NavbarItem className="xs:block hidden sm:mr-2">
				<Link href="/cart" className="hover:text-secondary-foreground/80 transition-colors">
					<Cart />
				</Link>
			</NavbarItem>

			<UserDropdown img={user.avatar_small} />
		</NavbarContent>
	);
}

function Cart() {
	const { cart } = useCartContext();
	const [item_amount, setItemAmount] = useState(getCartItemCount(cart));

	const [isClient, setClient] = useState(false);
	useEffect(() => {
		setClient(true);
	}, []);
	useEffect(() => {
		setItemAmount(getCartItemCount(cart));
	}, [cart]);

	if (!isClient) {
		return <RiShoppingCartLine className="text-3xl" />;
	}

	return (
		<NotificationBadge content={item_amount} variant={item_amount > 0 ? "warning" : "secondary"} badgeClassName="dark:border-background">
			<RiShoppingCartLine className="text-3xl" />
		</NotificationBadge>
	);
}
