import { findHome } from "../../../lib/helper/ai.js";
import { aiRoute } from "../../../lib/helper/guard.js";

export const maxDuration = 60;
export const POST = (req) => aiRoute(req, "home", 80, (text) => findHome(text));
