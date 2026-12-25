import "server-only";
import { createSarvam } from "@vakta/sarvam";
import { settings } from "./settings";

export const getSarvam = () => createSarvam(settings("SARVAM_API_KEY").SARVAM_API_KEY);
