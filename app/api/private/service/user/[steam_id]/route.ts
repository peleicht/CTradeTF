import { getUserInfo } from "@/api/controllers/users";
import { botAuth } from "@/lib/server/auth";
import { handleAPIError, makeAPIError } from "@/lib/server/index";
import MongoItem from "@/mongo/MongoItem";
import { BotPersonalUserInfo, PersonalUserInfo } from "@/types";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest, props: { params: Promise<{ steam_id: string }> }): Promise<NextResponse> {
	const params = await props.params;

	try {
		await botAuth(request);

		const steam_id = params.steam_id;

		const [info, user_item_amount] = await Promise.all([getUserInfo(steam_id, true), MongoItem.countDocuments({ steam_id })]);
		if (!info) return makeAPIError("User not found", 404);

		const p_info = info as PersonalUserInfo;
		const full_info: BotPersonalUserInfo = { ...p_info, remaining_space: p_info.shelf_space - user_item_amount };

		return NextResponse.json(full_info);
	} catch (err) {
		return handleAPIError(err, request);
	}
}
