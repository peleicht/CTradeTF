"use client";

import { REFERRAL_TIME } from "@/api/config";
import { getCartItemCount, getCartTotalPrice, showNotification, showNotificationError } from "@/lib/client";
import { makeFetch } from "@/lib/client/requests";
import { formatCentsToDollar, waitFor } from "@/lib/shared/util";
import { Cart, CartGenericItem, CryptoType, DiscountCodeResult, PaymentMethod, ReferralInfo } from "@/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useEffect, useRef, useState } from "react";
import { BsCashStack } from "react-icons/bs";
import { FaBitcoin, FaRegCreditCard } from "react-icons/fa6";
import { GrPaypal } from "react-icons/gr";
import { MdOutlineVpnKey } from "react-icons/md";
import { SiCashapp, SiKlarna } from "react-icons/si";
import { useCartContext, useUserContext } from "../components/Providers";
import TextInput from "../components/TextInput";
import { applyCheckoutCode, completeCheckout, getKeyPaymentInfo } from "./actions";
import BottomCheckout from "./BottomCheckout";
import DeliverTo from "./DeliverTo";
import PaymentMethods from "./PaymentMethods";
import ReceiveItems from "./ReceiveItems";
import { isRedirectError } from "next/dist/client/components/redirect-error";

export interface PaymentMethodDisplay {
	text: string;
	icon: React.ReactNode;
	value: PaymentMethod;
}
export const payment_methods: PaymentMethodDisplay[] = [
	{
		text: "Balance",
		icon: <BsCashStack className="text-xl" />,
		value: "balance"
	},
	{
		text: "Card",
		icon: <FaRegCreditCard className="text-xl" />,
		value: "card"
	},
	{
		text: "Paypal",
		icon: <GrPaypal className="text-xl" />,
		value: "paypal"
	},
	{
		text: "CashApp",
		icon: <SiCashapp className="text-xl" />,
		value: "cashapp"
	},
	{
		text: "Afterpay",
		icon: <SiKlarna className="text-xl" />,
		value: "afterpay"
	},
	{
		text: "Crypto",
		icon: <FaBitcoin className="text-xl" />,
		value: "crypto"
	},
	{
		text: "Keys",
		icon: <MdOutlineVpnKey className="text-xl" />,
		value: "keys"
	}
];

