import { importJSON } from "@/item/server/lib";
import { Enum } from "../types";

export default importJSON("/shared/enums/EUnusualEffects.json") as Enum;
