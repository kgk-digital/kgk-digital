import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, headerMode, securityHeaders } from "./securityHeaders";

const directive = (policy: string, name: string) =>
  policy.split("; ").find((part) => part.startsWith(`${name} `)) ?? "";

describe("contentSecurityPolicy", () => {
  it("allows only the site, Turnstile and Cloudflare analytics in production", () => {
    const policy = contentSecurityPolicy("production");
    expect(directive(policy, "script-src")).toBe(
      "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://static.cloudflareinsights.com",
    );
    expect(directive(policy, "frame-src")).toBe("frame-src https://challenges.cloudflare.com");
    expect(directive(policy, "connect-src")).toBe(
      "connect-src 'self' https://challenges.cloudflare.com https://cloudflareinsights.com",
    );
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toContain("vercel");
  });

  it("forbids plugins, foreign frames around the site and forms sent elsewhere", () => {
    const policy = contentSecurityPolicy("production");
    expect(directive(policy, "object-src")).toBe("object-src 'none'");
    expect(directive(policy, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(policy, "form-action")).toBe("form-action 'self'");
    expect(directive(policy, "base-uri")).toBe("base-uri 'self'");
    expect(policy).toContain("upgrade-insecure-requests");
  });

  it("allows eval for React in development only, over http", () => {
    const policy = contentSecurityPolicy("development");
    expect(directive(policy, "script-src")).toContain("'unsafe-eval'");
    expect(policy).not.toContain("upgrade-insecure-requests");
  });

  it("keeps http for next start on a computer, without eval", () => {
    const policy = contentSecurityPolicy("local");
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toContain("upgrade-insecure-requests");
  });

  it("lets the Vercel toolbar work on previews only", () => {
    expect(directive(contentSecurityPolicy("preview"), "script-src")).toContain("https://vercel.live");
    expect(directive(contentSecurityPolicy("preview"), "frame-src")).toContain("https://vercel.live");
  });
});

describe("securityHeaders", () => {
  const names = (mode: Parameters<typeof securityHeaders>[0]) => securityHeaders(mode).map((header) => header.key);

  it("sends HSTS in production only, without preload", () => {
    const hsts = securityHeaders("production").find((header) => header.key === "Strict-Transport-Security");
    expect(hsts?.value).toBe("max-age=63072000; includeSubDomains");
    expect(names("preview")).not.toContain("Strict-Transport-Security");
    expect(names("local")).not.toContain("Strict-Transport-Security");
    expect(names("development")).not.toContain("Strict-Transport-Security");
  });

  it("always sends the other headers", () => {
    for (const mode of ["development", "local", "preview", "production"] as const) {
      expect(names(mode)).toEqual(
        expect.arrayContaining([
          "Content-Security-Policy",
          "X-Content-Type-Options",
          "X-Frame-Options",
          "Referrer-Policy",
          "Permissions-Policy",
          "Cross-Origin-Opener-Policy",
        ]),
      );
    }
  });
});

describe("headerMode", () => {
  it("reads Vercel's environment, and development everywhere else", () => {
    expect(headerMode({ NODE_ENV: "production", VERCEL_ENV: "production" })).toBe("production");
    expect(headerMode({ NODE_ENV: "production", VERCEL_ENV: "preview" })).toBe("preview");
    expect(headerMode({ NODE_ENV: "production" })).toBe("local");
    expect(headerMode({ NODE_ENV: "development" })).toBe("development");
    expect(headerMode({})).toBe("development");
  });
});
