import { describe, expect, it } from "vitest";
import { accountSchema } from "@/lib/profile";

const me = { firstName: "Asha", lastName: "Rao", email: "asha@example.com", phone: "" };
const problem = (change: object) => accountSchema.safeParse({ ...me, ...change }).error?.issues[0]?.message;

describe("account details", () => {
  it("are trimmed, and the email is lower case, as at signup", () =>
    expect(accountSchema.parse({ firstName: " Asha ", lastName: "Rao ", email: " Asha@Example.com ", phone: " +91 98765 43210 " })).toEqual({ ...me, phone: "+91 98765 43210" }));
  it("need both names", () => {
    expect(problem({ firstName: "  " })).toBe("Enter your first name");
    expect(problem({ lastName: "" })).toBe("Enter your last name");
    expect(problem({ firstName: "a".repeat(61) })).toBe("Use 60 characters or fewer");
  });
  it.each(["", "asha", "asha@", "a b@example.com"])("refuse the email '%s'", (email) => expect(problem({ email })).toBe("Enter a valid email"));
  it.each(["", "9876543210", "+91 98765-43210"])("accept the phone '%s'", (phone) => expect(problem({ phone })).toBeUndefined());
  it.each(["123", "call me maybe", "98765432101234567890"])("refuse the phone '%s'", (phone) => expect(problem({ phone })).toMatch(/valid number/));
  it("ignore anything else sent along", () => expect(accountSchema.parse({ ...me, isDemo: true, id: "x" })).toEqual(me));
});
