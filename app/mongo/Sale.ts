import { DAILY_SALES_MAX_AGE, DAY, RECENT_SALES_MAX_AGE } from "@/api/config";
import sendNotification from "@/lib/server/notifications";
import {
	DailySalesInfo,
	DailySalesSKU,
	DailySalesVolumeSteamID,
	ISale,
	PaymentMethod,
	ReviewSale,
	SaleItem,
	SaleStatus,
	SalesSearch,
	SingleSale,
	finished_sale_states,
	unmodifiable_sale_states
} from "@/types";
import { ClientSession, Document, QueryFilter, InferSchemaType, Model, PipelineStage, Schema, model } from "mongoose";
import { RETURN_TRANSACTIONS_COUNT } from "@/lib/shared/config";
import "."; // ensure db connection is made

export interface SaleDocument extends ISale, Document<any> {
	fail(new_state: SaleStatus): Promise<void>;
	ready(trade_ids?: string[]): Promise<void>;
	delivered(): Promise<void>;
}
interface SaleModel extends Model<SaleDocument> {
	findByPaymentID(id: string): Promise<SaleDocument | null>;
	searchPurchases(query: SalesSearch, buyer: string, limit: number): Promise<ISale[]>;
	searchSales(sale: SalesSearch, seller: string, limit: number): Promise<ISale[]>;
	/**
	 * Get the number of sales for a sku in the last 24 hours.
	 * @param sku
	 */
	getRecentSalesCount(sku: string): Promise<number>;
	/**
	 * Get the total volume ($) of sales for a seller in the last 30 days.
	 * @param steam_id
	 * @param session
	 */
	getRecentSellerVolume(steam_id: string, session?: ClientSession): Promise<number>;
	getMostRecentSales(steam_id: string, amount: number): Promise<SingleSale[]>;
	getDailySalesVolumeSteamID(steam_id: string, days: number): Promise<DailySalesVolumeSteamID[]>;
	getDailySalesSKU(sku: string, days: number): Promise<DailySalesSKU[]>;
	getReviewSales(): Promise<ReviewSale[]>;
	getPayoutAssociatedSales(steam_id: string, timestamp: number, volume: number): Promise<ISale[]>;
	setSale(sale: ISale, session?: ClientSession): Promise<SaleDocument>;
	getDailySalesInfo(
		days: number,
		buyer?: string,
		seller?: string,
		methods?: string[],
		status?: string[],
		min_amount?: number,
		max_amount?: number,
		referred_by?: string
	): Promise<DailySalesInfo[]>;
	getReferralCents(
		days: number,
		buyer?: string,
		seller?: string,
		methods?: string[],
		status?: string[],
		min_amount?: number,
		max_amount?: number,
		referred_by?: string
	): Promise<number>;
	search(
		buyer?: string,
		seller?: string,
		methods?: string[],
		status?: string[],
		min_amount?: number,
		max_amount?: number,
		referred_by?: string,
		page?: number,
		limit?: number
	): Promise<ISale[]>;
}

