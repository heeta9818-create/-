import { sizeKeys } from "../../../lib/helper/catalog.js";
import { parseWish } from "../../../lib/helper/ai.js";
import { cleanPick } from "../../../lib/helper/calc.js";
import { aiRoute } from "../../../lib/helper/guard.js";

export const maxDuration = 60;
export const POST = (req) => aiRoute(req, "parse", 500, (text, body) =>
  parseWish(text, { pick: cleanPick(body.pick), size: [0, ...sizeKeys].includes(body.size) ? body.size : null }));
