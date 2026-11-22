import Logo from "@/../public/logo.png";
import { validateJWTUserlessSC } from "@/lib/server/auth";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import SearchBar from "./SearchBar";
import UserContent from "./UserContent";
import { Navbar, NavbarBrand, NavbarContent, NavbarItem } from "@/components/ui/navbar";

export default async function Header() {
	const c = await cookies();
	const jwt = c.get("jwt")?.value;
	const user = await validateJWTUserlessSC();

	return (
		<Navbar className="border-primary-foreground/20 bg-primary/95 text-secondary-foreground z-999 h-[60px]">
			<div className="mx-auto flex h-full w-full max-w-[1980px] min-w-0 items-center gap-3 px-1 md:px-3">
				<NavbarBrand className="shrink-0 xl:min-w-0 xl:flex-1 xl:basis-0">
					<Link href="/" className="flex flex-row gap-1">
						<Image src={Logo} alt="Logo" width={40} height={40} priority className="sm:hidden" />
						<svg width="132" height="36" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" className="hidden self-center sm:block">
							<g transform="translate(0,-4) scale(1.6,1.6)" fill="white">
								<path d="M10.76 16.58 l0 3.08 c-1.24 0.34 -2.48 0.48 -3.76 0.48 c-3.76 0 -6.28 -2.58 -6.28 -6.24 c0 -3.76 2.62 -6.24 6.26 -6.24 c1.26 0 2.58 0.1 3.78 0.48 l0 3.08 c-0.98 -0.48 -2.52 -0.66 -3.6 -0.66 c-2.44 0 -3.44 1 -3.44 3.32 c0 2.46 1.18 3.36 3.46 3.36 c1.02 0 2.68 -0.16 3.58 -0.66 z M13.373999999999999 7.76 l10.2 0 l0 2.78 l-3.6 0 l0 9.46 l-3 0 l0 -9.46 l-3.6 0 l0 -2.78 z M29.728 10.58 l0 2.92 l2.8 0 c0.92 0 1.46 -0.54 1.46 -1.46 s-0.54 -1.46 -1.46 -1.46 l-2.8 0 z M34.268 15.48 c0.56 0.76 1.12 1.52 1.7 2.26 c0.56 0.74 1.12 1.5 1.68 2.26 l-3.66 0 c-0.72 -0.96 -1.42 -1.92 -2.12 -2.88 c-0.7 -0.94 -1.42 -1.9 -2.14 -2.86 l0 5.74 l-3 0 l0 -12.24 l5.8 0 c2.28 0 4.22 1.74 4.22 4.04 c0 1.62 -1 3.04 -2.48 3.68 z M48.082 17.52 l-4.5 0 l-0.88 2.48 l-3.26 0 l4.9 -12.24 l3 0 l4.9 12.24 l-3.28 0 z M44.562000000000005 14.74 l2.54 0 l-1.26 -3.56 z M59.356 20 l-4.3 0 l0 -12.24 l4.3 0 c3.74 0 6.3 2.44 6.3 6.12 c0 3.78 -2.7 6.12 -6.3 6.12 z M58.056000000000004 10.54 l0 6.68 l1.3 0 c2.12 0 3.3 -1.34 3.3 -3.34 c0 -0.46 -0.06 -0.88 -0.18 -1.3 c-0.52 -1.46 -1.66 -2.04 -3.12 -2.04 l-1.3 0 z M69.11 7.76 l9.1 0 l0 2.78 l-6.1 0 l0 1.96 l4.9 0 l0 2.78 l-4.9 0 l0 1.94 l6.1 0 l0 2.78 l-9.1 0 l0 -12.24 z"></path>
							</g>
						</svg>
					</Link>
				</NavbarBrand>

				<NavbarContent className="min-w-0 flex-2 justify-center px-1 sm:px-2 xl:basis-0">
					<NavbarItem className="w-full max-w-4xl min-w-0">
						<SearchBar />
					</NavbarItem>
				</NavbarContent>

				<div className="flex shrink-0 justify-end xl:min-w-0 xl:flex-1 xl:basis-0">
					<UserContent jwt={jwt} jwt_user={user} />
				</div>
			</div>
		</Navbar>
	);
}
