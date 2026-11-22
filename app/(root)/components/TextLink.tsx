import Link, { LinkProps } from "next/link";

interface TextLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof LinkProps>, LinkProps {
	children?: React.ReactNode; // Define the type for children
	className?: string;
}

export default function TextLink({ children, href, ...props }: TextLinkProps) {
	return (
		<Link href={href} {...props} className="no-underline!">
			<span className={"text-brand hover:underline" + (props.className ? " " + props.className : "")}>{children || href.toString()}</span>
		</Link>
	);
}
