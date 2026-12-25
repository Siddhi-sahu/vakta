import { cleanText, isLanguage, LANGUAGES, LIMITS } from "@vakta/core";
import { ApiProblem } from "@/lib/problem";
import { privateRoute, readJson } from "@/lib/route";
import { getSarvam } from "@/lib/sarvam";
import { withinLimit } from "@/lib/usage";

export const POST = privateRoute(async (user, request) => {
  const { text: given, language } = await readJson(request);
  const text = cleanText(given, LIMITS.speech);
  if (!text || !isLanguage(language)) throw new ApiProblem("invalid");
  const audio = await withinLimit(user.id, "read_aloud", () => getSarvam().speak(text, LANGUAGES[language].tag));
  return new Response(audio, { headers: { "content-type": "audio/mpeg" } });
});
