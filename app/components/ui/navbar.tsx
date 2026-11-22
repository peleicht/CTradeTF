import * as React from "react";
import { cn } from "@/lib/utils";

function Navbar({ className, ...props }: React.ComponentProps<"header">) {
	return <header className={cn("flex w-full min-w-0 items-center gap-3 border-b px-3 py-2 sm:px-4", className)} {...props} />;
}

function NavbarBrand({ className, ...props }: React.ComponentProps<"div">) {
	return <div className={cn("flex shrink-0 items-center", className)} {...props} />;
}

function NavbarContent({ className, ...props }: React.ComponentProps<"div">) {
	return <div className={cn("flex min-w-0 items-center gap-3", className)} {...props} />;
}

function NavbarItem({ className, ...props }: React.ComponentProps<"div">) {
	return <div className={cn("flex min-w-0 items-center", className)} {...props} />;
}

export { Navbar, NavbarBrand, NavbarContent, NavbarItem };
