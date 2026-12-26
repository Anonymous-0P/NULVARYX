export type Endpoint = "Client" | "Server";
export interface Frame {
  flag: string;
  source: Endpoint;
  target: Endpoint;
  clientState: string;
  serverState: string;
  seq: number | null;
  ack: number | null;
  title: string;
  description: string;
}
// A no-payload, lossless active open. Values in this model never wrap.
export function handshake(client: number, server: number): Frame[] {
  return [
    {
      flag: "LISTEN",
      source: "Client",
      target: "Server",
      clientState: "CLOSED",
      serverState: "LISTEN",
      seq: null,
      ack: null,
      title: "Ready to connect",
      description:
        "The server is listening. The client will open a connection using its own starting sequence number.",
    },
    {
      flag: "SYN",
      source: "Client",
      target: "Server",
      clientState: "SYN-SENT",
      serverState: "SYN-RECEIVED",
      seq: client,
      ack: null,
      title: "Request a connection",
      description:
        "The client starts at " +
        client +
        ". Its SYN uses one sequence position. When the server receives this segment, it expects " +
        (client + 1) +
        " next.",
    },
    {
      flag: "SYN + ACK",
      source: "Server",
      target: "Client",
      clientState: "ESTABLISHED",
      serverState: "SYN-RECEIVED",
      seq: server,
      ack: client + 1,
      title: "Acknowledge and synchronize",
      description:
        "The server acknowledges " +
        (client + 1) +
        " and introduces its own starting number, " +
        server +
        ". The client now has enough information to confirm the return path.",
    },
    {
      flag: "ACK",
      source: "Client",
      target: "Server",
      clientState: "ESTABLISHED",
      serverState: "ESTABLISHED",
      seq: client + 1,
      ack: server + 1,
      title: "Confirm the return path",
      description:
        "The client acknowledges " +
        (server + 1) +
        ". This empty ACK consumes no sequence space. The server receives it and both sides can now exchange data.",
    },
  ];
}
