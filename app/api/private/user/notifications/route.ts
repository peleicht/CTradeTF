import { MAX_NOTIFICATIONS_RETURN } from "@/api/config";
import { handleAPIError } from "@/lib/server";
import { validateJWTUserless } from "@/lib/server/auth";
import Notification from "@/mongo/Notification";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	try {
		const user = await validateJWTUserless();

		const notifications = await Notification.getNotifications(user.steam_id, MAX_NOTIFICATIONS_RETURN);

		return NextResponse.json(notifications);
	} catch (err) {
		return handleAPIError(err, request);
	}
}

export async function POST(request: NextRequest) {
	try {
		const user = await validateJWTUserless();

		await Notification.setAllRead(user.steam_id);

		return NextResponse.json({ success: true });
	} catch (err) {
		return handleAPIError(err, request);
	}
}
