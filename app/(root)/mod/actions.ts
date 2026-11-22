"use server";

import { abortSale, finishTransfer } from "@/api/controllers/sale";
import { withdrawItems } from "@/api/controllers/service";
import Item from "@/item/server/Item";
import { botDomain, getAllBotDomains, logServerActionError } from "@/lib/server";
import { validateJWTSC } from "@/lib/server/auth";
import { makePurchaseConfirmation } from "@/lib/server/email/templates";
import sendNotification from "@/lib/server/notifications";
import { sendAllPayouts } from "@/lib/server/payments/payouts";
import { checkPermissions } from "@/lib/shared/user";
import { waitFor } from "@/lib/shared/util";
import Blacklist from "@/mongo/Blacklist";
import Logs from "@/mongo/Logs";
import LostItem from "@/mongo/LostItem";
import MongoConfig from "@/mongo/MongoConfig";
import MongoItem from "@/mongo/MongoItem";
import OverviewItem, { calculateDiscount } from "@/mongo/OverviewItem";
import Sale from "@/mongo/Sale";
import User from "@/mongo/User";
import { ConfigKey } from "@/types";
import EBans, { INTERNAL_BANS } from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";

/**
 * Approve a review, transferring the items to the buyer and balance to the seller
 * @param sale_id
 * @returns
 */
export async function approveReview(sale_id: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		await finishTransfer(sale_id);

		Logs.log(user.steam_id, "approve_review", sale_id, ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("approve_review_fail", err);
		return false;
	}
}

/**
 * Reject a review, aborting the sale and returning the items to the seller
 * @param sale_id
 * @returns
 */
export async function rejectReview(sale_id: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const sale = await Sale.findById(sale_id);
		if (!sale) throw "Sale not found";

		if (sale.kyc_required) {
			const sale_user = await User.getUserBySteamId(sale.buyer);
			if (!sale_user) throw "User not found";

			if (sale_user.risk_rating?.kyc?.status && ["required", "pending", "verified"].includes(sale_user.risk_rating.kyc.status)) {
				sale_user.risk_rating!.kyc!.status = "cancelled";
				await sale_user.save();
			}
		}

		await abortSale(sale);

		Logs.log(user.steam_id, "reject_review", sale_id, ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("reject_review_fail", err);
		return false;
	}
}

/**
 * Update a config value
 * @param name
 * @param value
 * @returns
 */
export async function updateConfig(name: ConfigKey, value: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		switch (name) {
			case "offer_key_price": {
				const parsed_value = parseInt(value);
				if (isNaN(parsed_value) || parsed_value < 135 || parsed_value > 250) throw "Invalid value";

				const sale_key_price = await MongoConfig.getConfig<number>("sale_key_price");
				if (parsed_value >= sale_key_price) throw "Offer key price must be lower than sale key price";

				await MongoConfig.setConfig(name, parsed_value);
				break;
			}
			case "sale_key_price": {
				const parsed_value = parseInt(value);
				if (isNaN(parsed_value) || parsed_value < 135 || parsed_value > 250) throw "Invalid value";

				const offer_key_price = await MongoConfig.getConfig<number>("offer_key_price");
				if (parsed_value <= offer_key_price) throw "Sale key price must be higher than offer key price";

				await MongoConfig.setConfig(name, parsed_value);
				break;
			}
			default: {
				throw "Unknown config " + name;
			}
		}

		Logs.log(user.steam_id, "update_config", `${name} -> ${value}`, ELogLevel.VERBOSE);

		return true;
	} catch (err) {
		await logServerActionError("update_config_fail", `${name} -> ${value}: ${err}`);
		return false;
	}
}
export async function updateEstimate(name: string, value: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const parsed_value = parseFloat(value);
		if (isNaN(parsed_value) || parsed_value < 0) throw "Invalid value";

		const item = await OverviewItem.findOne({ full_name: name });
		if (!item) throw "Item not found";

		item.estimate = parsed_value;
		item.estimate_updated_at = Date.now() + 1000 * 60 * 60 * 24 * 365; // do not overwrite for 1 year
		item.discount = calculateDiscount(item.lowest_price, item.estimate);
		await item.save();

		return true;
	} catch (err) {
		await logServerActionError("update_estimate_fail", `${name} -> ${value}: ${err}`);
		return false;
	}
}
export async function regetLowestPrice(name: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const item = Item.fromName(name);
		if (!item) throw "Item not found";

		const sku = item.toSKU();
		if (!sku) throw "Failed to get SKU";

		await OverviewItem.regetLowestPrice(sku);

		return true;
	} catch (err) {
		await logServerActionError("reget_lowest_price_fail", err);
		return false;
	}
}