const SaleSchema: Schema<SaleDocument> = new Schema(
	{
		buyer: {
			type: String,
			required: true,
			index: true
		},
		cents: {
			type: Number,
			required: true
		},
		fee: {
			type: Number,
			required: true
		},
		auto_withdraw: {
			type: Boolean,
			required: false,
			default: true
		},
		status: {
			type: String,
			required: true,
			index: true
		},
		timestamp: {
			type: Number,
			required: true,
			index: true
		},
		items: {
			type: [
				{
					sku: {
						type: String,
						required: true,
						index: true
					},
					price_per_item: {
						type: Number,
						required: true
					},
					fee_per_item: {
						type: Number,
						required: true
					},
					seller: {
						type: String,
						required: true,
						index: true
					},
					ids: {
						type: [String],
						required: true
					},
					item: {
						name: {
							type: String,
							required: true
						},
						img: String
					},
					_id: false
				}
			],
			required: true
		},
		payment: {
			method: {
				type: String,
				required: true
			},
			from_balance: {
				type: Number,
				required: true
			},
			payment_id: {
				type: String,
				required: false
			},
			keys: {
				type: Number,
				required: false
			},
			payment_data: {
				type: Schema.Types.Mixed,
				required: false
			},
			third_party_fee: {
				type: Number,
				required: false
			}
		},
		promo_codes: {
			type: [
				{
					code: {
						type: String,
						required: true
					},
					extra_items: {
						type: [
							{
								sku: {
									type: String,
									required: true
								},
								max_price: Number,
								value: Number
							}
						],
						_id: false,
						required: false
					},
					discount: {
						type: Number,
						required: false
					},
					one_time_use: {
						type: Boolean,
						required: true
					},
					description: {
						type: String,
						required: true
					}
				}
			],
			_id: false,
			required: false
		},
		risk_rating: {
			type: {
				value: {
					type: Number,
					required: true
				},
				good: Schema.Types.Mixed,
				bad: Schema.Types.Mixed
			},
			_id: false,
			required: false
		},
		indempotency_key: {
			type: String,
			required: false,
			index: true
		},
		from_ip_address: String,
		confirmation: {
			type: {
				token: {
					type: String,
					required: true
				},
				email: {
					type: String,
					required: true
				},
				confirmed: Boolean
			},
			_id: false,
			required: false
		},
		kyc_required: Boolean,
		referral: {
			type: {
				steam_id: {
					type: String,
					required: true,
					index: true
				},
				cents: {
					type: Number,
					required: true
				}
			},
			_id: false,
			required: false
		},
		trade_ids: {
			type: [String],
			required: false
		}
	},
	{
		versionKey: false
	}
);

SaleSchema.methods.delivered = async function () {
	if (this.status == "delivered") return;

	sendNotification({
		steam_id: this.buyer,
		type: "event",
		message: this._id,
		event_type: "delivered"
	});

	this.status = "delivered";
	await this.save();
};
SaleSchema.methods.ready = async function (trade_ids?: string[]) {
	sendNotification({
		steam_id: this.buyer,
		type: "event",
		message: this._id,
		event_type: "ready"
	});

	this.status = "ready";
	if (trade_ids) this.trade_ids = trade_ids;

	await this.save();
};
SaleSchema.methods.fail = async function (new_state: SaleStatus) {
	if (new_state == this.status || unmodifiable_sale_states.includes(this.status)) return;

	sendNotification({
		steam_id: this.buyer,
		type: "event",
		message: this._id,
		event_type: new_state
	});

	this.status = new_state;

	if (unmodifiable_sale_states.includes(new_state)) {
		this.fee = 0;
		this.items = this.items.map((item: SaleItem) => {
			item.fee_per_item = 0;
			return item;
		});
	}

	await this.save();
};

