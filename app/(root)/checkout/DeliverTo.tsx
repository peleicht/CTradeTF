"use client";

import { hasRole } from "@/lib/shared/user";
import { domain } from "@/lib/shared/util";
import ERoles from "@/types/enums/ERoles";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import Link from "next/link";
import { memo } from "react";
import { useUserContext } from "../components/Providers";
import UserAvatar from "../components/UserAvatar";
import TextInput from "../components/TextInput";

export default function DeliverTo(props: { initial_auto_withdraw: boolean; onAutoWithdrawChange: (auto_withdraw: boolean) => void }) {
	const { user } = useUserContext();

	return (
		<div>
			<div>
				<Accordion type="single" collapsible defaultValue={undefined}>
					<AccordionItem value={user?.steam_id ?? "deliver-to"}>
						<AccordionTrigger className="items-center gap-3">
							<UserAvatar src={user?.avatar_small} width={40} />
							<span>{user?.username}</span>
						</AccordionTrigger>
						<AccordionContent>
							<div className="flex flex-row flex-wrap gap-4 md:flex-nowrap">
								<TextInput label="Trade URL" disabled value={user?.trade_url} className="w-full max-w-full" />
								<Link href={domain() + "/settings#site-settings"} target="_blank" scroll={false} className="mt-auto">
									<Button className="w-full md:w-auto">Change</Button>
								</Link>
							</div>
						</AccordionContent>
					</AccordionItem>
				</Accordion>
			</div>

			{hasRole(user, ERoles.SELLER) && (
				<div className="flex items-center gap-2 hover:cursor-pointer">
					<Switch id="auto-withdraw" defaultChecked={props.initial_auto_withdraw} onCheckedChange={checked => props.onAutoWithdrawChange(checked === true)} />
					<Label htmlFor="auto-withdraw">Immediately withdraw items after purchase</Label>
				</div>
			)}
		</div>
	);
}

memo(DeliverTo);
