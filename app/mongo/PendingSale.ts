import {
	CHECK_EXPENSIVE_RISK_SCORE_CENTS,
	DAY,
	DEFAULT_RISK_SCORE,
	EXTRA_RISK_SCORE_PER_RECENT_BUY_CENTS,
	EXTRA_RISK_SCORE_PER_RECENT_CHECKOUTS,
	HOUR,
	MAX_RISK_SCORE
} from "@/api/config";
import { namesMatch } from "@/lib/server/account_checks";
import sendNotification from "@/lib/server/notifications";
import { cancelThirdPartyPayment } from "@/lib/server/payments";
import { hasRole } from "@/lib/shared/user";
import {
	BadSaleResultStats,
	DailySalesInfo,
	GoodSaleResultStats,
	IPendingSale,
	PaymentMethod,
	SaleItem,
	SaleStatus,
	finished_sale_states,
	unmodifiable_sale_states
} from "@/types";
import ERoles from "@/types/enums/ERoles";
import { Document, QueryFilter, InferSchemaType, Model, PipelineStage, Schema, model } from "mongoose";
import "."; // ensure db connection is made
import MongoItem from "./MongoItem";
import Sale, { sale_all_projection } from "./Sale";
import User, { UserDocument } from "./User";

export interface PendingSaleDocument extends IPendingSale, Document<any> {
	expire(intentional_cancel?: boolean): Promise<void>;
	fail(new_state: SaleStatus): Promise<void>;
	shouldHoldForReview(user?: UserDocument): Promise<boolean>;
}
interface PendingSaleModel extends Model<PendingSaleDocument> {
	findByPaymentID(id: string): Promise<PendingSaleDocument | null>;
	findByBuyer(buyer: string): Promise<PendingSaleDocument[]>;
	removeByID(id: string): Promise<void>;
	getDailySalesInfo(buyer?: string, seller?: string, methods?: string[], min_amount?: number, max_amount?: number, referred_by?: string): Promise<DailySalesInfo[]>;
	search(buyer?: string, seller?: string, methods?: string[], min_amount?: number, max_amount?: number, referred_by?: string): Promise<IPendingSale[]>;
}

const PendingSaleSchema: Schema<PendingSaleDocument> = new Schema(
	{
		buyer: {
			type: String,
			required: true
		},
		cents: {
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
			required: true
		},
		timestamp: {
			type: Number,
			required: true
		},
		items: {
			type: [
				{
					sku: {
						type: String,
						required: true
					},
					price_per_item: {
						type: Number,
						required: true
					},
					seller: {
						type: String,
						required: true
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
					}
				}
			],
			_id: false,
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
			payment_id: String,
			keys: Number,
			payment_data: Schema.Types.Mixed,
			third_party_fee: Number,
			crypto_type: String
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
		indempotency_key: String,
		from_ip_address: String,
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
		},
		do_not_cancel: Boolean
	},
	{
		versionKey: false
	}
);

