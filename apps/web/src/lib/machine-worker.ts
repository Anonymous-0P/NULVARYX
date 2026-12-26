// Compiled into a dedicated classic worker after the pinned v86 distribution.
declare const V86: typeof import("v86").V86;
type BootMedia = {
  bios: ArrayBuffer;
  kernel: ArrayBuffer;
  wasm: ArrayBuffer;
  initrd: ArrayBuffer;
};

let guest: import("v86").V86 | undefined;
let bytes: number[] = [];
let flush: ReturnType<typeof setTimeout> | undefined;
const decoder = new TextDecoder();

function output(byte: number) {
  if (bytes.length >= 8192) return;
  bytes.push(byte);
  flush ??= setTimeout(() => {
    self.postMessage(decoder.decode(Uint8Array.from(bytes), { stream: true }));
    bytes = [];
    flush = undefined;
  }, 40);
}

self.onmessage = ({ data }: MessageEvent<BootMedia | string>) => {
  if (typeof data === "string") {
    if (data.length <= 513)
      guest?.serial_send_bytes(0, new TextEncoder().encode(data));
    return;
  }
  if (guest) return;
  guest = new V86({
    wasm_fn: async (imports) =>
      (await WebAssembly.instantiate(data.wasm, imports)).instance.exports,
    bios: { buffer: data.bios },
    bzimage: { buffer: data.kernel },
    initrd: { buffer: data.initrd },
    cmdline:
      "console=ttyS0,115200 rdinit=/nx-init tsc=reliable random.trust_cpu=on quiet loglevel=4",
    memory_size: 128 << 20,
    // Override v86's default NE2000. No adapter, host mounts or relay.
    net_device: { type: undefined },
    disable_keyboard: true,
    disable_mouse: true,
    disable_speaker: true,
    autostart: true,
  });
  guest.add_listener("serial0-output-byte", output);
};
