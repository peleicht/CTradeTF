export * as responses from "./responses";
import * as buy from "./buy";
import * as prices from "./prices";
import * as listings from "./listings";
import * as users from "./users";
import * as items from "./items";
import * as sales from "./sales";

export const schemas = { ...buy, ...prices, ...listings, ...users, ...items, ...sales };
