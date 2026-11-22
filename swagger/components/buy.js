"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BuyResponse = exports.BuyBody = void 0;
exports.BuyBody = {
    type: "object",
    properties: {
        specific_items: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    id: {
                        type: "string"
                    },
                    expected_price: {
                        type: "number"
                    }
                },
                required: ["id", "expected_price"]
            }
        },
        generic_items: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    sku: {
                        type: "string"
                    },
                    amount: {
                        type: "number"
                    },
                    max_price: {
                        type: "number"
                    }
                },
                required: ["sku", "amount", "max_price"]
            }
        },
        auto_withdraw: {
            type: "boolean"
        },
        indempotency_key: {
            type: "string"
        }
    },
    required: ["specific_items", "generic_items"]
};
exports.BuyResponse = {
    type: "object",
    properties: {
        bought_items: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    full_name: {
                        type: "string"
                    },
                    sku: {
                        type: "string"
                    },
                    item: {
                        $ref: "#/components/schemas/ItemTraits"
                    },
                    cents: {
                        type: "number"
                    }
                }
            }
        },
        missing_items: {
            type: "array",
            items: {
                oneOf: [
                    {
                        type: "object",
                        properties: {
                            id: {
                                type: "string"
                            },
                            expected_price: {
                                type: "number"
                            }
                        }
                    },
                    {
                        type: "object",
                        properties: {
                            sku: {
                                type: "string"
                            },
                            amount: {
                                type: "number"
                            },
                            max_price: {
                                type: "number"
                            }
                        },
                        example: {
                            sku: "string",
                            amount: 0,
                            max_price: 0
                        }
                    }
                ]
            }
        },
        order_id: {
            type: "string"
        }
    },
    required: ["bought_items", "missing_items", "order_id"]
};