/**
 * Start maintenance mode, preventing anyone from accessing the site
 * @returns
 */
export async function startMaintenance() {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		Logs.log(user.steam_id, "start_maintenance");

		// set maintenance env variable
		const resp0 = await fetch(`https://api.vercel.com/v10/projects/${process.env.VERCEL_PROJECT_NAME}/env`, {
			headers: {
				Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
				"Content-Type": "application/json"
			}
		});
		if (!resp0.ok) throw "Failed to get env variables";
		const envs = await resp0.json();
		const maintenance_env = envs.envs.find((env: any) => env.key == "MAINTENANCE");
		if (!maintenance_env) throw "Failed to find MAINTENANCE env variable";

		const resp1 = await fetch(`https://api.vercel.com/v10/projects/${process.env.VERCEL_PROJECT_NAME}/env/${maintenance_env.id}`, {
			method: "PATCH",
			headers: {
				Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
				"Content-Type": "application/json"
			},
			body: JSON.stringify({ value: "1" })
		});
		if (!resp1.ok) throw "Failed to update env variable";

		// redeploy
		const domain = process.env.NODE_ENV == "production" ? process.env.NEXT_PUBLIC_DOMAIN : "preview.ctrade.tf";
		const resp2 = await fetch(`https://api.vercel.com/v13/deployments/${domain}`, {
			headers: {
				Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
				"Content-Type": "application/json"
			}
		});
		if (!resp2.ok) throw "Failed to get deployment";
		const deployment_id = (await resp2.json()).id;

		const resp3 = await fetch(`https://api.vercel.com/v13/deployments`, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${process.env.VERCEL_TOKEN}`,
				"Content-Type": "application/json"
			},
			body: JSON.stringify({
				name: "Maintenance redeploy",
				deploymentId: deployment_id,
				target: "production"
			})
		});
		if (!resp3.ok) throw "Failed to trigger redeploy";

		return true;
	} catch (err) {
		await logServerActionError("start_maintenance_fail", err);
		return false;
	}
}

export async function updateItemDefinitions() {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		await Item.init(process.env.STEAM_API_KEY);

		return true;
	} catch (err) {
		await logServerActionError("update_item_definitions_fail", err);
		return false;
	}
}

export async function testNotification() {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		await sendNotification({
			steam_id: user.steam_id,
			type: "test",
			message: "This is a test notification!"
		});

		return true;
	} catch (err) {
		await logServerActionError("test_notification_fail", err);
		return false;
	}
}

export async function syncBotItems(bot_id: number) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const resp = await fetch(botDomain(bot_id) + "/sync?bot_id=" + bot_id, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${process.env.BOT_SECRET}`
			}
		});
		if (!resp.ok) throw "Failed to sync bot items " + resp.status;

		Logs.log(user.steam_id, "sync_bot_items", "Bot " + bot_id + " successfully synced", ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("sync_bot_items_fail", err);
		return false;
	}
}

export async function doPayouts() {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		await sendAllPayouts();

		return true;
	} catch (err) {
		await logServerActionError("do_payouts_fail", err);
		return false;
	}
}

export async function syncLostItemPrices() {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const lost_items = await LostItem.aggregate([{ $group: { _id: "$sku" } }, { $project: { _id: 0, sku: "$_id" } }]);

		// update in batches of 50
		for (let i = 0; i < lost_items.length; i += 50) {
			const batch = lost_items.slice(i, i + 50);
			const skus = batch.map(item => item.sku);

			await Promise.all(skus.map(sku => OverviewItem.regetLowestPrice(sku)));
		}

		Logs.log(user.steam_id, "sync_lost_items", "synced " + lost_items.length + " items", ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("sync_lost_items_fail", err);
		return false;
	}
}
export async function updateAllLowestPrices() {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const items: { sku: string }[] = await MongoItem.aggregate([{ $group: { _id: "$sku" } }, { $project: { _id: 0, sku: "$_id" } }]);
		// or if there might be prices where no items are listed: OverviewItem.find({}, { sku: true, _id: false }, { lean: true });

		const skus = items.map(item => item.sku);

		// update in batches
		while (skus.length > 0) {
			const batch = skus.splice(0, 30);

			await Promise.all(batch.map(sku => OverviewItem.regetLowestPrice(sku)));

			await Logs.log(user.steam_id, "update_all_lowest_prices", `Updated lowest prices for ${batch.length} items. ${skus.length} remaining.`, ELogLevel.VERBOSE);
			await waitFor(1);
		}

		await Logs.log(user.steam_id, "update_all_lowest_prices", "All lowest prices updated", ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("update_all_lowest_prices_fail", err);
		return false;
	}
}

