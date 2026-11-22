import { ADMIN_STEAM_ID, DEFAULT_MAX_SHELF_SPACE, DEFAULT_WITHDRAWAL_LIMIT, RISK_CHECK_FREQUENCY, SELLER_FEE } from "@/api/config";
import { doProfileCheck } from "@/lib/server/account_checks";
import { domain } from "@/lib/shared/util";
import EBans, { INVISIBLE_BANS } from "@/types/enums/EBans";
import ELogLevel from "@/types/enums/ELogLevel";
import ERoles from "@/types/enums/ERoles";
import { IUser, PersonalUserInfo, SteamPlayerData, UserInfo } from "@/types/users";
import crypto from "crypto";
import { ClientSession, Document, InferSchemaType, Model, PipelineStage, Schema, model } from "mongoose";
import "."; // ensure db connection is made
import Blacklist from "./Blacklist";
import Logs from "./Logs";
import MongoItem from "./MongoItem";
import PendingSale from "./PendingSale";
import { API_KEY_PREFIX_LENGTH, HASHED_API_KEY_LENGTH } from "./config";
import { makeUserReferralCode } from "@/lib/server/llm";

const BP_BAN_REASON = "Banned on backpack.tf";

export interface UserDocument extends IUser, Document {
	toUserInfo(): UserInfo;
	toPersonalUserInfo(): PersonalUserInfo;
	syncUserInfo(steam_data: SteamPlayerData): Promise<UserDocument>;
	getFee(): number;
	registerAPIKey(): Promise<string>;
	deleteAPIKey(): Promise<void>;
	generateNewReferralCode(): Promise<string>;
	doAsyncSusCheckIfNecessary(): Promise<void>;
	doRiskCheckIfNecessary(): Promise<void>;
	applyBan(ban: EBans): Promise<void>;
}
interface UserModel extends Model<UserDocument> {
	createUser(steam_data: SteamPlayerData, referred_by?: string, is_temp_data?: boolean): Promise<UserDocument>;
	getUserBySteamId(steam_id: string, session?: ClientSession): Promise<UserDocument | undefined>;
	getUserByAPIKey(api_key?: string): Promise<UserDocument | undefined>;
	search(name: string, sort: string, reverted: boolean, skip: number, limit: number): Promise<IUser[]>;
}

const userSchema: Schema<UserDocument> = new Schema(
	{
		steam_id: {
			type: String,
			required: true,
			index: true
		},
		username: {
			type: String,
			required: true
		},
		balance: {
			type: Number,
			default: 0
		},
		bought_balance: Number,
		avatar_small: {
			type: String,
			required: true
		},
		avatar_large: {
			type: String,
			required: true
		},
		trade_url: String,
		api_key: {
			type: {
				prefix: {
					type: String,
					required: true,
					index: true
				},
				hash: {
					type: String,
					required: true
				}
			},
			_id: false,
			required: false
		},
		emails: {
			type: [String],
			default: []
		},
		phone: String,
		fixed_fee: Number,
		fees_paid: {
			type: Number,
			default: 0
		},
		roles: {
			type: [String],
			default: [ERoles.USER]
		},
		shelf_space: {
			type: Number,
			default: DEFAULT_MAX_SHELF_SPACE
		},
		withdrawal_limit: {
			type: Number,
			default: DEFAULT_WITHDRAWAL_LIMIT
		},
		risk_rating: {
			type: {
				value: {
					type: Number,
					required: true
				},
				good: Schema.Types.Mixed,
				bad: Schema.Types.Mixed,
				last_check: {
					type: Number,
					default: 0
				},
				fixed_value: Number,
				verified_paypal_emails: [String],
				customer_names: [String],
				kyc: {
					type: {
						status: {
							type: String,
							enum: ["required", "pending", "verified", "failed", "cancelled"],
							required: true
						},
						data: {
							type: Schema.Types.Mixed,
							required: false
						},
						request_selfie: {
							type: Boolean,
							required: false
						},
						demanded_at: {
							type: Number,
							required: false
						},
						order_cents: {
							type: Number,
							required: false
						}
					},
					_id: false,
					required: false
				}
			},
			_id: false,
			required: false
		},
		known_ips: {
			type: [String],
			default: []
		},
		bans: {
			type: [String],
			default: []
		},
		ban_reason: String,
		ban_expires: Number,
		external_bans: {
			type: [String],
			default: []
		},
		warnings: {
			type: [String],
			default: []
		},
		has_not_withdrawn_items: Boolean,
		unread_support_tickets: String,
		kick_session_before: Number,
		pending_email: {
			type: {
				email: {
					type: String,
					required: true
				},
				token: {
					type: String,
					required: true
				}
			},
			_id: false,
			required: false
		},
		address: {
			type: {
				name: {
					type: String,
					required: true
				},
				line_1: String,
				line_2: String,
				line_3: String,
				email: String
			},
			_id: false,
			required: false
		},
		used_promo_codes: {
			type: [String],
			default: []
		},
		alias: String,
		display_name: String,
		hide_display_name: {
			type: Boolean,
			default: false
		},
		mod_note: String,
		is_whitelisted: Boolean,
		automatic_payout: {
			type: {
				method: {
					type: String,
					required: true,
					index: true
				},
				paypal_email: String,
				wise_account_id: Number,
				crypto_currency: String,
				crypto_network: String,
				crypto_address: String,
				min_balance: {
					type: Number,
					default: 0
				},
				min_amount: {
					type: Number,
					default: 0
				},
				max_key_price: Number,
				key_purchase_time: Number
			},
			_id: false,
			required: false
		},
		referred_by: String,
		referral_code: {
			type: String,
			index: true
		},
		is_temp_data: {
			type: Boolean,
			index: true
		}
	},
	{
		timestamps: true,
		versionKey: false
	}
);
if (process.env.NODE_ENV == "development") userSchema.index({ username: "text", steam_id: "text" });

