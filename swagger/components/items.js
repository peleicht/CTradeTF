"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ItemTraits = exports.BaseItem = exports.ItemDisplay = void 0;
exports.ItemDisplay = {
    type: "object",
    properties: {
        name: {
            type: "string"
        },
        cents: {
            type: "number"
        },
        img: {
            type: "string"
        },
        item: {
            $ref: "#/components/schemas/ItemTraits"
        },
        count: {
            type: "number"
        },
        all_traits: {
            type: "array",
            items: {
                $ref: "#/components/schemas/ItemTraits"
            }
        },
        pricing_group: {
            type: "number"
        },
        pending: {
            type: "string"
        },
        last_price_update: {
            type: "number"
        }
    },
    required: ["name", "cents", "img", "item"]
};
exports.BaseItem = {
    type: "object",
    properties: {
        steam_id: {
            type: "string"
        },
        cents: {
            type: "number"
        },
        item: {
            $ref: "#/components/schemas/ItemTraits"
        }
    },
    required: ["steam_id", "cents", "item"]
};
exports.ItemTraits = {
    type: "object",
    properties: {
        def_index: {
            type: "number"
        },
        quality: {
            type: "number"
        },
        name: {
            type: "string"
        },
        id: {
            type: "string"
        },
        craftable: {
            type: "boolean"
        },
        killstreak: {
            type: "number"
        },
        killstreak_sheen: {
            type: "number"
        },
        killstreaker: {
            type: "number"
        },
        australium: {
            type: "boolean"
        },
        festivized: {
            type: "boolean"
        },
        unusual: {
            type: "number"
        },
        texture: {
            type: "number"
        },
        wear: {
            type: "number"
        },
        strange: {
            type: "boolean"
        },
        tradable: {
            type: "boolean"
        },
        paint: {
            type: "number"
        },
        spells: {
            type: "array",
            items: {
                type: "number"
            }
        },
        strange_parts: {
            type: "array",
            items: {
                type: "number"
            }
        },
        usable: {
            type: "boolean"
        },
        max_uses: {
            type: "number"
        },
        remaining_uses: {
            type: "number"
        },
        item_number: {
            type: "number"
        },
        target_def_index: {
            type: "number"
        },
        input_items: {
            type: "array",
            items: {
                type: "string"
            }
        },
        output_item: {
            type: "object",
            properties: {
                def_index: {
                    type: "number"
                },
                quality: {
                    type: "number"
                },
                item: {
                    type: "object"
                }
            }
        },
        type: {
            type: "string"
        },
        needs_the: {
            type: "boolean"
        },
        never_tradable: {
            type: "boolean"
        },
        img: {
            type: "string"
        }
    },
    required: ["def_index", "quality", "name", "id", "img"]
};
