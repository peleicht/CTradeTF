"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PayoutListResponse = exports.PayoutDisplay = exports.PayoutStatus = exports.InitPayoutBody = exports.WithdrawResponse = exports.WithdrawBody = exports.BotResponse = exports.PersonalUserInfo = exports.UserInfo = void 0;
exports.UserInfo = {
    type: "object",
    properties: {
        steam_id: {
            type: "string"
        },
        username: {
            type: "string"
        },
        avatar_small: {
            type: "string"
        },
        avatar_large: {
            type: "string"
        },
        created_at: {
            type: "number"
        },
        bans: {
            type: "array",
            items: {
                type: "string"
            }
        },
        ban_reason: {
            type: "string",
            nullable: true
        },
        ban_expires: {
            type: "number",
            nullable: true
        }
    },
    required: ["steam_id", "username", "avatar_small", "avatar_large", "created_at", "bans"]
};
exports.PersonalUserInfo = {
    type: "object",
    properties: Object.assign({
        balance: {
            type: "number"
        },
        trade_url: {
            type: "string",
            nullable: true
        },
        emails: {
            type: "array",
            items: {
                type: "string"
            }
        },
        phone: {
            type: "string",
            nullable: true
        },
        roles: {
            type: "array",
            items: {
                type: "string"
            }
        },
        shelf_space: {
            type: "number"
        },
        ban_reason: {
            type: "string",
            nullable: true
        },
        ban_expires: {
            type: "number",
            nullable: true
        },
        has_not_withdrawn_items: {
            type: "boolean",
            nullable: true
        },
        unread_support_tickets: {
            type: "string",
            nullable: true
        }
    }, exports.UserInfo.properties),
    required: ["steam_id", "username", "avatar_small", "avatar_large", "created_at", "bans", "balance", "emails", "roles", "shelf_space"]
};
exports.BotResponse = {
    type: "object",
    properties: {
        bot_id: {
            type: "number"
        },
        steam_id: {
            type: "string"
        },
        trade_url: {
            type: "string"
        }
    },
    required: ["bot_id", "steam_id", "trade_url"]
};
exports.WithdrawBody = {
    type: "object",
    properties: {
        item_ids: {
            type: "array",
            items: {
                type: "string"
            }
        }
    },
    required: ["item_ids"]
};
exports.WithdrawResponse = {
    type: "array",
    items: {
        type: "object",
        properties: {
            trade_id: {
                type: "string",
                nullable: true
            },
            failure_reason: {
                type: "string",
                nullable: true
            }
        }
    }
};
exports.InitPayoutBody = {
    oneOf: [
        {
            type: "object",
            properties: {
                method: {
                    type: "string",
                    enum: ["paypal"]
                },
                email: {
                    type: "string"
                },
                amount: {
                    type: "number"
                }
            },
            required: ["method", "email", "amount"]
        },
        {
            type: "object",
            properties: {
                method: {
                    type: "string",
                    enum: ["crypto"]
                },
                amount: {
                    type: "number"
                },
                currency: {
                    type: "string",
                    enum: ["USDC"]
                },
                network: {
                    type: "string",
                    enum: ["BASE"]
                },
                address: {
                    type: "string"
                }
            },
            required: ["method", "amount", "currency", "network", "address"]
        }
    ]
};
exports.PayoutStatus = {
    type: "integer",
    enum: [0, 1, 2, 3, 4, 5, 6],
    description: "0=PENDING, 2=CANCELLED, 3=FAILED, 4=UNDER_CONSTRUCTION, 5=SENT, 6=SENDING."
};
exports.PayoutDisplay = {
    type: "object",
    properties: {
        id: { type: "string" },
        steam_id: { type: "string" },
        amount: { type: "number" },
        currency: { type: "string" },
        fee: { type: "number" },
        method: { type: "string", enum: ["paypal", "crypto"] },
        timestamp: { type: "number" },
        status: { $ref: "#/components/schemas/PayoutStatus" },
        info: {
            oneOf: [
                {
                    type: "object",
                    properties: {
                        paypal_email: { type: "string" }
                    },
                    required: ["paypal_email"]
                },
                {
                    type: "object",
                    properties: {
                        crypto_currency: { type: "string" },
                        crypto_network: { type: "string" },
                        crypto_address: { type: "string" },
                        converted_currency_estimate: { type: "number" },
                        fee_estimate: { type: "number" },
                        tx_hash: { type: "string" }
                    },
                    required: ["crypto_currency", "crypto_network", "crypto_address"]
                }
            ]
        },
        locked: { type: "boolean" }
    },
    required: ["id", "steam_id", "amount", "fee", "method", "timestamp", "status"]
};
exports.PayoutListResponse = {
    type: "object",
    properties: {
        payouts: {
            type: "array",
            items: { $ref: "#/components/schemas/PayoutDisplay" }
        },
        more: {
            type: "boolean"
        }
    },
    required: ["payouts", "more"]
};
