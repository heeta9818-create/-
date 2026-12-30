import { parseWish } from "../../../lib/helper/ai.js";
import { cleanPick } from "../../../lib/helper/calc.js";
import { aiRoute } from "../../../lib/helper/guard.js";
import { cleanUnknown } from "../../../lib/helper/text.js";

export const maxDuration = 60;
export const POST = (req) => aiRoute(req, "parse", 500, (text, body) =>
  parseWish(text, { pick: cleanPick(body.pick), size: [0, 24, 30].includes(body.size) ? body.size : null, unknown: cleanUnknown(body.unknown) }));