PendingSaleSchema.methods.expire = async function (intentional_cancel = false) {
	const reason = intentional_cancel ? "canceled" : "expired";
	const item_ids = this.items.map((item: SaleItem) => item.ids).flat();
	const item_skus = this.items.map((item: SaleItem) => item.sku);

	await Promise.all([
		this.fail(reason),
		MongoItem.unsetPending(item_ids, item_skus),
		this.payment.method != "balance" && this.payment.method != "keys" ? cancelThirdPartyPayment(this.toObject()) : undefined
	]);
};
PendingSaleSchema.methods.fail = async function (new_state: SaleStatus) {
	const pending_sale = this.toObject();
	pending_sale.timestamp = Date.now();
	pending_sale.status = new_state;

	if (unmodifiable_sale_states.includes(new_state)) {
		pending_sale.fee = 0;
		pending_sale.items = pending_sale.items.map((item: SaleItem) => {
			item.fee_per_item = 0;
			return item;
		});
	}

	await Sale.setSale(pending_sale);
	await this.deleteOne();

	sendNotification({
		steam_id: pending_sale.buyer,
		type: "event",
		message: pending_sale._id,
		event_type: new_state
	});
};
PendingSaleSchema.methods.shouldHoldForReview = async function (user?: UserDocument) {
	if (!paymentMethodSupportsChargebacks(this as PendingSaleDocument)) return false;
	if (!user) user = await User.getUserBySteamId(this.buyer);
	if (!user) return true;

	const paid_cents = this.cents - this.payment.from_balance;
	if (hasRole(user, ERoles.MODERATOR) || user.fees_paid > paid_cents) return false; // ignore if user has paid enough fees to cover the sale

	// make risk ratings
	await user.doRiskCheckIfNecessary(); // check steam + backpack.tf profile
	const [[payment_risk_rating, payment_good, payment_bad], [recent_sales_risk_rating, recent_sales_bad]] = await Promise.all([
		makeSaleRiskRating(user, this as PendingSaleDocument), // check payment method
		makeRecentSalesSusRating(this as PendingSaleDocument) // check other recent sales
	]);

	let other_risk_rating = 0;
	const other_bad: BadSaleResultStats = {};
	const other_good: GoodSaleResultStats = {};
	if (this.payment.method == "paypal") {
		// make some checks only for paypal since 3D cards are secure enough
		if (new Date(user.createdAt).getTime() > Date.now() - 2 * HOUR) {
			other_risk_rating++;
			other_bad.recent_registration = true;
		}

		if (user.risk_rating?.verified_paypal_emails?.includes(this.payment.payment_data?.payment_source.paypal?.email_address)) {
			other_risk_rating -= 4;
			other_good.paypal_email_verified = true;
		}
	}

	// save
	if (!this.risk_rating) this.risk_rating = {};
	this.risk_rating.value = payment_risk_rating + recent_sales_risk_rating + other_risk_rating;
	this.risk_rating.last_check = Date.now();
	this.risk_rating.good = Object.assign(payment_good, other_good);
	this.risk_rating.bad = Object.assign(payment_bad, recent_sales_bad, other_bad);
	this.markModified("risk_rating.good");
	this.markModified("risk_rating.bad");

	await this.save();

	// make decision
	const user_risk_rating = user.risk_rating?.fixed_value ?? user.risk_rating?.value ?? DEFAULT_RISK_SCORE; // from steam + backpack.tf profile
	const total_risk_rating = user_risk_rating + payment_risk_rating + recent_sales_risk_rating;

	return total_risk_rating > MAX_RISK_SCORE;
};

PendingSaleSchema.statics.findByPaymentID = async function (payment_id: string) {
	return await this.findOne({ "payment.payment_id": payment_id });
};
PendingSaleSchema.statics.findByBuyer = async function (buyer: string) {
	return await this.find({ buyer });
};
PendingSaleSchema.statics.removeByID = async function (payment_id: string) {
	await this.deleteOne({ "payment.payment_id": payment_id });
};
PendingSaleSchema.statics.getDailySalesInfo = async function (
	buyer?: string,
	seller?: string,
	methods?: string[],
	min_amount?: number,
	max_amount?: number,
	referred_by?: string
) {
	const query: QueryFilter<PendingSaleDocument> = {};
	if (buyer) query.buyer = buyer;
	if (seller) query["items.seller"] = seller;
	if (methods?.length) query["payment.method"] = { $in: methods as PaymentMethod[] };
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

	return await PendingSale.aggregate(stages);
};
PendingSaleSchema.statics.search = async function (buyer?: string, seller?: string, methods?: string[], min_amount?: number, max_amount?: number, referred_by?: string) {
	const query: QueryFilter<PendingSaleDocument> = {};
	if (buyer) query.buyer = buyer;
	if (seller) query["items.seller"] = seller;
	if (methods) query["payment.method"] = { $in: methods as PaymentMethod[] };
	if (min_amount) query.cents = { $gte: min_amount };
	if (max_amount) {
		if (!query.cents) query.cents = {};
		// @ts-ignore
		query.cents.$lte = max_amount;
	}
	if (referred_by) query["referral.steam_id"] = referred_by;

	const stages: PipelineStage[] = [{ $match: query }, { $sort: { timestamp: -1 } }, { $project: sale_all_projection }];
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

	return await PendingSale.aggregate(stages);
};

let PendingSale: PendingSaleModel;
try {
	PendingSale = model<PendingSaleDocument, PendingSaleModel>("PendingSale");
} catch {
	PendingSale = model<PendingSaleDocument, PendingSaleModel>("PendingSale", PendingSaleSchema);
}

export default PendingSale;
export type PendingSaleType = InferSchemaType<typeof PendingSaleSchema>;

