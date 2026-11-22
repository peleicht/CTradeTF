"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { isMobile } from "@/lib/client";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { IoReturnUpForwardOutline } from "react-icons/io5";
import { MdOutlineEventRepeat } from "react-icons/md";
import AutomaticForm from "./AutomaticForm";
import CryptoForm from "./CryptoForm";
import PaypalForm from "./PaypalForm";

export default function PayoutModal() {
	const [open, setOpen] = useState(false);
	const [is_mobile, setIsMobile] = useState(true);

	useEffect(() => {
		setIsMobile(isMobile());
	}, []);

	return (
		<div>
			<Tooltip>
				<TooltipTrigger asChild>
					<Button variant="ghost" size="icon-lg" onClick={() => setOpen(true)}>
						<IoReturnUpForwardOutline className="text-brand size-6" />
					</Button>
				</TooltipTrigger>
				<TooltipContent>Payout</TooltipContent>
			</Tooltip>
			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
					<DialogHeader>
						<DialogTitle className="text-lg font-semibold">Create a Payout</DialogTitle>
					</DialogHeader>
					<Tabs defaultValue="paypal" orientation={!is_mobile ? "vertical" : "horizontal"}>
						<TabsList>
							<TabsTrigger value="paypal" className="md:min-w-44">
								Paypal
							</TabsTrigger>
							<TabsTrigger value="crypto" className="md:min-w-44">
								Crypto
							</TabsTrigger>
							<TabsTrigger value="automatic" className="md:min-w-44">
								<span className="flex flex-row items-center gap-2">
									Automatic <MdOutlineEventRepeat className="text-lg" />
								</span>
							</TabsTrigger>
						</TabsList>
						<TabsContent value="paypal" className="w-full">
							<PaypalForm onClose={() => setOpen(false)} />
						</TabsContent>
						<TabsContent value="crypto" className="w-full">
							<CryptoForm onClose={() => setOpen(false)} />
						</TabsContent>
						<TabsContent value="automatic" className="w-full">
							<AutomaticForm onClose={() => setOpen(false)} />
						</TabsContent>
					</Tabs>
				</DialogContent>
			</Dialog>
		</div>
	);
}