export default function CheckoutBox({ item, not_found_item = false }: { item?: CartGenericItem; not_found_item?: boolean }) {
	const { checkout_items, setCheckoutItems } = useCartContext();
	const { user } = useUserContext();

	const [is_client, setIsClient] = useState(false);

	const [total_items, setTotalItems] = useState(0);
	const [total_price, setTotalPrice] = useState(0);

	const [agreed_to_tos, setAgreedToTos] = useState(true);

	const [key_request_loading, setKeyRequestLoading] = useState(false);
	const [balance_payment, setBalancePayment] = useState(0);
	const [total_keys, setTotalKeys] = useState(0);

	const [checkout_code, setCheckoutCode] = useState("");
	const [applied_codes, setAppliedCodes] = useState<DiscountCodeResult[]>([]);
	const [referred_by, setReferredBy] = useState<string>();
	const [apply_code_loading, setApplyCodeLoading] = useState(false);

	const [payment_method, setPaymentMethod] = useState<PaymentMethod>("balance");
	const [crypto_type, setCryptoType] = useState<CryptoType | undefined>(undefined);
	const balance_first = useRef(true);
	const auto_withdraw = useRef(true);

	const [complete_clicked, setCompleteClicked] = useState(false);

	const [indempotency_key, setIndempotencyKey] = useState(Date.now());

	useEffect(() => {
		setIsClient(true);

		if (item && !cartOnlyHasItem(checkout_items, item)) {
			setCheckoutItems({ generic_items: [item], specific_items: [] });
		}
		if (not_found_item) {
			showNotificationError("Item has already sold out!");
		}

		const item_count = getCartItemCount(checkout_items);
		setTotalItems(item_count);
		setTotalPrice(getCartTotalPrice(checkout_items));

		setIndempotencyKey(Date.now());
	}, [checkout_items, item]);
	useEffect(() => {
		updateBalanceInfo();
	}, [payment_method]);
	useEffect(() => {
		if (!user?.created_at || user.created_at < Date.now() - REFERRAL_TIME) return;
		makeFetch<ReferralInfo>("/api/private/user/referral").then(data => {
			if (data?.referred_by) setReferredBy(data.referred_by);
		});
	}, [user]);

	const can_apply_referral = Boolean(user?.created_at && user.created_at >= Date.now() - REFERRAL_TIME && !user.referred_by && !referred_by);

	return (
		<div className="mb-8 flex w-full flex-col-reverse gap-6 lg:flex-row">
			<Card className="w-full">
				<CardContent>
					<div className="flex flex-row">
						<p className="mr-3 text-4xl">1</p>

						<div className="w-full">
							<p className="text-lg">Payment Method</p>
							<PaymentMethods
								total_price={total_price}
								initial_payment_method={"balance"}
								onBalanceFirstChange={new_balance_first => {
									balance_first.current = new_balance_first;
									updateBalanceInfo();
								}}
								onPaymentMethodChange={m => {
									setPaymentMethod(m);
									if (m != "crypto") setCryptoType(undefined);
								}}
								onCryptoTypeChange={setCryptoType}
							/>

							<Separator className="my-3" />
						</div>
					</div>

					<div className="flex flex-row">
						<p className="mr-3 text-4xl">2</p>
						<div className="w-full">
							<p className="text-lg">Deliver To</p>

							<DeliverTo
								initial_auto_withdraw={auto_withdraw.current}
								onAutoWithdrawChange={new_auto_withdraw => (auto_withdraw.current = new_auto_withdraw)}
							/>

							<Separator className="my-3" />
						</div>
					</div>

					<div className="flex flex-row">
						<p className="mr-3 text-4xl">3</p>
						<div className="w-full">
							<p className="text-lg">You will receive</p>

							<ReceiveItems />

							<Separator className="my-3" />
						</div>
					</div>

					{total_items != 0 && (
						<BottomCheckout
							payment_method={payment_method}
							balance_first={balance_first.current}
							total_price={total_price}
							total_keys={total_keys}
							agreed_to_tos={agreed_to_tos}
							setAgreedToTos={setAgreedToTos}
							key_request_loading={key_request_loading}
							is_loading={complete_clicked}
							onComplete={buy}
						/>
					)}
				</CardContent>
			</Card>

			{(!is_client || total_items != 0) && (
				<div className="flex w-full flex-col gap-4 lg:max-w-80">
					<Card>
						<CardContent className="text-lg">
							<Button className="w-full rounded-4xl py-6 text-lg" size="lg" disabled={total_items == 0 || !agreed_to_tos || complete_clicked} onClick={buy}>
								{complete_clicked ? <Spinner data-icon="inline-start" /> : undefined}
								Complete and Pay
							</Button>
							<div className="mt-3 flex min-h-16 w-full flex-row justify-between">
								<p>Total</p>
								<div hidden={!is_client}>
									<p className="mb-1 text-right">
										{total_items} Item{total_items != 1 && "s"}
									</p>
									<div className="mt-3 text-right">
										<TotalText />
									</div>
								</div>
							</div>

							<ExtraBalanceText />
						</CardContent>
					</Card>

					<Card className="py-0">
						<CardContent className="px-2 py-2">
							<Tooltip>
								<TooltipTrigger asChild>
									<div className="flex flex-row items-center justify-between gap-2">
										<TextInput
											placeholder={can_apply_referral ? "Promo or referral code" : "Promo code"}
											size="sm"
											isDisabled={apply_code_loading}
											value={checkout_code}
											onValueChange={value => setCheckoutCode(value.toUpperCase())}
											onKeyDown={event => {
												if (event.key === "Enter") applyCode();
											}}
										/>

										<Button
											size="sm"
											variant="ghost"
											className="text-brand"
											disabled={!checkout_code.trim() || apply_code_loading}
											onClick={applyCode}
										>
											{apply_code_loading ? <Spinner data-icon="inline-start" /> : undefined}
											Apply
										</Button>
									</div>
								</TooltipTrigger>
								<TooltipContent side="top" className="max-w-xs">
									Promo codes apply checkout discounts.
									{can_apply_referral ? " Referral codes credit the person who introduced you to CTrade." : ""}
									{payment_method === "keys" ? " Promo codes cannot be used when paying with Keys." : ""}
								</TooltipContent>
							</Tooltip>
							{applied_codes.length > 0 && <p className="text-success-600 my-1 text-sm italic">{applied_codes[0].description}</p>}
							{referred_by && <p className="my-1 text-sm italic">Referred by {referred_by}</p>}
						</CardContent>
					</Card>
				</div>
			)}
		</div>
	);

	async function buy() {
		if (total_items == 0) {
			showNotificationError("No items to buy.");
			return;
		}

		setCompleteClicked(true);

		try {
			const error = await completeCheckout({
				...checkout_items,
				payment_method,
				balance_first: balance_first.current,
				auto_withdraw: auto_withdraw.current,
				discount_codes: applied_codes.map(code => code.code),
				indempotency_key: indempotency_key.toString(),
				crypto_type
			});
			if (error) {
				showNotificationError(error);
				await waitFor(1);
				setCompleteClicked(false);
			}
		} catch (err) {
			if (!isRedirectError(err)) {
				console.error(err);
				showNotificationError("An error occured.");
			}

			await waitFor(3);
			setCompleteClicked(false);
		}
	}

	async function updateKeyInfo() {
		setKeyRequestLoading(true);
		setTotalKeys(0);

		try {
			const info = await getKeyPaymentInfo({
				...checkout_items,
				payment_method,
				balance_first: balance_first.current,
				auto_withdraw: auto_withdraw.current
			});

			setBalancePayment(info.from_balance);
			setTotalKeys(info.keys);
		} catch (err) {
			console.error(err);
			showNotificationError("An error occured.");
			setBalancePayment(0);
			setTotalKeys(0);
		}

		setKeyRequestLoading(false);
	}

	function TotalText() {
		if (payment_method != "keys" || (total_keys <= 0 && !key_request_loading)) {
			return (
				<div>
					{applied_codes[0]?.discount ? <p className="text-success-600">-{formatCentsToDollar(applied_codes[0].discount)} promo discount</p> : undefined}
					{balance_payment > 0 && <p>{formatCentsToDollar(balance_payment)} from Balance</p>}
					{balance_payment != total_price && formatCentsToDollar(total_price - balance_payment)}
				</div>
			);
		}
		if (key_request_loading) return <Spinner className="mt-1" />;

		return (
			<div>
				{balance_payment > 0 && <p>{formatCentsToDollar(balance_payment)} from Balance</p>}
				<p>{"Pay " + total_keys + " Key" + (total_keys != 1 ? "s" : "")}</p>
			</div>
		);
	}
	function ExtraBalanceText() {
		if (payment_method != "keys" || total_keys <= 0 || balance_payment >= 0 || key_request_loading) return;

		return <p className="text-success-600 mt-3 w-full text-center md:px-3">You will gain {formatCentsToDollar(-balance_payment)} Balance from this purchase!</p>;
	}

	function updateBalanceInfo() {
		if (payment_method === "keys") {
			setCheckoutCode("");
			setAppliedCodes([]);
			updateKeyInfo();
		} else if (payment_method == "balance" || !balance_first.current) setBalancePayment(0);
		else {
			const from_balance = Math.min(total_price, user?.balance ?? 0);
			setBalancePayment(from_balance);
		}
	}

	async function applyCode() {
		const normalized_code = checkout_code.trim().toUpperCase();
		if (applied_codes.find(c => c.code === normalized_code)) {
			showNotificationError("Code already applied");
			setCheckoutCode("");
			return;
		}

		setApplyCodeLoading(true);

		const result = await applyCheckoutCode(checkout_items, normalized_code, payment_method);
		if (result.type === "error") {
			showNotificationError(result.message);
		} else if (result.type === "referral") {
			setReferredBy(result.referred_by);
			setCheckoutCode("");
			showNotification("Referral code applied");
		} else if (applied_codes.length > 0) {
			showNotificationError("A promo code has already been applied");
		} else {
			setAppliedCodes([result.code]);
			setCheckoutCode("");
			showNotification("Promo code applied");

			if (result.code.discount) {
				const discounted_total = Math.max(total_price - result.code.discount, 0);
				setTotalPrice(discounted_total);
				setBalancePayment(current => Math.min(current, discounted_total));
			}
		}

		setApplyCodeLoading(false);
	}

	function cartOnlyHasItem(cart: Cart, item: CartGenericItem) {
		return (
			cart.specific_items.length == 0 &&
			cart.generic_items.length == 1 &&
			cart.generic_items[0].sku == item.sku &&
			cart.generic_items[0].max_price == item.max_price
		);
	}
}
