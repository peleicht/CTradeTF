import Item, { ItemTraits, ItemType } from "@/item/server/Item";
import { getGrade } from "@/item/server/lib";
import EItemKillstreak from "@/item/shared/enums/EItemKillstreak";
import { botDomain } from "@/lib/server";
import BotItemCounter from "@/lib/server/classes/BotItemCounter";
import PromiseCache from "@/lib/server/classes/PromiseCache";
import sendNotification from "@/lib/server/notifications";
import { updateThirdPartyShippingInfo } from "@/lib/server/payments";
import { hasRole } from "@/lib/shared/user";
import { waitFor } from "@/lib/shared/util";
import Logs from "@/mongo/Logs";
import MongoItem, { ItemDocument } from "@/mongo/MongoItem";
import OverviewItem from "@/mongo/OverviewItem";
import Sale, { SaleDocument } from "@/mongo/Sale";
import User, { UserDocument } from "@/mongo/User";
import { CurrencyOfferInit, Deposit, INewItem, IPendingSale, ItemWithdrawal, OutgoingOfferResponse } from "@/types";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import { QueryFilter } from "mongoose";

/**
 * Withdraw items from the user's site inventory. Throws an error on fail.
 * On fail: Marks the user as having items that are not delivered. Relists the items.
 * @param ids Use an array to withdraw all items.
 * @param user
 * @param sale_id
 */
export async function withdrawItems(
	ids: string[],
	withdraw_user: string | UserDocument,
	withdraw_sale?: string[] | SaleDocument[],
	no_pending_items = true
): Promise<OutgoingOfferResponse[]> {
	// fetch user if not specified
	let user: UserDocument;
	if (typeof withdraw_user != "string") user = withdraw_user;
	else {
		const found_user = await User.findOne({ steam_id: withdraw_user });
		if (!found_user) throw "Invalid user";
		user = found_user;
	}

	// fetch sales if not specified
	let sales: SaleDocument[] = [];
	if (withdraw_sale) {
		for (let sale of withdraw_sale) {
			if (typeof sale != "string") sales.push(sale);
			else {
				const found_sale = await Sale.findOne({ _id: sale });
				if (found_sale) sales.push(found_sale);
			}
		}
	}

	// fetch items
	const query: QueryFilter<ItemDocument> = {
		steam_id: user.steam_id
	};
	if (no_pending_items) query.pending = null;
	else query.$or = [{ pending: null }, { "pending.type": "withdrawal" }];
	if (ids.length > 0) query["item.id"] = { $in: ids };

	const items = await MongoItem.find(query);
	if (items.length === 0) {
		if (ids.length == 0) {
			user.has_not_withdrawn_items = false;
			await user.save();
		}
		throw "No items found";
	}
	if (!user.trade_url) {
		if (!hasRole(user, ERoles.SELLER)) {
			user.has_not_withdrawn_items = true;
			await user.save();
		}
		throw "No trade url";
	}

	// unlist
	const item_ids = items.map(item => item.item.id!);
	const item_skus = items.map(item => item.sku);
	await MongoItem.setPending(item_ids, item_skus, "withdrawal");

	// prepare withdrawls
	const withdrawls: ItemWithdrawal[] = [];
	for (let item of items) {
		const existing = withdrawls.find(w => w.bot_id === item.bot_id);
		if (existing) {
			existing.item_ids.push(item.item.id!);
		} else {
			withdrawls.push({
				bot_id: item.bot_id,
				steam_id: user.steam_id,
				trade_url: user.trade_url,
				item_ids: [item.item.id!],
				sale_ids: sales.filter(s => s.items.find(i => i.ids.includes(item.item.id!))).map(s => s._id.toString())
			});
		}
	}

	// split withdrawls by domain
	const bot_ids = Array.from(new Set(withdrawls.map(w => w.bot_id)));
	const domains = new Map<string, number[]>();
	for (let bot_id of bot_ids) {
		const domain = botDomain(bot_id);
		if (!domain) throw "Invalid bot id";
		if (!domains.has(domain)) domains.set(domain, []);
		domains.get(domain)?.push(bot_id);
	}

	const domain_list = Array.from(domains.keys());

	// withdraw
	const responses: OutgoingOfferResponse[] = [];
	for (let domain of domain_list) {
		const send_bots = domains.get(domain);
		if (!send_bots) throw "Invalid domain " + domain;

		const send_withdrawls = withdrawls.filter(b => send_bots.includes(b.bot_id));
		const send_items = items.filter(i => send_bots.includes(i.bot_id));

		try {
			const resp = await makeWithdrawal(send_withdrawls, user, send_items, sales);
			responses.push(...resp);
		} catch (e) {
			Logs.log("system", "bot_withdraw_failed", "Bot withdraw request failed " + e, ELogLevel.ERROR);
			responses.push({ failure_reason: "Failed" });
		}
	}

	return responses;
}

