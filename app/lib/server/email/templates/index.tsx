import { ISale } from "@/types";
import PurchaseConfirmation from "./PurchaseConfirmation";
import SellerRegistration from "./SellerRegistration";
import UpdateEmail from "./UpdateEmail";

let ReactDOMServer: typeof import("react-dom/server");

export async function makeSellerRegistration(username: string, token: string) {
	await loadServer();

	const html = <SellerRegistration username={username} token={token} />;
	return ReactDOMServer.renderToStaticMarkup(html);
}

export async function makeUpdateEmail(username: string, token: string) {
	await loadServer();

	const html = <UpdateEmail username={username} token={token} />;
	return ReactDOMServer.renderToStaticMarkup(html);
}

export async function makePurchaseConfirmation(name: string, token: string, order: ISale) {
	await loadServer();

	const html = <PurchaseConfirmation name={name} token={token} order={order} />;
	return ReactDOMServer.renderToStaticMarkup(html);
}

/**
 * Load the server side react-dom/server module. Has to be done async because it's not used in the client (next.js will throw an error).
 */
async function loadServer() {
	if (!ReactDOMServer) ReactDOMServer = (await import("react-dom/server")).default;
}