export async function stopBots() {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const bot_domains = getAllBotDomains();

		await Promise.all(
			bot_domains.map(async domain => {
				try {
					const resp = await fetch(domain + "/stop", {
						method: "POST",
						headers: {
							Authorization: `Bearer ${process.env.BOT_SECRET}`
						}
					});
					if (!resp.ok) throw "Failed to stop bot " + domain;
				} catch (err) {
					await logServerActionError("stop_bot_fail", `${domain}: ${err}`);
				}
			})
		);

		Logs.log(user.steam_id, "stop_bots", "All stop signals sent.", ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("stop_bots_fail", err);
		return false;
	}
}

export async function applyUserBans(steam_id: string, bans: EBans[], ban_reason: string, expires?: number) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const target_user = await User.getUserBySteamId(steam_id);
		if (!target_user) throw "User not found";

		for (let possible_ban of INTERNAL_BANS) {
			if (bans.includes(possible_ban)) {
				if (!target_user.bans.includes(possible_ban)) {
					await target_user.applyBan(possible_ban);
					Logs.log(user.steam_id, "ban", `${steam_id} ${possible_ban} ${ban_reason}`, ELogLevel.INFO);
				}
			} else {
				if (target_user.bans.includes(possible_ban)) {
					target_user.bans = target_user.bans.filter(ban => ban != possible_ban);
					Logs.log(user.steam_id, "unban", steam_id + " " + possible_ban, ELogLevel.INFO);
				}
			}
		}

		if (target_user.bans.length > 0) {
			target_user.ban_reason = ban_reason;
			target_user.ban_expires = expires;
		} else {
			target_user.ban_reason = undefined;
			target_user.ban_expires = undefined;
		}

		await target_user.save();

		return true;
	} catch (err) {
		await logServerActionError("user_update_fail", `${steam_id} ${bans.join(" ")}: ${err}`);
		return false;
	}
}
export async function revokeUserAPIKey(steam_id: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const target_user = await User.getUserBySteamId(steam_id);
		if (!target_user) throw "User not found";

		target_user.api_key = undefined;

		await target_user.save();

		Logs.log(user.steam_id, "revoke_api_key", steam_id, ELogLevel.VERBOSE);

		return true;
	} catch (err) {
		await logServerActionError("revoke_api_key_fail", steam_id + " " + err);
		return false;
	}
}
export async function kickUserSessions(steam_id: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const target_user = await User.getUserBySteamId(steam_id);
		if (!target_user) throw "User not found";

		target_user.kick_session_before = Date.now();

		await target_user.save();

		Logs.log(user.steam_id, "kick_sessions", steam_id, ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("kick_sessions_fail", steam_id + " " + err);
		return false;
	}
}
export async function withdrawAllUserItems(steam_id: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		await withdrawItems([], steam_id, undefined, false);

		return true;
	} catch (err) {
		await logServerActionError("withdraw_all_items_fail", steam_id + " " + err);
		return false;
	}
}
export async function updateFixedRiskRating(steam_id: string, fixed_risk_rating?: number) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const target_user = await User.getUserBySteamId(steam_id);
		if (!target_user) throw "User not found";

		target_user.risk_rating = {
			value: target_user.risk_rating?.value ?? 2,
			good: target_user.risk_rating?.good,
			bad: target_user.risk_rating?.bad,
			last_check: target_user.risk_rating?.last_check || Date.now(),
			fixed_value: fixed_risk_rating
		};

		target_user.markModified("risk_rating.good");
		target_user.markModified("risk_rating.bad");
		await target_user.save();

		Logs.log(user.steam_id, "update_fixed_risk_rating", steam_id + " " + fixed_risk_rating, ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("update_fixed_risk_rating_fail", steam_id + " " + fixed_risk_rating + " " + err);
		return false;
	}
}
export async function updateUserFee(steam_id: string, fixed_fee?: number) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.ADMIN])) throw "Missing permissions";

		const target_user = await User.getUserBySteamId(steam_id);
		if (!target_user) throw "User not found";

		if (fixed_fee && (fixed_fee < 0 || fixed_fee > 0.99)) throw "Invalid fee rate";

		target_user.fixed_fee = fixed_fee;

		await target_user.save();

		Logs.log(user.steam_id, "update_user_fee", steam_id + " " + fixed_fee, ELogLevel.INFO);
		if (fixed_fee) {
			const percentage_fee = Math.round(fixed_fee * 100 * 100) / 100;
			await sendNotification({
				steam_id: steam_id,
				type: "fee_update",
				message: `Your fee has been fixed to a maximum of ${percentage_fee}% by a moderator`
			});
		}

		return true;
	} catch (err) {
		await logServerActionError("update_user_fee_fail", steam_id + " " + fixed_fee + " " + err);
		return false;
	}
}
export async function updateModNote(steam_id: string, mod_note: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const target_user = await User.getUserBySteamId(steam_id);
		if (!target_user) throw "User not found";

		target_user.mod_note = mod_note;

		await target_user.save();

		Logs.log(user.steam_id, "update_mod_note", steam_id + " " + mod_note, ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("update_mod_note_fail", steam_id + " " + err);
		return false;
	}
}

