"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SalesSearchResult = exports.PurchasesSearchResult = void 0;
exports.PurchasesSearchResult = {
    type: "object",
    properties: {
        sales: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    buyer: {
                        type: "string"
                    },
                    cents: {
                        type: "number"
                    },
                    auto_withdraw: {
                        type: "boolean"
                    },
                    status: {
                        type: "string"
                    },
                    timestamp: {
                        type: "number"
                    },
                    items: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                sku: {
                                    type: "string"
                                },
                                price_per_item: {
                                    type: "number"
                                },
                                ids: {
                                    type: "array",
                                    items: {
                                        type: "string"
                                    }
                                },
                                item: {
                                    type: "object",
                                    properties: {
                                        name: {
                                            type: "string"
                                        },
                                        img: {
                                            type: "string"
                                        }
                                    }
                                },
                                from_promo: {
                                    type: "boolean"
                                }
                            },
                            required: ["sku", "price_per_item", "ids", "item"]
                        }
                    },
                    payment: {
                        type: "object",
                        properties: {
                            method: {
                                type: "string"
                            },
                            from_balance: {
                                type: "number"
                            },
                            keys: {
                                type: "number"
                            }
                        },
                        required: ["method", "from_balance"]
                    },
                    promo_codes: {
                        type: "object",
                        properties: {
                            code: {
                                type: "string"
                            },
                            extra_items: {
                                type: "array",
                                items: {
                                    type: "object",
                                    properties: {
                                        sku: {
                                            type: "string"
                                        },
                                        max_price: {
                                            type: "number"
                                        },
                                        value: {
                                            type: "number"
                                        }
                                    },
                                    required: ["sku"]
                                }
                            },
                            discount: {
                                type: "number"
                            },
                            one_time_use: {
                                type: "boolean"
                            },
                            description: {
                                type: "string"
                            }
                        },
                        required: ["code", "description"]
                    },
                    trade_ids: {
                        type: "array",
                        items: {
                            type: "string"
                        }
                    }
                },
                required: ["buyer", "cents", "timestamp", "items", "payment"]
            }
        },
        more: {
            type: "boolean"
        }
    },
    required: ["sales", "more"]
};
exports.SalesSearchResult = {
    type: "object",
    properties: {
        sales: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    cents: {
                        type: "number"
                    },
                    fee: {
                        type: "number"
                    },
                    timestamp: {
                        type: "number"
                    },
                    items: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                sku: {
                                    type: "string"
                                },
                                price_per_item: {
                                    type: "number"
                                },
                                fee_per_item: {
                                    type: "number"
                                },
                                ids: {
                                    type: "array",
                                    items: {
                                        type: "string"
                                    }
                                },
                                item: {
                                    type: "object",
                                    properties: {
                                        name: {
                                            type: "string"
                                        },
                                        img: {
                                            type: "string"
                                        }
                                    }
                                }
                            },
                            required: ["sku", "price_per_item", "fee_per_item", "ids", "item"]
                        }
                    }
                },
                required: ["cents", "fee", "timestamp", "items"]
            }
        },
        more: {
            type: "boolean"
        }
    },
    required: ["sales", "more"]
};
