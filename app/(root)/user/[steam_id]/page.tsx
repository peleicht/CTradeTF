import { makeFetch } from "@/lib/client/requests";
import { UserInfo } from "@/types";
import AllListings from "./AllListings";
import { Metadata } from "next";
import ERoles from "@/types/enums/ERoles";
import { hasRole } from "@/lib/shared/user";
import { validateJWTUserlessSC } from "@/lib/server/auth";

async function getUserInfo(steam_id: string) {
	return await makeFetch<UserInfo>(`/api/private/user/${steam_id}`, { next: { revalidate: 60 } });
}

export async function generateMetadata(props: { params: Promise<{ steam_id: string }> }): Promise<Metadata> {
	const params = await props.params;
	const user = await getUserInfo(params.steam_id);
	if (!user || !hasRole(user, ERoles.SELLER)) return { title: "User not found" };

	return {
		title: (user.display_name || user.username) + "'s Shop",
		description: "View " + (user.display_name || user.username) + "'s shop on CTrade."
	};
}

export default async function Dashboard(props: { params: Promise<{ steam_id: string }> }) {
	const params = await props.params;
	const user = await getUserInfo(params.steam_id);
	if (!user) return <p>Could not find user.</p>;

	const accessing_user = await validateJWTUserlessSC();
	if (!hasRole(user, ERoles.SELLER) && !hasRole(accessing_user, ERoles.MODERATOR) && accessing_user?.steam_id != user.steam_id) return <p>Could not find user.</p>;

	return (
		<div className="overflow-hidden pt-5">
			<div className="mb-3 text-3xl">{(user.display_name || user.username) + "'s Shop"}</div>

			<AllListings steam_id={user.steam_id} />
		</div>
	);
}
