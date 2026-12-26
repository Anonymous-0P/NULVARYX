import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Contact } from "@/components/contact";

interface PageContent {
  category: string;
  title: string;
  summary: string;
  sections: [string, string, string?, string?][];
}
const pages: Record<string, PageContent> = {
  platform: {
    category: "The platform",
    title: "One learning workspace",
    summary:
      "Follow a concept from its first explanation to an exercise you can solve and explain to someone else.",
    sections: [
      [
        "Academy",
        "Build a foundation through short lessons. Every module includes a guided activity, a glossary and a graded check.",
        "Browse courses",
        "/academy",
      ],
      [
        "Visual",
        "Inspect a connection message by message. Change its starting numbers and predict what the receiver should acknowledge.",
        "Launch the TCP model",
        "/demo",
      ],
      [
        "Sentinel and Phantom",
        "Practice two perspectives on a security problem. Investigate synthetic evidence in the SOC path or review permission boundaries in the assessment path.",
        "Compare paths",
        "/paths",
      ],
      [
        "Careers",
        "Compare responsibilities and turn an exercise into a portfolio artifact.",
        "Explore roles",
        "/careers",
      ],
      [
        "Labs, Range and Arena",
        "Hosted machines, enterprise simulations and competitive events need dedicated infrastructure and security testing. They are unavailable in this installation.",
        "See available practice",
        "/labs",
      ],
      [
        "Campus, Nexus, Mentor and Certified",
        "Institutional management, community forums, AI tutoring and certificates are planned services. Current progress records reflect knowledge checks only.",
        "Read the guide",
        "/docs",
      ],
    ],
  },
  labs: {
    category: "NULVARYX Labs",
    title: "Practice catalog",
    summary:
      "Live machines are offline. The following exercises use an educational model or fictional data and work entirely inside the lesson.",
    sections: [
      [
        "Network traffic · Beginner",
        "Trace a TCP connection from the opening SYN to the final ACK and calculate the expected sequence numbers.",
        "Start packet exercise",
        "/learn/tcp-handshake",
      ],
      [
        "Log analysis · Beginner",
        "Normalize timestamps across two devices and reconstruct a sign-in sequence.",
        "Investigate synthetic logs",
        "/learn/log-review",
      ],
      [
        "Access review · Beginner",
        "Map a decision about file access to the system that has authority to make it.",
        "Draw a trust boundary",
        "/learn/boundaries",
      ],
      [
        "Machine availability",
        "A dedicated execution host, verified images, per-session isolation and tested network restrictions must be configured before machine sessions can be enabled.",
        "Read acceptable use",
        "/acceptable-use",
      ],
    ],
  },
  range: {
    category: "NULVARYX Range",
    title: "Enterprise exercises",
    summary:
      "The planned range brings a network map, an incident timeline and a team handoff into one exercise. Multi-machine networks are offline.",
    sections: [
      [
        "A scenario you can work through now",
        "A login from a new device is followed by an export. Decide which evidence matters, what remains uncertain and what the next analyst needs to know.",
        "Triage the sign-in alert",
        "/learn/triage",
      ],
      [
        "Network boundaries",
        "Future range sessions require isolated infrastructure, deny-by-default egress, resource quotas and automatic teardown. This installation provisions no machines.",
        "Review lab availability",
        "/labs",
      ],
    ],
  },
  campus: {
    category: "NULVARYX Campus",
    title: "Teaching with the Academy",
    summary:
      "Use the public lesson material with a study group. Private classrooms, gradebooks and institutional data imports are unavailable.",
    sections: [
      [
        "A first networking seminar",
        "Have each learner sketch the three TCP messages. Change one starting number, take predictions and compare the simulation with the original sketch.",
        "Open the demonstration",
        "/demo",
      ],
      [
        "Individual study",
        "Students can use personal accounts to keep notes and results. Instructors have no access to individual records through this pilot.",
        "View learning paths",
        "/paths",
      ],
      [
        "Institutional planning",
        "Discuss course goals, accessibility needs and deployment constraints with your installation administrator. Keep rosters and student data out of the form.",
        "Contact the administrator",
        "/contact",
      ],
    ],
  },
  community: {
    category: "NULVARYX Nexus",
    title: "Learn with a partner",
    summary:
      "Public discussion boards are offline. Try these paired activities with a classmate using the same public lesson links.",
    sections: [
      [
        "Play both ends of a connection",
        "One person represents a client, the other a server. Pick a starting number each. Take turns writing the three messages and check your predictions in Visual.",
        "Try the handshake",
        "/demo",
      ],
      [
        "Practice an analyst handoff",
        "Draft a four-line incident summary. Ask a partner to identify the next owner and one claim that needs more evidence.",
        "Open the case",
        "/learn/handoff",
      ],
      [
        "Keep study groups safe",
        "Use fictional data. Share reasoning without posting assessment keys, real account records or access tokens.",
        "Community rules",
        "/acceptable-use",
      ],
    ],
  },
  pricing: {
    category: "Access",
    title: "Academy pricing",
    summary:
      "This installation offers the published Academy and Visual content free of charge. No payment details are collected.",
    sections: [
      [
        "Visitor · Free",
        "Browse the curriculum, read public lessons and experiment with the TCP model without an account.",
        "Try a lesson",
        "/demo",
      ],
      [
        "Student · Free",
        "Create an account for a personal roadmap, saved notes, bookmarks, progress and server-graded checks.",
        "Create account",
        "/register",
      ],
      [
        "Infrastructure and institutions",
        "Paid plans, machine hours and campus subscriptions are unavailable. Operators hosting their own instance are responsible for their infrastructure.",
        "University overview",
        "/campus",
      ],
    ],
  },
  docs: {
    category: "Documentation",
    title: "Learning guide",
    summary:
      "Use the public Academy as a reference or sign in for a personal roadmap.",
    sections: [
      [
        "Choose a path",
        "Set your experience, interests and weekly study time. The optional placement check helps with the recommendation. Choosing a different path preserves shared progress.",
        "Browse paths",
        "/paths",
      ],
      [
        "Use the lesson workspace",
        "Select a lesson from the curriculum or press Ctrl or Cmd + K to search. Use Lesson tools on a small screen for notes and definitions. Wait for Saved before closing a tab.",
        "Open the Academy",
        "/academy",
      ],
      [
        "Control the TCP model",
        "Use Play or Next step to move through the exchange. Select a device to see its state. Open Adjust parameters to change starting values. The model sends no network traffic.",
        "Try Visual",
        "/demo",
      ],
      [
        "Read your results",
        "Each first passing lesson awards 100 XP. A practice day counts at least one submitted check, measured in UTC. Repeating a check can extend practice but earns no additional points. These records do not certify job readiness.",
        "Explore careers",
        "/careers",
      ],
      [
        "Accounts and mail",
        "Use the verification link for your address. For local development the server writes messages under .local/mail. A recovery link expires in 30 minutes and resets all active sessions. Contact the local operator if mail is unavailable.",
        "Account settings",
        "/settings",
      ],
      [
        "API reference",
        "The server publishes its versioned request and response schemas in OpenAPI format. Browser writes require a session for private data and a matching origin.",
        "Open API schema",
        "/api/v1/openapi.json",
      ],
    ],
  },
  about: {
    category: "About",
    title: "From Zero. Beyond Limits.",
    summary:
      "NULVARYX starts with the everyday decisions behind secure computing and builds toward professional practice.",
    sections: [
      [
        "Learn by predicting",
        "Before reading an answer, try to predict what the next message will contain or what a log can establish. Then compare your idea with the evidence.",
        "Explore the demo",
        "/demo",
      ],
      [
        "Practice responsibly",
        "Our introductory activities use original examples, fictional organizations and simplified models. No external testing is required.",
        "Acceptable use",
        "/acceptable-use",
      ],
    ],
  },
  contact: {
    category: "Support",
    title: "Contact the administrator",
    summary:
      "Ask about your account, report a problem or share course feedback with the operator of this installation.",
    sections: [],
  },
  privacy: {
    category: "Pilot policy",
    title: "Privacy notice",
    summary:
      "This notice describes data handled by the local Academy pilot. The installation operator manages the database and access to it.",
    sections: [
      [
        "Account and learning records",
        "We store your name, email, password hash, browser session details, goals, study preferences, notes, bookmarks, quiz responses and progress. They support sign-in, recovery, personalization and progress tracking.",
      ],
      [
        "Cookies and service providers",
        "An HTTP-only cookie identifies a session for up to seven days. A separate cookie remembers your theme. Fonts are local. Mail uses a private development folder or the operator’s configured SMTP service. External reading links take you to other sites.",
      ],
      [
        "Access and retention",
        "The application limits private study records to your account. Operators with database access can read stored data. Administrators can see account status, operational counts, audit entries and contact submissions. Contact records, security events, local mail and backup copies require separate retention and removal by the operator.",
      ],
      [
        "Your controls",
        "Review sessions, download a learning summary or delete your account in settings. Deletion removes dependent study data and detaches the audit actor. Ask the operator about outstanding messages and backups.",
        "Manage account",
        "/settings",
      ],
    ],
  },
  terms: {
    category: "Pilot policy",
    title: "Terms of use",
    summary:
      "Use the Academy for personal study and authorized teaching. This installation is a development pilot.",
    sections: [
      [
        "Your account",
        "Use an address you control. Keep your credentials private, respect course rules and sign out on shared devices.",
      ],
      [
        "Learning records",
        "Knowledge checks and experience points describe progress within this product. They do not confer employment, accreditation or professional authorization.",
      ],
      [
        "Availability and conduct",
        "Features may change as the pilot develops. Save a copy of important work. Access can be suspended for abuse or threats to other users.",
        "Read acceptable use",
        "/acceptable-use",
      ],
    ],
  },
  "acceptable-use": {
    category: "Pilot policy",
    title: "Acceptable use",
    summary:
      "Work only with the supplied educational material and within explicit written permission.",
    sections: [
      [
        "Respect boundaries",
        "Do not test external systems, target other users, attempt to access private data, bypass controls, disrupt service or use another person’s credentials. The lessons grant no authority to test real services.",
      ],
      [
        "Protect the community",
        "Use fictional examples. Do not post personal data, secret material, malicious files or assessment keys. Report unexpected access privately and stop interacting with the affected resource.",
        "Report a concern",
        "/disclosure",
      ],
      [
        "Machine access",
        "No live machines are offered here. Any future session requires explicit policy acceptance, authorized targets, isolation and a defined end time.",
      ],
    ],
  },
  disclosure: {
    category: "Pilot policy",
    title: "Responsible disclosure",
    summary:
      "If you notice a security issue in this installation, stop and contact its operator privately.",
    sections: [
      [
        "Minimize exposure",
        "Do not collect other people’s data, run additional tests or publish sensitive details. This policy does not authorize active security research.",
      ],
      [
        "What to include",
        "Share the affected page, approximate time and a short description of the observed behavior. Omit secrets, personal records and technical evidence that requires a secure transfer channel. Use a separate trusted channel if you suspect this installation itself is compromised.",
      ],
    ],
  },
};

