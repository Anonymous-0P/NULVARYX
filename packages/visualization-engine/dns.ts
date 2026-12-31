// A fixed teaching example. No domains, addresses or other network inputs are accepted.
export type DNSSettings = {
  model: "dns";
  ttl: number;
  elapsed: number;
  position: number;
};
export const initialDNS: DNSSettings = {
  model: "dns",
  ttl: 60,
  elapsed: 30,
  position: 0,
};

export const roles = [
  "Device",
  "Resolver",
  "Root",
  ".org",
  "example.org",
] as const;
type Role = (typeof roles)[number];
type Message = {
  from: Role;
  to: Role;
  title: string;
  detail: string;
};

const request: Message = {
  from: "Device",
  to: "Resolver",
  title: "Ask for the A record",
  detail:
    "The device asks a recursive resolver for the IPv4 address of portal.example.org.",
};
const referrals: Message[] = [
  {
    from: "Resolver",
    to: "Root",
    title: "Find the top-level domain",
    detail:
      "With no saved answer or referrals, the resolver starts at a root server.",
  },
  {
    from: "Root",
    to: "Resolver",
    title: "Receive a referral",
    detail:
      "The root points the resolver to the name servers for .org. The resolver still needs the address.",
  },
  {
    from: "Resolver",
    to: ".org",
    title: "Follow the referral",
    detail: "The resolver asks a .org server where to continue.",
  },
  {
    from: ".org",
    to: "Resolver",
    title: "Locate the zone",
    detail:
      "The .org server refers the resolver to the name servers for example.org.",
  },
  {
    from: "Resolver",
    to: "example.org",
    title: "Ask the authoritative server",
    detail:
      "The resolver asks a server responsible for example.org for the A record of portal.example.org.",
  },
  {
    from: "example.org",
    to: "Resolver",
    title: "Store the answer",
    detail:
      "The authoritative server supplies the example address 192.0.2.24. The resolver caches the record for its time to live (TTL).",
  },
  {
    from: "Resolver",
    to: "Device",
    title: "Return the address",
    detail:
      "The device gets 192.0.2.24. Connecting to the site would be a separate step.",
  },
];

export function traceDNS({ ttl, elapsed, position }: DNSSettings) {
  const remaining = Math.max(0, ttl - elapsed);
  const hit = remaining > 0;
  const again: Message = {
    ...request,
    title: "Look up the same name again",
    detail: hit
      ? "The cached record is still valid. The resolver can answer directly."
      : "The first record has expired. With no saved referrals in this model, the resolver repeats the lookup.",
  };
  const cached: Message = {
    from: "Resolver",
    to: "Device",
    title: "Reuse the cached address",
    detail:
      "The resolver returns 192.0.2.24 with the remaining TTL. A cache hit does not restart the timer.",
  };
  const messages = [
    request,
    ...referrals,
    again,
    ...(hit ? [cached] : referrals),
  ];
  const second = position >= 9;
  const refreshed = position >= 15;
  const seconds = second ? elapsed : 0;
  const clock =
    "09:" +
    String(Math.floor(seconds / 60)).padStart(2, "0") +
    ":" +
    String(seconds % 60).padStart(2, "0");
  return {
    current: messages[position - 1] as Message | undefined,
    total: messages.length,
    clock,
    second,
    hit,
    cache:
      position < 7
        ? "Empty"
        : refreshed || !second
          ? ttl + " s left"
          : hit
            ? remaining + " s left"
            : "Expired",
  };
}