function paymentMethodSupportsChargebacks(sale: PendingSaleDocument): boolean {
	if (sale.payment.method == "crypto") return false;
	if (sale.payment.method != "card") return true;

	const card_payment_method = sale.payment.payment_data?.charge?.payment_method_details?.type;

	const safe_methods = ["wechat_pay", "bancontact", "eps", "ideal", "pix"];
	return !safe_methods.includes(card_payment_method);
}

/**
 * Creates a risk rating for a sale based on the payment method and other factors.
 * @param sale
 * @returns [risk_level, good factors, bad factors]
 */
async function makeSaleRiskRating(user: UserDocument, sale: PendingSaleDocument): Promise<[number, GoodSaleResultStats, BadSaleResultStats]> {
	let sus_level = 0;

	const good: GoodSaleResultStats = {};
	const bad: BadSaleResultStats = {};

	let name = "";
	switch (sale.payment.method) {
		case "card": {
			if (sale.payment.payment_data?.charge) {
				const risk_score = sale.payment.payment_data.charge.outcome?.risk_score;
				if (risk_score !== undefined) {
					if (risk_score >= 10) {
						sus_level += Math.floor(risk_score / 10);
						bad.risk_level = risk_score;
					}
				} else {
					const risk = sale.payment.payment_data.charge.outcome?.risk_level;
					if (risk == "elevated" || risk == "highest") {
						sus_level += 4;
						bad.risk_level = risk;
					}
				}

				if (sale.payment.payment_data.charge.payment_method_details?.card?.three_d_secure?.result == "authenticated") {
					sus_level -= 3;
					good.secured_3d = true;
				}
			}

			name = sale.payment.payment_data?.checkout?.customer_details?.name;
			break;
		}
		case "paypal": {
			sus_level += 1;
			bad.paypal_checkout = true;

			if (sale.payment.payment_data?.payment_source.paypal?.account_status != "VERIFIED") {
				sus_level += 2;
				bad.not_account_verified = true;
			}

			const paypal_name = sale.payment.payment_data?.payer?.name;
			if (paypal_name) name = paypal_name.given_name + " " + paypal_name.surname;
		}
	}

	if (sale.items.find(item => item.sku.includes("ctrade_balance_"))) {
		sus_level += 2;
		bad.is_balance_checkout = true;
	}
	if (sale.cents > CHECK_EXPENSIVE_RISK_SCORE_CENTS) {
		sus_level += 1;
		bad.high_value = true;
	}

	if (name && user.risk_rating?.kyc?.status == "verified") {
		const verified_outputs = user.risk_rating.kyc.data?.verified_outputs;
		if (verified_outputs) {
			const kyc_name = (verified_outputs.first_name ?? "") + " " + (verified_outputs.last_name ?? "");
			if (namesMatch(name, kyc_name)) {
				sus_level -= 10;
				good.kyc_matches_name = true;
			} else {
				sus_level += 2;
				bad.kyc_name_mismatch = true;
			}
		}
	}

	return [sus_level, good, bad];
}
async function makeRecentSalesSusRating(sale: PendingSaleDocument): Promise<[number, BadSaleResultStats]> {
	const bad: BadSaleResultStats = {};

	let total_score = 0;

	const recent_sales = await Sale.find({ buyer: sale.buyer, timestamp: { $gte: Date.now() - DAY } });

	let completed_volume = 0;
	for (const sale of recent_sales) {
		if (finished_sale_states.includes(sale.status)) completed_volume += sale.cents;
		else if (sale.status == "review") {
			total_score += 10; // if any sale is under review, also hold this sale
			bad.other_sale_review = true;
		}
	}

	const volume_sus_score = Math.floor(completed_volume / EXTRA_RISK_SCORE_PER_RECENT_BUY_CENTS);
	const attempt_sus_score = Math.floor(recent_sales.length / EXTRA_RISK_SCORE_PER_RECENT_CHECKOUTS);

	if (volume_sus_score > 0) {
		total_score += volume_sus_score;
		bad.recent_sale_volume = completed_volume;
	}
	if (attempt_sus_score > 0) {
		total_score += attempt_sus_score;
		bad.recent_sale_attempts = recent_sales.length;
	}

	total_score += volume_sus_score + attempt_sus_score;

	return [total_score, bad];
}
