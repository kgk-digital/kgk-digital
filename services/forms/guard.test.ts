import { describe, expect, it, vi } from "vitest";
import { clientIp, guardPublicForm, verifyTurnstile, type GuardDeps } from "./guard";

function deps(overrides: Partial<GuardDeps> = {}): GuardDeps {
  return {
    turnstileSecret: "secret",
    verify: vi.fn(async () => true),
    allow: vi.fn(async () => true),
    hashIp: (ip) => `hash:${ip}`,
    ...overrides,
  };
}

describe("guardPublicForm", () => {
  it("lets a checked visitor under the limit through", async () => {
    const d = deps();
    expect(await guardPublicForm("message", "token", "203.0.113.7", d)).toBe("ok");
    expect(d.verify).toHaveBeenCalledWith("secret", "token", "203.0.113.7");
    expect(d.allow).toHaveBeenCalledWith("message", "hash:203.0.113.7", 5);
  });

  it("stops a bot before counting it", async () => {
    const d = deps({ verify: vi.fn(async () => false) });
    expect(await guardPublicForm("membership", "token", "203.0.113.7", d)).toBe("botCheck");
    expect(await guardPublicForm("membership", "", "203.0.113.7", deps())).toBe("botCheck");
    expect(d.allow).not.toHaveBeenCalled();
  });

  it("stops a visitor over the limit", async () => {
    const d = deps({ allow: vi.fn(async () => false) });
    expect(await guardPublicForm("membership", "token", "203.0.113.7", d)).toBe("limited");
    expect(d.allow).toHaveBeenCalledWith("membership", "hash:203.0.113.7", 3);
  });

  it("leaves a family room to sign up for an event one by one", async () => {
    const d = deps();
    expect(await guardPublicForm("event", "token", "203.0.113.7", d)).toBe("ok");
    expect(d.allow).toHaveBeenCalledWith("event", "hash:203.0.113.7", 10);
  });

  it("skips what is not configured or not known", async () => {
    const d = deps({ turnstileSecret: null });
    expect(await guardPublicForm("message", "", null, d)).toBe("ok");
    expect(d.verify).not.toHaveBeenCalled();
    expect(d.allow).not.toHaveBeenCalled();
  });
});

describe("verifyTurnstile", () => {
  const answer = (body: unknown, ok = true) => vi.fn(async () => new Response(JSON.stringify(body), { status: ok ? 200 : 500 }));

  it("asks Cloudflare with the secret, the token and the address", async () => {
    const fetchFn = answer({ success: true });
    expect(await verifyTurnstile("s", "t", "203.0.113.7", fetchFn)).toBe(true);
    const body = (fetchFn.mock.calls[0] as unknown as [string, RequestInit])[1].body as URLSearchParams;
    expect(Object.fromEntries(body)).toEqual({ secret: "s", response: "t", remoteip: "203.0.113.7" });
  });

  it("refuses on a wrong token, an error page or no network", async () => {
    expect(await verifyTurnstile("s", "t", null, answer({ success: false }))).toBe(false);
    expect(await verifyTurnstile("s", "t", null, answer({ success: true }, false))).toBe(false);
    expect(await verifyTurnstile("s", "t", null, vi.fn(async () => Promise.reject(new Error("offline"))))).toBe(false);
  });
});

describe("clientIp", () => {
  it("takes the visitor's address, not the proxies'", () => {
    expect(clientIp("203.0.113.7, 10.0.0.1", null)).toBe("203.0.113.7");
    expect(clientIp(null, " 198.51.100.2 ")).toBe("198.51.100.2");
    expect(clientIp("", null)).toBeNull();
  });
});
