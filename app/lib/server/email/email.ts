import nodemailer from "nodemailer";
import { makePurchaseConfirmation, makeSellerRegistration, makeUpdateEmail } from "./templates";
import { ISale } from "@/types";

const transporter = nodemailer.createTransport({
	host: "smtps.udag.de",
	port: 465,
	secure: true,
	auth: {
		user: process.env.EMAIL_USER,
		pass: process.env.EMAIL_PASS
	}
});

export async function sendSellerRegistrationEmail(email: string, username: string, token?: string) {
	if (!token) token = makeToken();
	const content = await makeSellerRegistration(username, token);

	const success = await sendEmail(email, "Confirm your Seller Registration", content);
	if (success) return token;
}

export async function sendEmailUpdateEmail(email: string, username: string) {
	const token = makeToken();
	const content = await makeUpdateEmail(username, token);

	const success = await sendEmail(email, "Confirm your Email", content);
	if (success) return token;
}

export async function sendPurchaseConfirmationEmail(email: string, username: string, order: ISale) {
	const token = makeToken();
	const content = await makePurchaseConfirmation(username, token, order);

	const success = await sendEmail(email, "Confirm your Purchase", content);
	if (success) return token;
}

async function sendEmail(email_address: string, title: string, content: string) {
	const info = await transporter.sendMail({
		from: '"CTrade" <noreply@ctrade.tf>',
		to: email_address,
		subject: title,
		html: content,
		text: htmlToPlainText(content)
	});

	return info.rejected.length == 0;
}

export function makeToken() {
	return Math.random().toString(36).substring(2, 15);
}

export function htmlToPlainText(html: string) {
	// remove header
	const withoutStyleTags = html.replace(/<head[^>]*>[\s\S]*?<\/head>/gi, "");

	return withoutStyleTags
		.replace(/<[^>]*>?/gm, "\n") // remove html tags
		.replace(/\n{3,}/gm, "\n") // remove duplicate newlines
		.replace(/&#x27;/g, "'") // replace html entities
		.replace(/&amp;/g, "&")
		.trim();
}
