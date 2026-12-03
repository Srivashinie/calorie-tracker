import { ApiError } from "@google/genai";
import { describe, expect, it, vi } from "vitest";
import { createGeminiParser, isTransient, type GenerateFn } from "./gemini";
import { ParserError } from "./types";

const OK = JSON.stringify({ items: [] });
const busy = () => new ApiError({ message: "high demand", status: 503 });

/** Builds a parser with a scripted fake model and instant sleeps. */
function setup(script: Array<string | Error>, fallbackModel?: string) {
  const calls: string[] = [];
  const sleeps: number[] = [];
  const generate: GenerateFn = async (model) => {
    calls.push(model);
    const next = script.shift();
    if (next === undefined) throw new Error("script exhausted");
    if (next instanceof Error) throw next;
    return next;
  };
  const parser = createGeminiParser({
    apiKey: "test",
    model: "main",
    fallbackModel,
    generate,
    sleep: async (ms) => void sleeps.push(ms),
  });
  return { parser, calls, sleeps };
}

// Keep test output clean.
vi.spyOn(console, "warn").mockImplementation(() => {});
vi.spyOn(console, "error").mockImplementation(() => {});

describe("Gemini parser retries", () => {
  it("succeeds immediately without retrying", async () => {
    const { parser, calls, sleeps } = setup([OK]);
    await expect(parser.parse("eggs")).resolves.toEqual({ items: [] });
    expect(calls).toEqual(["main"]);
    expect(sleeps).toEqual([]);
  });

  it("retries a 503 and then succeeds", async () => {
    const { parser, calls, sleeps } = setup([busy(), OK]);
    await expect(parser.parse("eggs")).resolves.toEqual({ items: [] });
    expect(calls).toEqual(["main", "main"]);
    expect(sleeps).toEqual([1000]);
  });

  it("gives up after 3 attempts with 1s and 2s waits → 'unavailable'", async () => {
    const { parser, calls, sleeps } = setup([busy(), busy(), busy()]);
    await expect(parser.parse("eggs")).rejects.toMatchObject({ kind: "unavailable" });
    expect(calls).toEqual(["main", "main", "main"]);
    expect(sleeps).toEqual([1000, 2000]);
  });

  it("does not retry a 429 (quota)", async () => {
    const { parser, calls } = setup([new ApiError({ message: "quota", status: 429 })]);
    await expect(parser.parse("eggs")).rejects.toMatchObject({ kind: "quota" });
    expect(calls).toEqual(["main"]);
  });

  it("does not retry an invalid key", async () => {
    const { parser, calls } = setup([new ApiError({ message: "API key not valid", status: 400 })]);
    await expect(parser.parse("eggs")).rejects.toMatchObject({ kind: "config" });
    expect(calls).toEqual(["main"]);
  });

  it("retries network failures too", async () => {
    const { parser, calls } = setup([new TypeError("fetch failed"), OK]);
    await expect(parser.parse("eggs")).resolves.toEqual({ items: [] });
    expect(calls).toEqual(["main", "main"]);
  });
});

describe("Gemini fallback model", () => {
  it("tries the fallback once after the main model stays overloaded", async () => {
    const { parser, calls } = setup([busy(), busy(), busy(), OK], "lite");
    await expect(parser.parse("eggs")).resolves.toEqual({ items: [] });
    expect(calls).toEqual(["main", "main", "main", "lite"]);
  });

  it("reports 'unavailable' if the fallback also fails", async () => {
    const { parser, calls } = setup([busy(), busy(), busy(), busy()], "lite");
    await expect(parser.parse("eggs")).rejects.toMatchObject({ kind: "unavailable" });
    expect(calls).toEqual(["main", "main", "main", "lite"]);
  });

  it("is not used for non-temporary errors", async () => {
    const { parser, calls } = setup([new ApiError({ message: "quota", status: 429 })], "lite");
    await expect(parser.parse("eggs")).rejects.toMatchObject({ kind: "quota" });
    expect(calls).toEqual(["main"]);
  });
});

describe("response handling", () => {
  it("turns malformed JSON into ParserError('invalid')", async () => {
    const { parser } = setup(["not json"]);
    await expect(parser.parse("eggs")).rejects.toBeInstanceOf(ParserError);
    await expect(setup(["not json"]).parser.parse("x")).rejects.toMatchObject({ kind: "invalid" });
  });
});

describe("isTransient", () => {
  it("classifies errors", () => {
    expect(isTransient(busy())).toBe(true);
    expect(isTransient(new ApiError({ message: "", status: 500 }))).toBe(true);
    expect(isTransient(new ApiError({ message: "", status: 429 }))).toBe(false);
    expect(isTransient(new ApiError({ message: "", status: 404 }))).toBe(false);
    expect(isTransient(new TypeError("fetch failed"))).toBe(true);
  });
});