SaleSchema.statics.findByPaymentID = async function (payment_id: string) {
	return await this.findOne({ "payment.payment_id": payment_id });
};
SaleSchema.statics.searchPurchases = async function (sale: SalesSearch, buyer: string, limit: number) {
	const query: QueryFilter<SaleDocument> = {
		buyer,
		status: { $in: finished_sale_states.concat("review") }
	};
	if (sale.sku) query["items.sku"] = sale.sku;
	if (sale.timestamp) query.timestamp = { $gte: sale.timestamp };

	const skip = ((sale.page || 1) - 1) * limit;

	return await this.find(query, sale_buyer_projection)
		.sort({ timestamp: -1 })
		.skip(skip)
		.limit(limit + 1)
		.lean();
};
SaleSchema.statics.searchSales = async function (sale: SalesSearch, seller: string, limit: number) {
	const query: QueryFilter<SaleDocument> = {
		"items.seller": seller,
		status: { $in: finished_sale_states }
	};
	if (sale.sku) query["items.sku"] = sale.sku;
	if (sale.timestamp) query.timestamp = { $gte: sale.timestamp };

	const skip = ((sale.page || 1) - 1) * limit;

	const sales: SaleDocument[] = await this.find(query, sale_seller_projection)
		.sort({ timestamp: -1 })
		.skip(skip)
		.limit(limit + 1)
		.lean();

	// remove sales from other sellers
	return sales.map(sale => {
		for (let i = 0; i < sale.items.length; i++) {
			const item = sale.items[i];
			if (item.seller != seller) {
				sale.fee -= item.fee_per_item * item.ids.length;
				sale.cents -= item.price_per_item * item.ids.length;

				sale.items.splice(i, 1);
				i--;
			}

			item.seller = undefined!;
		}

		return sale;
	});
};
SaleSchema.statics.getRecentSalesCount = async function (sku: string) {
	const result: ISale[] = await this.find({ "items.sku": sku, status: { $in: finished_sale_states }, timestamp: { $gte: Date.now() - DAILY_SALES_MAX_AGE } }).lean();

	let count = 0;
	for (const sale of result) {
		for (const item of sale.items) {
			if (item.sku === sku) {
				count += item.ids.length;
			}
		}
	}

	return count;
};
SaleSchema.statics.getRecentSellerVolume = async function (steam_id: string, session?: ClientSession) {
	const result = await this.aggregate(
		[
			{ $match: { timestamp: { $gte: Date.now() - RECENT_SALES_MAX_AGE }, status: { $in: finished_sale_states.concat("paid") } } },
			{ $unwind: "$items" },
			{ $match: { "items.seller": steam_id } },
			{
				$group: {
					_id: "$items.seller",
					total: {
						$sum: {
							$multiply: ["$items.price_per_item", { $size: "$items.ids" }]
						}
					}
				}
			},
			{ $group: { _id: null, total: { $sum: "$total" } } },
			{ $project: { _id: 0, total: 1 } }
		],
		{ session }
	);

	return result[0]?.total || 0;
};
SaleSchema.statics.getMostRecentSales = async function (steam_id: string, amount: number) {
	return await this.aggregate([
		{ $match: { "items.seller": steam_id, status: { $in: finished_sale_states }, timestamp: { $gte: Date.now() - RECENT_SALES_MAX_AGE } } },
		{ $unwind: "$items" },
		{ $match: { "items.seller": steam_id } },
		{ $sort: { timestamp: -1 } },
		{ $limit: amount },
		{
			$project: {
				_id: 0,
				name: "$items.item.name",
				sku: "$items.sku",
				count: { $size: "$items.ids" },
				total_price: { $multiply: ["$items.price_per_item", { $size: "$items.ids" }] },
				img: "$items.item.img",
				timestamp: 1
			}
		}
	]);
};
SaleSchema.statics.getDailySalesVolumeSteamID = async function (steam_id: string, days: number) {
	return await this.aggregate([
		{ $match: { "items.seller": steam_id, status: { $in: finished_sale_states }, timestamp: { $gte: Date.now() - 1000 * 60 * 60 * 24 * days } } },
		{ $unwind: "$items" },
		{ $match: { "items.seller": steam_id } },
		{
			$group: {
				_id: { $dateToString: { format: "%Y-%m-%d", date: { $toDate: "$timestamp" } } },
				volume: {
					$sum: {
						$multiply: ["$items.price_per_item", { $size: "$items.ids" }]
					}
				}
			}
		},
		{ $sort: { _id: 1 } },
		{ $project: { _id: 0, date: "$_id", volume: 1 } }
	]);
};
SaleSchema.statics.getDailySalesSKU = async function (sku: string, days: number) {
	return await this.aggregate([
		{ $match: { "items.sku": sku, status: { $in: finished_sale_states }, timestamp: { $gte: Date.now() - 1000 * 60 * 60 * 24 * days } } },
		{ $unwind: "$items" },
		{ $match: { "items.sku": sku } },
		{
			$project: {
				timestamp: 1,
				items: {
					price_per_item: 1,
					ids: 1
				}
			}
		},
		{ $unwind: "$items.ids" },
		{
			$group: {
				_id: { $dateToString: { format: "%Y-%m-%d", date: { $toDate: "$timestamp" } } },
				amount: { $sum: 1 },
				median: {
					// @ts-ignore
					$median: {
						input: "$items.price_per_item",
						method: "approximate"
					}
				}
			}
		},
		{ $sort: { _id: 1 } },
		{ $project: { _id: 0, date: "$_id", amount: 1, median: 1 } }
	]);
};
SaleSchema.statics.getReviewSales = async function () {
	return await this.aggregate([
		{ $match: { status: "review" } },
		{
			$lookup: {
				from: "users",
				localField: "buyer",
				foreignField: "steam_id",
				as: "buyer"
			}
		},
		{ $unwind: "$buyer" },
		{ $sort: { timestamp: -1 } }
	]);
};
SaleSchema.statics.getPayoutAssociatedSales = async function (steam_id: string, timestamp: number, amount: number) {
	const cursor = Sale.find({ "items.seller": steam_id, status: { $in: finished_sale_states }, timestamp: { $lte: timestamp } }).cursor();

	const results: ISale[] = [];
	let total_amount = 0;
	while (total_amount < amount) {
		const sale = await cursor.next();
		if (!sale) break;

		// remove sales from other sellers
		for (let i = 0; i < sale.items.length; i++) {
			const item = sale.items[i];
			if (item.seller != steam_id) {
				sale.fee -= item.fee_per_item * item.ids.length;
				sale.cents -= item.price_per_item * item.ids.length;

				sale.items.splice(i, 1);
				i--;
			}

			item.seller = undefined!;
		}

		results.push(sale);
		total_amount += sale.cents - sale.fee;
	}

	return results;
};
SaleSchema.statics.setSale = async function (sale: ISale, session?: ClientSession) {
	return await this.findOneAndUpdate({ _id: sale._id }, sale, { upsert: true, new: true, session });
};
SaleSchema.statics.getDailySalesInfo = async function (
	days: number,
	buyer?: string,
	seller?: string,
	methods?: PaymentMethod[],
	status?: SaleStatus[],
	min_amount?: number,
	max_amount?: number,
	referred_by?: string
) {
	const query: QueryFilter<SaleDocument> = { timestamp: { $gte: Date.now() - days * DAY } };
	if (buyer) query.buyer = buyer;
	if (seller) query["items.seller"] = seller;
	if (methods?.length) query["payment.method"] = { $in: methods };
	if (status?.length) query.status = { $in: status };
	if (min_amount) query.cents = { $gte: min_amount };
	if (max_amount) {
		if (!query.cents) query.cents = {};
		// @ts-ignore
		query.cents.$lte = max_amount;
	}
	if (referred_by) query["referral.steam_id"] = referred_by;

	const stages: PipelineStage[] = [
		{
			$match: query
		},
		{
			$group: {
				_id: { $dateToString: { format: "%Y-%m-%d", date: { $toDate: "$timestamp" } } },
				count: { $sum: 1 },
				amount: { $sum: "$cents" },
				fees: { $sum: "$fee" },
				third_party_fees: { $sum: "$payment.third_party_fee" }
			}
		},
		{
			$sort: {
				_id: 1
			}
		},
		{
			$project: {
				_id: 0,
				date: "$_id",
				count: 1,
				amount: 1,
				fees: 1,
				third_party_fees: 1
			}
		}
	];
	if (seller) {
		// filter out items not sold by the seller
		stages.splice(
			1,
			0,
			{
				$project: {
					...sale_all_projection,
					items: {
						$filter: {
							input: "$items",
							as: "item",
							cond: { $eq: ["$$item.seller", seller] }
						}
					}
				}
			},
			{
				$project: {
					...sale_all_projection,
					cents: {
						$sum: {
							$map: {
								input: "$items",
								as: "item",
								in: { $multiply: ["$$item.price_per_item", { $size: "$$item.ids" }] }
							}
						}
					},
					fee: {
						$sum: {
							$map: {
								input: "$items",
								as: "item",
								in: { $multiply: ["$$item.fee_per_item", { $size: "$$item.ids" }] }
							}
						}
					},
					old_cents: "$cents"
				}
			},
			{
				$project: {
					...sale_all_projection,
					"payment.third_party_fee": {
						$cond: {
							if: { $ifNull: ["$payment.third_party_fee", false] },
							then: {
								$multiply: ["$payment.third_party_fee", { $divide: ["$cents", "$old_cents"] }]
							},
							else: "$payment.third_party_fee"
						}
					}
				}
			}
		);
	}

	return await Sale.aggregate(stages);
};
SaleSchema.statics.getReferralCents = async function (
	days: number,
	buyer?: string,
	seller?: string,
	methods?: PaymentMethod[],
	status?: SaleStatus[],
	min_amount?: number,
	max_amount?: number,
	referred_by?: string
) {
	const query: QueryFilter<SaleDocument> = { referral: { $exists: true }, timestamp: { $gte: Date.now() - days * DAY } };
	if (buyer) query.buyer = buyer;
	if (seller) query["items.seller"] = seller;
	if (methods?.length) query["payment.method"] = { $in: methods };
	if (status) query.status = { $in: status };
	if (min_amount) query.cents = { $gte: min_amount };
	if (max_amount) {
		if (!query.cents) query.cents = {};
		// @ts-ignore
		query.cents.$lte = max_amount;
	}
	if (referred_by) query["referral.steam_id"] = referred_by;

	const result = await this.aggregate([{ $match: query }, { $group: { _id: null, total_cents: { $sum: "$referral.cents" } } }]);

	return result[0]?.total_cents || 0;
};
SaleSchema.statics.search = async function (
	buyer?: string,
	seller?: string,
	methods?: PaymentMethod[],
	status?: SaleStatus[],
	min_amount?: number,
	max_amount?: number,
	referred_by?: string,
	page = 0,
	limit = RETURN_TRANSACTIONS_COUNT
) {
	const query: QueryFilter<SaleDocument> = {};
	if (buyer) query.buyer = buyer;
	if (seller) query["items.seller"] = seller;
	if (methods) query["payment.method"] = { $in: methods };
	if (status) query.status = { $in: status };
	if (min_amount) query.cents = { $gte: min_amount };
	if (max_amount) {
		if (!query.cents) query.cents = {};
		// @ts-ignore
		query.cents.$lte = max_amount;
	}
	if (referred_by) query["referral.steam_id"] = referred_by;

	const skip = page * limit;

	const stages: PipelineStage[] = [{ $match: query }, { $sort: { timestamp: -1 } }, { $skip: skip }, { $limit: limit }, { $project: sale_all_projection }];
	if (seller) {
		// filter out items not sold by the seller
		stages.splice(
			1,
			0,
			{
				$project: {
					...sale_all_projection,
					items: {
						$filter: {
							input: "$items",
							as: "item",
							cond: { $eq: ["$$item.seller", seller] }
						}
					}
				}
			},
			{
				$project: {
					...sale_all_projection,
					cents: {
						$sum: {
							$map: {
								input: "$items",
								as: "item",
								in: { $multiply: ["$$item.price_per_item", { $size: "$$item.ids" }] }
							}
						}
					},
					fee: {
						$sum: {
							$map: {
								input: "$items",
								as: "item",
								in: { $multiply: ["$$item.fee_per_item", { $size: "$$item.ids" }] }
							}
						}
					},
					old_cents: "$cents"
				}
			},
			{
				$project: {
					...sale_all_projection,
					"payment.third_party_fee": {
						$cond: {
							if: { $ifNull: ["$payment.third_party_fee", false] },
							then: {
								$multiply: ["$payment.third_party_fee", { $divide: ["$cents", "$old_cents"] }]
							},
							else: "$payment.third_party_fee"
						}
					}
				}
			}
		);
	}

	return await this.aggregate(stages);
};

