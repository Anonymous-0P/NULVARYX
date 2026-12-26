import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Machines } from "@/components/machines";
import "./labs.css";

export const metadata = { title: "Linux machines · Labs" };

export default function Labs() {
  return (
    <div className="wrap page labs">
      <Machines />
      <section className="guided-labs">
        <h2>Guided practice</h2>
        <p>
          Try a teaching model or work through fictional evidence without
          starting a machine.
        </p>
        <div>
          {[
            ["TCP model", "tcp-handshake"],
            ["Log analysis", "log-review"],
            ["Access review", "boundaries"],
          ].map(([title, slug]) => (
            <Link className="text-link" key={slug} href={"/learn/" + slug}>
              {title} <ArrowUpRight size={15} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
