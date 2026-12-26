import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Simulator } from "@/components/simulator";
import { Button } from "@shared/ui/primitives";
export const metadata = { title: "TCP handshake demo" };
export default function Page() {
  return (
    <div className="wrap page demo-page">
      <section className="intro">
        <div className="eyebrow">NULVARYX Visual</div>
        <h1>The TCP three-way handshake</h1>
        <p>
          How do two computers start a conversation? Step through each message,
          select a device, or change the starting numbers. This simplified model
          sends no network traffic.
        </p>
        <Button asChild>
          <Link href="/learn/tcp-handshake">
            Open full lesson <ArrowRight size={16} />
          </Link>
        </Button>
      </section>
      <Simulator />
    </div>
  );
}