userSchema.methods.toUserInfo = function () {
	const visible_bans = (this.bans ?? []).filter((b: EBans) => !INVISIBLE_BANS.includes(b));
	const ban_reason = visible_bans.length ? this.ban_reason : undefined;
	const ban_expires = visible_bans.length ? this.ban_expires : undefined;

	return {
		steam_id: this.steam_id,
		username: this.username,
		avatar_small: this.avatar_small,
		avatar_large: this.avatar_large,
		created_at: this.createdAt.getTime(),
		bans: visible_bans,
		roles: this.roles ?? [],
		ban_reason: ban_reason,
		ban_expires: ban_expires,
		display_name: this.display_name
	};
};
userSchema.methods.toPersonalUserInfo = function () {
	return {
		...this.toUserInfo(),
		balance: this.balance,
		trade_url: this.trade_url,
		emails: this.emails ?? [],
		phone: this.phone,
		fixed_fee: this.fixed_fee,
		api_key_prefix: this.api_key?.prefix,
		shelf_space: this.shelf_space || DEFAULT_MAX_SHELF_SPACE,
		warnings: this.warnings,
		has_not_withdrawn_items: this.has_not_withdrawn_items,
		unread_support_tickets: this.unread_support_tickets,
		referred_by: this.referred_by,
		referral_code: this.referral_code,
		kyc: {
			status: this.risk_rating?.kyc?.status,
			order_cents: this.risk_rating?.kyc?.order_cents
		}
	};
};
userSchema.methods.syncUserInfo = async function (steam_data: SteamPlayerData) {
	let changed = false;
	if (this.username != steam_data.personaname) {
		this.username = steam_data.personaname;
		changed = true;
	}
	if (this.avatar_small != steam_data.avatarmedium) {
		this.avatar_small = steam_data.avatarmedium;
		this.avatar_large = steam_data.avatarfull;
		changed = true;
	}

	if (changed) {
		this.is_temp_data = false;
		await this.save();
	}

	return this;
};
userSchema.methods.doAsyncSusCheckIfNecessary = async function () {
	if (!isSusCheckNecessary(this as UserDocument)) return;

	await fetch(domain() + "/api/private/service/async-risk-check?steam_id=" + this.steam_id, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${process.env.CRON_SECRET}`,
			"Content-Type": "application/json"
		}
	}).catch();
};
userSchema.methods.doRiskCheckIfNecessary = async function () {
	if (!isSusCheckNecessary(this as UserDocument)) return;

	const result = await doProfileCheck(this.steam_id);
	if (!result) return;

	const [new_risk_rating, external_bans] = result;
	if (new_risk_rating) {
		if (!this.risk_rating) this.risk_rating = { value: 0, last_check: 0 };
		this.risk_rating.value = new_risk_rating.value;
		this.risk_rating.last_check = new_risk_rating.last_check;
		this.risk_rating.good = new_risk_rating.good;
		this.risk_rating.bad = new_risk_rating.bad;

		if (this.risk_rating?.kyc?.status == "verified") {
			this.risk_rating.value -= 3;
			this.risk_rating.good = { ...this.risk_rating.good, kyc_successful: true };
		}
		if (this.risk_rating?.customer_names?.length > 1) {
			this.risk_rating.value += this.risk_rating.customer_names.length;
			this.risk_rating.bad = { ...this.risk_rating.bad, customer_names: this.risk_rating.customer_names };
		}

		this.markModified("risk_rating.good");
		this.markModified("risk_rating.bad");
	}

	const unduplicated_bans = new Set(this.external_bans.concat(external_bans));
	// sync ban with backpack
	const bp_ban_managed = this.ban_reason === BP_BAN_REASON;
	if (this.risk_rating?.bad?.bp_scammer_banned && (!this.bans.includes(EBans.ALL) || bp_ban_managed)) {
		if (!this.bans.includes(EBans.ALL)) this.bans.push(EBans.ALL);
		this.ban_reason = BP_BAN_REASON;
		this.ban_expires = this.risk_rating.bad.bp_ban_expires;
	} else if (!this.risk_rating?.bad?.bp_scammer_banned && this.bans.includes(EBans.ALL) && bp_ban_managed) {
		this.bans = this.bans.filter((b: EBans) => b != EBans.ALL);
		this.ban_reason = undefined;
		this.ban_expires = undefined;
	}

	this.external_bans = Array.from(unduplicated_bans);

	await this.save();
};
function isSusCheckNecessary(user: IUser) {
	if (!user.risk_rating) return true;
	if (user.risk_rating.fixed_value !== undefined) return false;
	if (user.risk_rating.value <= -2) return false;
	if (user.risk_rating.last_check < Date.now() - RISK_CHECK_FREQUENCY) return true;

	return false;
}

userSchema.methods.applyBan = async function (ban: EBans) {
	try {
		switch (ban) {
			case EBans.ALL:
				await Promise.all([buyingBan(this as UserDocument), sellingBan(this as UserDocument), apiBan(this as UserDocument)]);
				break;
			case EBans.BUYING:
				await buyingBan(this as UserDocument);
				break;
			case EBans.SELLING:
				await sellingBan(this as UserDocument);
				break;
			case EBans.API:
				apiBan(this as UserDocument);
				break;
			case EBans.LOGIN:
				loginBan(this as UserDocument);
				break;
			case EBans.WITHDRAW:
				//TODO cancel outgoing trades
				break;
		}

		if (!this.bans.includes(ban)) this.bans.push(ban);
		await this.save();
	} catch (e) {
		Logs.log("system", "ban_fail", this.steam_id + " " + ban + " " + e, ELogLevel.ERROR);
	}

	async function buyingBan(user: UserDocument) {
		const pending_sales = await PendingSale.find({ buyer: user.steam_id });
		for (const sale of pending_sales) await sale.expire();
	}
	async function sellingBan(user: UserDocument) {
		await MongoItem.updateMany({ seller: user.steam_id }, { $set: { cents: 0 } });
		await MongoItem.updateMany({ seller: user.steam_id, "pending.previous_cents": { $exists: true } }, { $set: { "pending.previous_cents": 0 } });
	}
	function apiBan(user: UserDocument) {
		user.api_key = undefined;
	}
	function loginBan(user: UserDocument) {
		user.kick_session_before = Date.now();
	}
};

userSchema.methods.getFee = function () {
	if (this.fixed_fee !== undefined) return this.fixed_fee;

	const has_api_key = this.api_key !== undefined;
	if (has_api_key) return SELLER_FEE + 0.01;

	return SELLER_FEE;
};

userSchema.methods.registerAPIKey = async function () {
	const key = crypto.randomUUID().replaceAll("-", "");

	this.api_key = {
		prefix: key.slice(0, API_KEY_PREFIX_LENGTH),
		hash: hashKey(key)
	};

	await this.save();

	return key;
};
userSchema.methods.deleteAPIKey = async function () {
	this.api_key = undefined;

	await this.save();
};
userSchema.methods.generateNewReferralCode = async function () {
	let code: string | undefined = undefined;
	if (this.username) code = await makeUserReferralCode(this.username);

	if (!code) code = makeRandomCode();
	if (code.length < 5 || code.length > 14) {
		Logs.log(this.steam_id, "referral_code_wrong_length", this.username + " -> " + code, ELogLevel.WARN);
		code = makeRandomCode();
	}

	code = code.toUpperCase();
	while (await User.findOne({ steam_id: { $ne: this.steam_id }, referral_code: code })) code = makeRandomCode();

	this.referral_code = code.toUpperCase();
	await this.save();

	Logs.log(this.steam_id, "new_referral_code", this.username + " -> " + code, ELogLevel.INFO);

	return code;

	function makeRandomCode() {
		return crypto.randomBytes(4).toString("hex").toUpperCase();
	}
};

userSchema.statics.createUser = async function (steam_data: SteamPlayerData, referred_by?: string, is_temp_data?: boolean) {
	const user = new User({
		steam_id: steam_data.steamid,
		username: steam_data.personaname,
		avatar_small: steam_data.avatarmedium,
		avatar_large: steam_data.avatarfull,
		roles: [ERoles.USER],
		referred_by,
		is_temp_data
	});

	if (ADMIN_STEAM_ID == steam_data.steamid) {
		user.roles.push(ERoles.ADMIN);
		user.roles.push(ERoles.MODERATOR);
	}

	const blacklisted = await Blacklist.getBlacklisted(user.steam_id);
	if (blacklisted) {
		user.bans.push(EBans.ALL);
		Blacklist.removeBlacklisted(user.steam_id);
	}

	await user.save();

	Logs.log(user.steam_id, "registration");

	return user;
};
userSchema.statics.getUserBySteamId = async function (steam_id: string, session?: ClientSession) {
	const user = await User.findOne({ steam_id }, null, { session });
	if (user?.alias) return await User.findOne({ steam_id: user.alias }, null, { session });
	return user;
};
userSchema.statics.getUserByAPIKey = async function (api_key?: string) {
	if (!api_key) return null;

	const prefix = api_key.slice(0, API_KEY_PREFIX_LENGTH);
	const potential_users = await User.find({ "api_key.prefix": prefix });

	for (const user of potential_users) {
		if (validateKey(api_key, user.api_key!.hash)) return user;
	}
};
userSchema.statics.search = async function (name: string, sort: string, reverted: boolean, skip: number, limit: number) {
	const stages: PipelineStage[] = [];

	if (sort === "item_count") {
		stages.push(
			{
				$lookup: {
					from: "items",
					localField: "steam_id",
					foreignField: "steam_id",
					as: "user_items"
				}
			},
			{
				$addFields: {
					item_count: { $size: "$user_items" } // Count the number of items for each user
				}
			},
			{
				$match: {
					item_count: { $gt: 0 } // Only include users with items
				}
			},
			{
				$sort: {
					item_count: reverted ? 1 : -1 // Sort by item_count
				}
			},
			{
				$project: {
					user_items: 0,
					item_count: 0
				}
			}
		);
	} else {
		stages.push({
			$sort: {
				[sort || "createdAt"]: reverted ? 1 : -1
			}
		});
	}

	stages.push(
		{
			$skip: skip
		},
		{
			$limit: limit
		},
		{
			$project: {
				_id: 0
			}
		}
	);

	if (name) {
		if (process.env.NODE_ENV == "production") {
			stages.unshift({
				$search: {
					index: "users",
					compound: {
						should: [
							{
								autocomplete: {
									query: name,
									path: "username"
								}
							},
							{
								autocomplete: {
									query: name,
									path: "steam_id"
								}
							}
						]
					}
				}
			});
		} else {
			stages.unshift({
				$match: {
					$or: [{ username: { $regex: name, $options: "i" } }, { steam_id: { $regex: name, $options: "i" } }]
				}
			});
		}
	}

	return await User.aggregate(stages);
};
function validateKey(api_key: string, hashed_api_key: string) {
	return hashKey(api_key) == hashed_api_key;
}
function hashKey(api_key: string) {
	return crypto.createHash("sha512").update(api_key).digest("hex").slice(0, HASHED_API_KEY_LENGTH);
}

let User: UserModel;
try {
	User = model("User") as unknown as UserModel; //nextjs hot reload might already have created the model
} catch (e) {
	User = model<UserDocument, UserModel>("User", userSchema);
}
export default User;
export type UserType = InferSchemaType<typeof userSchema>;
