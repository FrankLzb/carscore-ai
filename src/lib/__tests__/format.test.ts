import { describe, it, expect } from "vitest";
import { formatSellerType, usd, signedUsd } from "@/lib/format";

describe("formatSellerType", () => {
  it("shows CPO for cpo / certified", () => {
    expect(formatSellerType("cpo")).toBe("CPO");
    expect(formatSellerType("certified")).toBe("CPO");
    expect(formatSellerType("CPO")).toBe("CPO");
  });
  it("shows Private Seller for private", () => {
    expect(formatSellerType("private")).toBe("Private Seller");
  });
  it("shows Dealer for dealer", () => {
    expect(formatSellerType("dealer")).toBe("Dealer");
    expect(formatSellerType("Dealer")).toBe("Dealer");
  });
  it("falls back to capitalized for unknown values", () => {
    expect(formatSellerType("auction")).toBe("Auction");
  });
});

describe("currency formatting", () => {
  it("formats whole-dollar USD", () => {
    expect(usd(21900)).toBe("$21,900");
  });
  it("formats signed USD", () => {
    expect(signedUsd(500)).toBe("+$500");
    expect(signedUsd(-600)).toBe("-$600");
  });
});
