"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ListingDetailsResponse = exports.ListingSummaryResponse = exports.ItemCountByPrice = exports.UserListings = void 0;
exports.UserListings = {
    type: "object",
    properties: {
        listings: {
            type: "array",
            items: {
                $ref: "#/components/schemas/ItemDisplay"
            }
        },
        more: {
            type: "boolean"
        },
        last_group: {
            type: "string"
        }
    },
    required: ["listings", "more"]
};
exports.ItemCountByPrice = {
    type: "object",
    properties: {
        cents: {
            type: "number"
        },
        count: {
            type: "number"
        }
    },
    required: ["cents", "count"]
};
exports.ListingSummaryResponse = {
    type: "array",
    items: {
        $ref: "#/components/schemas/ItemCountByPrice"
    }
};
exports.ListingDetailsResponse = {
    type: "array",
    items: {
        type: "object",
        properties: {
            cents: {
                type: "number"
            },
            item: {
                $ref: "#/components/schemas/ItemTraits"
            }
        },
        required: ["cents", "item"]
    }
};
