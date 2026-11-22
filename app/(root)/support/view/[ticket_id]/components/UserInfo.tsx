"use client";

import UserAvatar from "@/(root)/components/UserAvatar";
import UserInfoBox from "@/(root)/mod/components/UserInfoBox";
import { IUser } from "@/types";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Card, CardContent } from "@/components/ui/card";

export default function UserInfo({ user }: { user?: IUser }) {
	if (!user) return null;

	return (
		<Card className="mt-2 w-full p-0">
			<CardContent>
				<Accordion type="single" collapsible>
					<AccordionItem value={user.steam_id}>
						<AccordionTrigger className="items-center gap-2">
							<UserAvatar src={user.avatar_small} width={40} />
							{user.username}
						</AccordionTrigger>
						<AccordionContent>
							<UserInfoBox user={user} show_referral_code show_referred_by />
						</AccordionContent>
					</AccordionItem>
				</Accordion>
			</CardContent>
		</Card>
	);
}
