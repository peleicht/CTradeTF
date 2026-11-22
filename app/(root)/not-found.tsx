import TextLink from "./components/TextLink";

export default function NotFound() {
	return (
		<div>
			<h1>Not Found</h1>
			<p>Could not find requested resource</p>
			<TextLink href="/">Return Home</TextLink>
		</div>
	);
}
