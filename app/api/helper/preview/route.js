import { json, previewRoute } from "../../../lib/helper/guard.js";

export const maxDuration = 120;
export const POST = (req) => previewRoute(req).catch(() => json({ error: "failed" }, 500));