export async function blacklistUser(steam_id: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		await Blacklist.addBlacklisted(steam_id);

		Logs.log(user.steam_id, "blacklist_user", steam_id, ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("blacklist_user_fail", steam_id + " " + err);
		return false;
	}
}

export async function makeConfirmationEmailHTML(order_id: string) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const order = await Sale.findById(order_id, undefined, { lean: true });
		if (!order) throw "Order not found";

		const buyer = await User.findOne({ steam_id: order.buyer }, { username: true }, { lean: true });
		if (!buyer) throw "User not found";

		const payer = order.payment.payment_data?.payment_source?.paypal || order.payment.payment_data?.payer;
		const real_name = payer?.business_name || payer?.name?.given_name + " " + payer?.name?.surname;
		const display_name = real_name ? `${real_name} ('${buyer.username}')` : buyer.username;

		return await makePurchaseConfirmation(display_name, order.confirmation?.token || "", order);
	} catch (err) {
		await logServerActionError("make_confirmation_email_fail", err);
	}
}

/**
 * Demand KYC verification for a sale
 * @param sale_id
 * @param request_selfie - Whether to request a selfie
 * @returns
 */
export async function demandKYC(sale_id: string, request_selfie: boolean) {
	try {
		const user = await validateJWTSC();
		if (!user) throw "Invalid user";
		if (!checkPermissions(user, [ERoles.MODERATOR])) throw "Missing permissions";

		const sale = await Sale.findById(sale_id);
		if (!sale) throw "Sale not found";
		if (sale.status !== "review") throw "Sale must be in review status";

		const sale_user = await User.getUserBySteamId(sale.buyer);
		if (!sale_user) throw "User not found";

		if (sale_user.risk_rating?.kyc?.status === "verified") throw "User is already verified";
		if (sale_user.risk_rating?.kyc?.status != undefined) throw "KYC is already pending";

		// Set KYC as required
		sale.kyc_required = true;

		if (!sale_user.risk_rating) sale_user.risk_rating = { value: 0, good: {}, bad: {}, last_check: 0 };
		sale_user.risk_rating!.kyc = {
			status: "required",
			demanded_at: Date.now(),
			order_cents: sale.cents,
			request_selfie
		};

		await Promise.all([sale.save(), sale_user.save()]);

		// Send notification to customer
		sendNotification({
			steam_id: sale_user.steam_id,
			type: "event",
			message: "Your order requires KYC verification to be completed. Please verify your identity to continue."
		});

		Logs.log(user.steam_id, "demand_kyc", sale_id, ELogLevel.INFO);

		return true;
	} catch (err) {
		await logServerActionError("demand_kyc_fail", err);
		return false;
	}
}