async function makeWithdrawal(withdrawls: ItemWithdrawal[], user: UserDocument, items: ItemDocument[], sales: SaleDocument[]) {
	const item_ids = items.map(item => item.item.id!);
	const item_skus = items.map(item => item.sku);

	if (item_ids.length == 0) {
		// this is a bug
		Logs.log("system", "withdraw_no_ids_found", JSON.stringify(items.map(i => i.toJSON())) + " | " + JSON.stringify(withdrawls), ELogLevel.WARN);
	}

	try {
		const withdraw_result = await fetch(botDomain(withdrawls[0].bot_id) + "/withdraw", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${process.env.BOT_SECRET}`
			},
			body: JSON.stringify(withdrawls)
		});
		if (!withdraw_result.ok) throw withdraw_result.statusText;

		const body = (await withdraw_result.json()) as OutgoingOfferResponse[];

		// check if all offers successfully sent
		let success_item_count = 0;
		const success_sales: Map<string, string[]> = new Map();
		let failed_ids: string[] = [];
		let failed_skus: string[] = [];
		for (let i = 0; i < body.length; i++) {
			const trade_id = body[i].trade_id;
			if (trade_id) {
				success_item_count += withdrawls[i].item_ids.length;

				// save successful sales + trade ids
				const success_sale_ids = sales.filter(s => withdrawls[i].sale_ids?.includes(s._id.toString()));
				for (let sale of success_sale_ids) {
					const sale_id = sale._id.toString();
					const existing = success_sales.get(sale_id);
					if (existing) existing.push(trade_id);
					else success_sales.set(sale_id, [trade_id]);
				}
			} else {
				const new_failed_ids = withdrawls[i].item_ids;
				failed_ids = failed_ids.concat(new_failed_ids);
				for (let failed_id of new_failed_ids) {
					const item = items.find(i => i.item.id === failed_id);
					if (item) failed_skus.push(item.sku);
				}
			}
		}

		const promises: Promise<any>[] = [];

		// mark sales as successfully sent
		promises.push(markSalesReady(success_sales));

		// handle successes, failures
		if (success_item_count > 0) {
			promises.push(
				sendNotification({
					type: "withdrawal",
					steam_id: user.steam_id,
					message: `Sent withdrawal for ${success_item_count} item${success_item_count != 1 ? "s" : ""}`
				})
			);
		}

		const all_delivered = success_item_count === item_ids.length;
		if (!all_delivered) promises.push(onFail(failed_ids, failed_skus));
		if (all_delivered && !hasRole(user, ERoles.SELLER) && user.has_not_withdrawn_items) {
			promises.push(markUserNotWithdrawnItems());
		} else if (user.warnings.length > 0) {
			user.warnings = []; // withdraw successfull, so user can trade
			promises.push(user.save());
		}

		await Promise.all(promises);

		return body;
	} catch (err) {
		await onFail(item_ids, item_skus);
		throw new Error("Failed to withdraw " + err);
	}

	async function onFail(failed_ids: string[], failed_skus: string[]) {
		Logs.log("system", "withdraw_fail", "Failed to withdraw ids " + failed_ids.join(", "), ELogLevel.VERBOSE);

		await Promise.all([
			(async () => {
				// mark user as having items that are not delivered
				if (user && !hasRole(user, ERoles.SELLER) && !user.has_not_withdrawn_items) {
					user.has_not_withdrawn_items = true;
					await user.save();
				}
			})(),
			// mark sales as failed
			sales.map(async sale => {
				const sale_item = sale.items.find(item => failed_ids.includes(item.ids[0]));
				if (sale_item) await sale.fail("trade_failed");
			}),
			// relist
			MongoItem.unsetPending(failed_ids, failed_skus)
		]);
	}

	async function markSalesReady(success_sales: Map<string, string[]>) {
		const success_sale_ids = Array.from(success_sales.keys());
		await Promise.all(
			success_sale_ids.map(async sale_id => {
				const trade_ids = success_sales.get(sale_id);
				const sale = sales.find(s => s._id.toString() === sale_id);
				if (sale) {
					await sale.ready(trade_ids);
					await updateThirdPartyShippingInfo(sale);
				}
			})
		);
	}
	async function markUserNotWithdrawnItems() {
		const not_delivered_item = await MongoItem.findOne({ steam_id: user.steam_id, pending: null });
		if (!not_delivered_item) {
			user.has_not_withdrawn_items = false;
			await user.save();
		}
	}
}

/**
 * Deposit items into the user's site inventory, registering new items if necessary.
 * @param deposit
 * @param user
 */
export async function depositItems(deposit: Deposit, notify = true) {
	await Promise.race([Item.startInitIfNotStarted(), waitFor(20)]);

	// format, get pricing group
	const cache: PromiseCache<number> = new PromiseCache();
	const updated_items = await Promise.all(
		deposit.items.map(async item => {
			let pricing_group = -1;
			if (shouldGroupItem(item.item)) {
				try {
					let new_group = await cache.get(item.sku);
					if (!new_group) new_group = await cache.set(item.sku, MongoItem.determinePriceGroup(deposit.steam_id, item.sku));
					pricing_group = new_group;
				} catch {}
			}

			return {
				full_name: item.full_name,
				steam_id: deposit.steam_id,
				bot_id: deposit.bot_id,
				sku: item.sku,
				item: item.item,
				pricing_group
			} as INewItem;
		})
	);

	// log
	const grouped_item_amounts: Map<string, number> = new Map();
	for (let item of updated_items) {
		const existing = grouped_item_amounts.get(item.full_name);
		if (existing) grouped_item_amounts.set(item.full_name, existing + 1);
		else grouped_item_amounts.set(item.full_name, 1);
	}
	Logs.log(
		deposit.steam_id,
		"deposit",
		Array.from(grouped_item_amounts)
			.map(([name, amount]) => (amount > 1 ? amount + "x " : "") + name)
			.join(", "),
		ELogLevel.INFO
	);

	// insert into db
	await Promise.all([
		OverviewItem.setOverviewItems(updated_items),
		MongoItem.addNewItems(updated_items),
		notify &&
			sendNotification({
				type: "deposit",
				steam_id: deposit.steam_id,
				message: `Deposited ${deposit.items.length} item${deposit.items.length != 1 ? "s" : ""}`
			})
	]);

	BotItemCounter.addItems(deposit.bot_id, deposit.items.length);
}
function shouldGroupItem(item: ItemTraits) {
	if (
		item.spells?.length ||
		item.paint !== undefined ||
		item.strange_parts?.length ||
		item.input_items?.length ||
		(item.killstreak && item.killstreak >= EItemKillstreak["Specialized Killstreak"]) ||
		(item.max_uses && item.max_uses > 1)
	)
		return false;

	return true;
}

/**
 * Sends a trade offer to the user, trading the requested items in exchange for keys.
 * @param sale
 * @param trade_url
 * @param keys
 * @returns
 */
export async function sendTradeOfferTransfer(sale: IPendingSale, trade_url: string, keys: number) {
	try {
		if (!sale.bot_id) throw "No bot id";

		const payload: CurrencyOfferInit = {
			bot_id: sale.bot_id,
			steam_id: sale.buyer,
			trade_url,
			item_ids: sale.items
				.filter(item => !item.sku.startsWith("ctrade_"))
				.map(item => item.ids)
				.flat(),
			sale_id: sale._id.toString(),
			keys
		};

		const resp = await fetch(botDomain(sale.bot_id) + "/offer", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${process.env.BOT_SECRET}`
			},
			body: JSON.stringify(payload)
		});
		if (!resp.ok) throw resp.status;

		return (await resp.json()) as OutgoingOfferResponse;
	} catch (err) {
		throw "Failed to send trade offer: " + err;
	}
}
