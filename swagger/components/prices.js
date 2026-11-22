"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PriceUpdateResponse = exports.PriceUpdates = void 0;
const PriceUpdate = {
    oneOf: [
        {
            type: "object",
            properties: {
                item_id: {
                    type: "string"
                },
                cents: {
                    type: "number"
                }
            },
            required: ["item_id", "cents"]
        },
        {
            type: "object",
            properties: {
                sku: {
                    type: "string"
                },
                cents: {
                    type: "number"
                },
                pricing_group: {
                    type: "number"
                }
            },
            required: ["sku", "cents"]
        }
    ]
};
exports.PriceUpdates = {
    type: "array",
    items: PriceUpdate,
    maxItems: 200
};
const FailedPriceUpdate = {
    allOf: [
        PriceUpdate,
        {
            type: "object",
            properties: {
                error: {
                    type: "string"
                }
            },
            required: ["error"]
        }
    ]
};
exports.PriceUpdateResponse = {
    type: "object",
    description: "The ids of items that were updated and the updates that failed with error reasons.",
    properties: {
        updated: {
            type: "array",
            items: {
                type: "string"
            }
        },
        failed: {
            type: "array",
            items: FailedPriceUpdate
        }
    },
    required: ["updated", "failed"]
};