let Sale: SaleModel;
try {
	Sale = model<SaleDocument, SaleModel>("Sale");
} catch {
	Sale = model<SaleDocument, SaleModel>("Sale", SaleSchema);
}
export default Sale;
export type SaleType = InferSchemaType<typeof SaleSchema>;

const sale_buyer_projection = {
	_id: 0,
	buyer: 1,
	cents: 1,
	auto_withdraw: 1,
	status: 1,
	timestamp: 1,
	"items.sku": 1,
	"items.price_per_item": 1,
	"items.ids": 1,
	"items.item": 1,
	"items.from_promo": 1,
	"payment.method": 1,
	"payment.from_balance": 1,
	"payment.keys": 1,
	"confirmation.email": 1,
	"confirmation.confirmed": 1,
	promo_codes: 1,
	trade_ids: 1
} as const;
const sale_seller_projection = {
	_id: 0,
	cents: 1,
	fee: 1,
	timestamp: 1,
	"items.sku": 1,
	"items.price_per_item": 1,
	"items.fee_per_item": 1,
	"items.seller": 1,
	"items.ids": 1,
	"items.item": 1
} as const;
export const sale_all_projection = {
	buyer: 1,
	cents: 1,
	fee: 1,
	auto_withdraw: 1,
	status: 1,
	timestamp: 1,
	items: 1,
	"payment.method": 1,
	"payment.from_balance": 1,
	"payment.keys": 1,
	"payment.third_party_fee": 1,
	promo_codes: 1,
	risk_rating: 1,
	confirmation: 1,
	referral: 1,
	trade_ids: 1
} as const;
