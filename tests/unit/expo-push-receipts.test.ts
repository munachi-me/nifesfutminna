import { afterEach, describe, expect, it, vi } from "vitest";
import { expoPushProvider, getExpoPushReceipts } from "@/modules/notifications/providers/expo-push.provider";
import { isExpoPushToken } from "@/modules/notifications/push-token";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Expo push tickets and receipts", () => {
  it("keeps the ticket id returned for an accepted push", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ status: "ok", id: "ticket-1" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const [result] = await expoPushProvider.send(
      [{ token: "ExponentPushToken[abc123]" }],
      { title: "Hello", body: "Body" },
    );

    expect(result).toMatchObject({ token: "ExponentPushToken[abc123]", ok: true, ticketId: "ticket-1" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fetches receipts by ticket id and preserves provider errors", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: {
            "ticket-1": { status: "error", details: { error: "DeviceNotRegistered" } },
            "ticket-2": { status: "ok" },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getExpoPushReceipts(["ticket-1", "ticket-2"])).resolves.toEqual({
      "ticket-1": { status: "error", details: { error: "DeviceNotRegistered" } },
      "ticket-2": { status: "ok" },
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://exp.host/--/api/v2/push/getReceipts",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("fails safely when the receipt endpoint is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("upstream error", { status: 502 })));
    await expect(getExpoPushReceipts(["ticket-1"])).rejects.toThrow("EXPO_RECEIPTS_HTTP_502");
  });
});

describe("Expo push token validation", () => {
  it("accepts current and legacy Expo token forms", () => {
    expect(isExpoPushToken("ExpoPushToken[abc123]")).toBe(true);
    expect(isExpoPushToken("ExponentPushToken[abc123]")).toBe(true);
  });

  it("rejects arbitrary values and malformed tokens", () => {
    expect(isExpoPushToken("https://evil.example/token")).toBe(false);
    expect(isExpoPushToken("ExpoPushToken[]")).toBe(false);
    expect(isExpoPushToken("ExpoPushToken[abc 123]")).toBe(false);
  });
});
