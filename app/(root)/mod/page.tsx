import { MAX_TICKETS_RETURN, RETURN_LOGS_COUNT, RETURN_USER_COUNT } from "@/api/config";
import { redirectServerToLogin } from "@/lib/client";
import { validateJWTSC } from "@/lib/server/auth";
import { checkPermissions } from "@/lib/shared/user";
import SupportTicket from "@/mongo/SupportTicket";
import ERoles from "@/types/enums/ERoles";
import ETicketState from "@/types/enums/ETicketState";
import { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ModeratorTabs from "./ModeratorTabs";
import User from "@/mongo/User";
import Sale from "@/mongo/Sale";
import Logs from "@/mongo/Logs";
import MongoConfig from "@/mongo/MongoConfig";
import ELogLevel from "@/types/enums/ELogLevel";

export const maxDuration = 180;
export const metadata: Metadata = {
	title: "Mod Dashboard"
};

export default async function ModeratorPanel() {
	const user = await validateJWTSC();
	if (!user) {
		if ((await cookies()).has("jwt")) redirectServerToLogin("/mod");
		redirect("/");
	}
	if (!checkPermissions(user, [ERoles.MODERATOR])) redirect("/");

	const [tickets, reviews, users, logs, last_viewed] = await Promise.all([
		SupportTicket.getStateSupportTickets(ETicketState.OPEN, 0, MAX_TICKETS_RETURN),
		Sale.getReviewSales(),
		User.find().sort({ createdAt: -1 }).limit(RETURN_USER_COUNT).lean(),
		Logs.getRecentLogs(0, RETURN_LOGS_COUNT, undefined, undefined, [ELogLevel.ERROR, ELogLevel.WARN, ELogLevel.INFO]),
		MongoConfig.getConfig<number>("logs_last_viewed")
	]);

	users.map(user => {
		// @ts-ignore
		delete user._id;
	});
	reviews.map(review => {
		delete review._id;
		// @ts-ignore
		delete review.buyer._id;
	});

	return <ModeratorTabs tickets={tickets} reviews={reviews} users={users} logs={logs} logs_last_viewed={last_viewed} />;
}