const directory = [
  "platform",
  "labs",
  "range",
  "campus",
  "community",
  "pricing",
  "docs",
  "about",
  "contact",
  "privacy",
  "terms",
  "acceptable-use",
  "disclosure",
];
type Props = { params: Promise<{ slug: string }> };
function getPage(slug: string) {
  if (!Object.hasOwn(pages, slug)) notFound();
  return pages[slug];
}
export async function generateMetadata({ params }: Props) {
  return { title: getPage((await params).slug).title };
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const page = getPage(slug);
  return (
    <div className="wrap page">
      <div className="intro">
        <div className="eyebrow">{page.category}</div>
        <h1>{page.title}</h1>
        <p>{page.summary}</p>
      </div>
      <div className="info-columns">
        <nav className="directory" aria-label="Information pages">
          {directory.map((key) => (
            <Link
              key={key}
              aria-current={key === slug ? "page" : undefined}
              href={"/" + key}
            >
              {pages[key].title}
            </Link>
          ))}
        </nav>
        <article className="info-body">
          {page.sections.map(([heading, copy, action, url]) => (
            <section key={heading}>
              <h2>{heading}</h2>
              <p>{copy}</p>
              {url &&
                (url.startsWith("/api/") ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-link"
                  >
                    {action}
                    <ArrowRight size={15} />
                  </a>
                ) : (
                  <Link className="text-link" href={url}>
                    {action}
                    <ArrowRight size={15} />
                  </Link>
                ))}
            </section>
          ))}
          {(slug === "contact" || slug === "disclosure") && (
            <Contact
              key={slug}
              topic={
                slug === "disclosure" ? "Responsible disclosure" : "Learning"
              }
            />
          )}
        </article>
      </div>
    </div>
  );
}
