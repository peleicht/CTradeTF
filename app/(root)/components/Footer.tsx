import Link from "next/link";

export default function Footer() {
	return (
		<footer className="flex w-full items-center justify-center bg-primary p-4 text-primary-foreground md:p-6">
			<div className="flex w-full flex-row justify-start">
				<div className="flex flex-wrap gap-2 text-primary-foreground/90">
					<p className="whitespace-nowrap">&copy; {new Date().getFullYear()}</p>
					<p>CTrade</p>
				</div>
			</div>

			<nav className="flex flex-col items-center gap-4 text-sm font-semibold uppercase tracking-wide sm:flex-row">
				<Link className="text-primary-foreground/80 transition-colors hover:text-primary-foreground" href="/terms">
					Terms
				</Link>
				<Link className="text-primary-foreground/80 transition-colors hover:text-primary-foreground" href="/privacy">
					Privacy
				</Link>
				<Link className="text-primary-foreground/80 transition-colors hover:text-primary-foreground" href="/imprint">
					Imprint
				</Link>
				<Link className="text-primary-foreground/80 transition-colors hover:text-primary-foreground" href="/support">
					Contact
				</Link>
				<Link className="text-primary-foreground/80 transition-colors hover:text-primary-foreground" href="https://discord.gg/U3qxnFXHa4">
					Discord
				</Link>
			</nav>
		</footer>
	);
}
