"use client";

import { formatCentsToDollar } from "@/lib/shared/util";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { useUserContext } from "../components/Providers";
import TextLink from "../components/TextLink";

export default function BottomCheckout(props: {
	payment_method: string;
	balance_first: boolean;
	total_price: number;
	total_keys: number;
	agreed_to_tos: boolean;
	setAgreedToTos: (agreed_to_tos: boolean) => void;
	key_request_loading: boolean;
	is_loading: boolean;
	onComplete: () => void;
}) {
	const { user } = useUserContext();

	return (
		<div className="mt-3 flex w-full flex-row flex-wrap justify-between gap-y-2 md:flex-nowrap">
			<div className="flex w-full flex-col items-center justify-center gap-2 md:w-min md:justify-normal">
				<Button
					className="rounded-4xl px-8 py-6 text-lg"
					size="lg"
					disabled={props.total_price == 0 || !props.agreed_to_tos || props.is_loading}
					onClick={props.onComplete}
				>
					{props.is_loading ? <Spinner data-icon="inline-start" /> : undefined}
					Complete Order and Pay
				</Button>
				<p className="text-muted-foreground text-center text-sm">{redirectText()}</p>
			</div>

			<div className="flex w-full flex-col justify-between gap-2 overflow-hidden text-center text-lg md:w-fit md:text-right">
				<p className={props.total_price == 0 && props.total_keys == 0 ? "invisible" : ""}>
					Total: {displayKeyValues() ? props.total_keys + " Key" + (props.total_keys != 1 ? "s" : "") : formatCentsToDollar(props.total_price)}
				</p>

				<div className="flex flex-row items-center gap-2">
					<Checkbox id="checkout-tos" checked={props.agreed_to_tos} onCheckedChange={checked => props.setAgreedToTos(checked === true)} />
					<p className="text-muted-foreground cursor-pointer text-left text-base">
						<span onClick={() => props.setAgreedToTos(!props.agreed_to_tos)}>I agree to CTrade&apos;s </span>
						<TextLink href="/terms" target="_blank">
							Terms of Service
						</TextLink>{" "}
						<span onClick={() => props.setAgreedToTos(!props.agreed_to_tos)}>and </span>
						<TextLink href="/privacy" target="_blank">
							Privacy Policy.
						</TextLink>
					</p>
				</div>
			</div>
		</div>
	);

	function displayKeyValues() {
		return props.payment_method == "keys" && !props.key_request_loading && props.total_keys != 0;
	}

	function redirectText() {
		if (props.payment_method == "balance" || (props.balance_first && user && user.balance >= props.total_price)) return;

		switch (props.payment_method) {
			case "paypal":
				return "You will be redirected to PayPal.";
			case "card":
			case "afterpay":
			case "cashapp":
				return "You will be redirected to Stripe.";
			case "crypto":
				return "You will be redirected to Uniwire. Please pay within 30 minutes.";
			case "keys":
				return "You will be sent a trade offer via Steam.";
		}
	}
}
