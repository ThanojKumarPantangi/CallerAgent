import { describe, expect, it } from "vitest";
import { getLanguageByCode, getLanguageByDigit, SUPPORTED_LANGUAGES } from "../src/config/languages.js";

describe("languages", () => {
  it("supports all 6 requested languages", () => {
    expect(SUPPORTED_LANGUAGES.map((l) => l.name)).toEqual([
      "English",
      "Hindi",
      "Telugu",
      "Tamil",
      "Kannada",
      "Malayalam",
    ]);
  });

  it("maps digits 1-6 and falls back to English", () => {
    expect(getLanguageByDigit("1").code).toBe("en-IN");
    expect(getLanguageByDigit("2").code).toBe("hi-IN");
    expect(getLanguageByDigit("3").code).toBe("te-IN");
    expect(getLanguageByDigit("4").code).toBe("ta-IN");
    expect(getLanguageByDigit("5").code).toBe("kn-IN");
    expect(getLanguageByDigit("6").code).toBe("ml-IN");
    expect(getLanguageByDigit("9").code).toBe("en-IN");
    expect(getLanguageByCode("te-IN").name).toBe("Telugu");
  });
});
