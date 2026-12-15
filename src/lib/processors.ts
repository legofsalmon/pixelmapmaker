/**
 * LED processors, for working out how many you need and how many ports.
 *
 * Only figures taken from a manufacturer's own datasheet or support
 * documentation carry a `sourceUrl`. Real capacity moves with bit depth,
 * refresh rate and frame rate — a 3D or top-and-bottom mode halves it on some
 * of these — so every number here is a planning figure the user can override.
 */
export interface Processor {
  id: string;
  brand: string;
  model: string;
  /** Output ports available for panels. */
  ports: number;
  portType: '1G' | '10G';
  /** Nominal total pixel capacity across all ports. */
  totalPixels: number;
  /**
   * What one port carries at the baseline, where the maker publishes it.
   *
   * Without it a port is taken to be an even share of the device total, which
   * is right when the ports fill the device and wrong when they overfill it:
   * the MX40 Pro has twenty ports of 659,722 pixels and a device limit of nine
   * million, so a port holds far more than a twentieth of the box. The device
   * total is still enforced, on its own, when processors are counted.
   */
  portPixels?: number;
  /**
   * Most cabinets a manufacturer will address on one output port. This is a
   * different limit from pixel capacity and neither implies the other: a 10G
   * port has the pixels for hundreds of small cabinets but will not address
   * them. Null where the figure is not published — the planning default in
   * CablingSettings then applies on its own.
   */
  maxCabinetsPerPort: number | null;
  /**
   * The colour depth and refresh the quoted capacity assumes.
   *
   * Capacity figures are meaningless without them and manufacturers do not
   * share a baseline: Brompton quote the SX40 at 36 bits per pixel, which is
   * 12 bits a channel, while NovaStar's familiar 650,000 pixels a Gigabit port
   * is 24 bits per pixel at 60 Hz. Comparing the two as printed compares
   * different things.
   */
  baselineBitDepth: number;
  baselineHz: number;
  /**
   * What a pixel costs on the wire at each colour depth, where the maker says.
   * Absent, a pixel is taken to cost exactly its three channels. See
   * `wireBits`.
   */
  wire?: WireFormat;
  /** Null for generic entries and user-defined kit, which are not specs. */
  sourceUrl: string | null;
  note?: string;
  custom?: boolean;
}

/** Bits one pixel takes on the wire, keyed by colour depth in bits a channel. */
export type BitsPerPixel = Record<number, number>;

export interface ReceivingCard {
  id: string;
  label: string;
  bitsPerPixel: BitsPerPixel;
}

export interface WireFormat {
  bitsPerPixel: BitsPerPixel;
  /** What to call the cards `bitsPerPixel` describes, when there is a choice. */
  label?: string;
  /**
   * Receiving cards that pack the signal differently. The cost of a colour
   * depth is settled between the port and the card in the cabinet, so the
   * same processor carries different amounts depending on what it is driving.
   */
  cards?: ReceivingCard[];
}

/*
 * NovaStar pad colour that does not fill a byte. Their sheets give the rule
 * outright, as load x bits x frame rate < 0.95 Gbit: 24 bits a pixel at 8-bit
 * and 48 at 10 or 12-bit on Armor receiving cards, with the A10s Pro and
 * A8s Pro packing 10-bit into 32. Published for the MX30 (8 and 10-bit) and
 * the MX40 Pro (all three); the 12-bit row is the MX40 Pro's.
 *
 * The plain table is the cautious one, so it is the default: with nothing
 * said about the cards, a port is planned at what any Armor card will take.
 */
const NOVASTAR_ARMOR: BitsPerPixel = { 8: 24, 10: 48, 12: 48 };

/*
 * The COEX controllers, where NovaStar publish the A10s Pro figure.
 */
const NOVASTAR_COEX: WireFormat = {
  bitsPerPixel: NOVASTAR_ARMOR,
  label: 'Other Armor series',
  cards: [{ id: 'a10s-pro', label: 'A10s Pro / A8s Pro', bitsPerPixel: { 8: 24, 10: 32, 12: 48 } }],
};

/*
 * NovaStar's other controllers publish no table by depth. They drive the same
 * Armor cards over the same Gigabit port, so they are given the same padding
 * rather than the straight-line figure NovaStar's own sheets contradict — but
 * not the A10s Pro option, which is only stated for the COEX range.
 */
const NOVASTAR_LEGACY: WireFormat = { bitsPerPixel: NOVASTAR_ARMOR };

export const PROCESSORS: Processor[] = [
  {
    id: 'brompton-sx40',
    brand: 'Brompton',
    model: 'Tessera SX40',
    ports: 4,
    portType: '10G',
    totalPixels: 9_000_000,
    maxCabinetsPerPort: 50,
    baselineBitDepth: 12,
    baselineHz: 60,
    sourceUrl: 'https://www.bromptontech.com/product/sx40/',
    note:
      'Four 10GBASE-T outputs, nominally 9 million pixels at 36 bits per pixel, 60 Hz. '+
      'Brompton state a single chain of up to 50 fixtures per output, or up to 500 through switches.',
  },
  {
    id: 'megapixel-helios',
    brand: 'Megapixel',
    model: 'HELIOS',
    ports: 8,
    portType: '10G',
    totalPixels: 35_000_000,
    maxCabinetsPerPort: null,
    baselineBitDepth: 8,
    baselineHz: 60,
    sourceUrl:
      'https://support.megapixelvr.com/support/solutions/articles/103000262246-helios-system-capacity-basics',
    note:
      'Eight 10G fibre SFP+ outputs, processing up to 35 million pixels. Megapixel publish their daisy-chain limits per panel type rather than as one figure, so none is set here.',
  },
  {
    id: 'novastar-vx2000-pro',
    brand: 'NovaStar',
    model: 'VX2000 Pro',
    ports: 20,
    portType: '1G',
    totalPixels: 13_000_000,
    maxCabinetsPerPort: 512,
    baselineBitDepth: 8,
    baselineHz: 60,
    wire: NOVASTAR_LEGACY,
    sourceUrl: 'https://www.novastar.tech/',
    note:
      'Twenty Gigabit Ethernet ports, up to 13 million pixels. Halved in top-and-bottom 3D. '+
      'A Gigabit port addresses up to 512 receiving cards, so pixel capacity binds long first.',
  },
  {
    id: 'novastar-mx40-pro',
    brand: 'NovaStar',
    model: 'MX40 Pro',
    ports: 20,
    portType: '1G',
    totalPixels: 9_000_000,
    // Published per port at 8-bit 60 Hz; twenty of them overfill the nine million.
    portPixels: 659_722,
    maxCabinetsPerPort: 512,
    baselineBitDepth: 8,
    baselineHz: 60,
    wire: NOVASTAR_COEX,
    sourceUrl: 'https://www.novastar.tech/',
    note:
      'Twenty Gigabit Ethernet ports of 659,722 pixels each at 8-bit 60 Hz, and 9 million pixels '
      + 'across the device. So a port can be filled, but not all twenty at once: about thirteen '
      + 'full ports reach the device limit.',
  },
  {
    id: 'novastar-mx30',
    brand: 'NovaStar',
    model: 'MX30',
    ports: 10,
    portType: '1G',
    totalPixels: 6_500_000,
    portPixels: 659_722,
    /*
     * NovaStar publish no per-port receiving-card limit for this one, and the
     * MX40 Pro's 512 does not carry over — a sibling's figure is not this
     * one's. They cap the port by bandwidth instead: "the used load capacity
     * of Ethernet ports is the sum of the resolutions of all cabinets with
     * load". So the planning chain length in CablingSettings decides, which
     * is what null means here.
     */
    maxCabinetsPerPort: null,
    baselineBitDepth: 8,
    baselineHz: 60,
    wire: NOVASTAR_COEX,
    sourceUrl:
      'https://oss.novastar.tech/uploads/2025/10/MX30-LED-Display-Controller-Specifications-V1.5.0.pdf',
    note:
      'Ten Gigabit Ethernet ports of 659,722 pixels each at 8-bit 60 Hz, and 6.5 million pixels '
      + 'across the device, so ten full ports run just past the device limit. '
      + 'The two 10G optical ports add no capacity: OPT 1 carries the data of ports 1 to 10 and '
      + 'OPT 2 is a copy of it. At 10-bit the receiving cards decide, not the processor \u2014 '
      + 'NovaStar quote 494,792 a port on A10s Pro/A8s Pro and 329,861 on other Armor cards.',
  },
  {
    id: 'novastar-mctrl4k',
    brand: 'NovaStar',
    model: 'MCTRL4K',
    ports: 16,
    portType: '1G',
    // 4096 x 2160 at 60 Hz, the loading capacity NovaStar quotes for one unit.
    totalPixels: 4096 * 2160,
    maxCabinetsPerPort: 512,
    baselineBitDepth: 8,
    baselineHz: 60,
    wire: NOVASTAR_LEGACY,
    sourceUrl: 'https://www.novastar.tech/',
    note: 'Sixteen Gigabit Ethernet ports, loading capacity 4096 × 2160 at 60 Hz.',
  },
  {
    id: 'novastar-vx16s',
    brand: 'NovaStar',
    model: 'VX16s',
    ports: 16,
    portType: '1G',
    totalPixels: 10_400_000,
    maxCabinetsPerPort: 512,
    baselineBitDepth: 8,
    baselineHz: 60,
    wire: NOVASTAR_LEGACY,
    sourceUrl: 'https://www.novastar.tech/',
    note: 'Sixteen Gigabit Ethernet ports, loading up to 10.4 million pixels.',
  },
  {
    id: 'novastar-vx600',
    brand: 'NovaStar',
    model: 'VX600',
    ports: 6,
    portType: '1G',
    totalPixels: 3_900_000,
    maxCabinetsPerPort: 512,
    baselineBitDepth: 8,
    baselineHz: 60,
    wire: NOVASTAR_LEGACY,
    sourceUrl: 'https://www.novastar.tech/',
    note: 'Six Gigabit Ethernet ports, driving up to 3.9 million pixels.',
  },
  {
    id: 'novastar-vx400',
    brand: 'NovaStar',
    model: 'VX400',
    ports: 4,
    portType: '1G',
    totalPixels: 2_600_000,
    maxCabinetsPerPort: 512,
    baselineBitDepth: 8,
    baselineHz: 60,
    wire: NOVASTAR_LEGACY,
    sourceUrl: 'https://www.novastar.tech/',
    note: 'Four Gigabit Ethernet ports, driving up to 2.6 million pixels.',
  },
  {
    id: 'novastar-mx2000-pro',
    brand: 'NovaStar',
    model: 'MX2000 Pro',
    ports: 20,
    portType: '1G',
    totalPixels: 35_380_000,
    maxCabinetsPerPort: 512,
    baselineBitDepth: 8,
    baselineHz: 60,
    wire: NOVASTAR_COEX,
    sourceUrl: 'https://www.novastar.tech/',
    note:
      'COEX controller quoted at 35.38 million pixels. Output is by fitted card, so the twenty '
      + 'Gigabit ports here are the common configuration rather than a fixed count — set your own if it differs.',
  },
  {
    id: 'novastar-mx6000-pro',
    brand: 'NovaStar',
    model: 'MX6000 Pro',
    ports: 20,
    portType: '10G',
    totalPixels: 141_000_000,
    maxCabinetsPerPort: 512,
    baselineBitDepth: 8,
    baselineHz: 60,
    wire: NOVASTAR_COEX,
    sourceUrl: 'https://www.novastar.tech/',
    note:
      'Flagship COEX controller quoted at 141 million pixels. Output is by fitted card — 4 x 10G '
      + 'fibre or 1 x 40G per slot — so the port count here is a planning figure, not a fixed one.',
  },
  {
    id: 'novastar-vx1000',
    brand: 'NovaStar',
    model: 'VX1000',
    ports: 10,
    portType: '1G',
    totalPixels: 6_500_000,
    maxCabinetsPerPort: 512,
    baselineBitDepth: 8,
    baselineHz: 60,
    wire: NOVASTAR_LEGACY,
    sourceUrl: 'https://www.novastar.tech/',
    note: 'Ten Gigabit Ethernet ports, driving up to 6.5 million pixels.',
  },
  {
    id: 'generic-1g',
    brand: 'Generic',
    model: '1G port system',
    ports: 8,
    portType: '1G',
    totalPixels: 8 * 650_000,
    maxCabinetsPerPort: null,
    baselineBitDepth: 8,
    baselineHz: 60,
    sourceUrl: null,
    note: 'Planning assumption only: 650,000 pixels per Gigabit port at 8-bit. Adjust to your kit.',
  },
  {
    id: 'generic-10g',
    brand: 'Generic',
    model: '10G port system',
    ports: 4,
    portType: '10G',
    totalPixels: 4 * 2_250_000,
    maxCabinetsPerPort: null,
    baselineBitDepth: 8,
    baselineHz: 60,
    sourceUrl: null,
    note: 'Planning assumption only: 2.25 million pixels per 10G port. Adjust to your kit.',
  },
];

export const pixelsPerPort = (p: Processor) =>
  Math.min(p.totalPixels, p.portPixels ?? Math.floor(p.totalPixels / Math.max(1, p.ports)));

/**
 * How a port's capacity moves with colour depth and refresh rate.
 *
 * A pixel costs three channels of colour, every refresh: 24 bits at 60 Hz is
 * 1,440 bits a second, which is why a Gigabit port carries about 650,000 of
 * them and no more. Both terms are linear and both divide, so asking for more
 * bits or more hertz buys fewer pixels in exact proportion — 8-bit 60 Hz
 * halves going to 8-bit 120 Hz, and loses a fifth going to 10-bit, where
 * the ten bits are sent as ten and not padded out to sixteen.
 *
 * Returned as a multiplier against whatever the manufacturer quoted, rather
 * than as an absolute, so each processor is scaled from its own baseline.
 *
 * The refresh term is exact everywhere. The colour-depth one is exact only
 * where a pixel costs its three channels and nothing more, which is how
 * Brompton pack it: their own calculator gives a Gigabit port 252 Mbit of
 * pixels to spend, divided by hertz and by bits a channel. NovaStar pad, so
 * their processors carry a table of what each depth really costs and that is
 * used instead; see `wireBits`.
 */
export function signalScale(p: Processor, bitDepth: number, refreshHz: number, cardId?: string | null) {
  const hz = Math.max(1, refreshHz);
  return (wireBits(p, p.baselineBitDepth, cardId) / wireBits(p, bitDepth, cardId)) * (p.baselineHz / hz);
}

/**
 * Bits one pixel takes on the wire at a colour depth.
 *
 * Three channels of that many bits, unless the maker publishes otherwise. A
 * depth their table does not cover falls back to the same plain sum rather
 * than to a neighbouring row, so an entry never claims a figure nobody gave.
 */
export function wireBits(p: Processor, bitDepth: number, cardId?: string | null) {
  const depth = Math.max(1, bitDepth);
  const card = cardId ? p.wire?.cards?.find((c) => c.id === cardId) : undefined;
  return (card?.bitsPerPixel ?? p.wire?.bitsPerPixel)?.[depth] ?? depth * 3;
}

/** The receiving cards a processor's capacity depends on, if it depends on any. */
export function receivingCards(p: Processor) {
  if (!p.wire?.cards?.length) return [];
  return [{ id: '', label: p.wire.label ?? 'Standard' }, ...p.wire.cards.map(({ id, label }) => ({ id, label }))];
}

/** Pixels one port will carry at the chosen colour depth and refresh. */
export const pixelsPerPortAt = (p: Processor, bitDepth: number, refreshHz: number, cardId?: string | null) =>
  Math.floor(pixelsPerPort(p) * signalScale(p, bitDepth, refreshHz, cardId));

/** Look a processor up across the built-in list and the user's own. */
export function findProcessor(id: string, custom: Processor[] = []) {
  return [...custom, ...PROCESSORS].find((p) => p.id === id) ?? PROCESSORS[0];
}

/** Build a processor the user entered by hand. */
export function customProcessor(input: {
  model: string;
  brand?: string;
  ports: number;
  portType: '1G' | '10G';
  totalPixels: number;
  maxCabinetsPerPort?: number | null;
  baselineBitDepth?: number;
  baselineHz?: number;
}): Processor {
  return {
    id: `proc-${Date.now().toString(36)}`,
    brand: input.brand?.trim() || 'Custom',
    model: input.model.trim() || 'My processor',
    ports: Math.max(1, Math.round(input.ports)),
    portType: input.portType,
    totalPixels: Math.max(1, Math.round(input.totalPixels)),
    maxCabinetsPerPort:
      input.maxCabinetsPerPort && input.maxCabinetsPerPort > 0
        ? Math.round(input.maxCabinetsPerPort)
        : null,
    // Your own figure is whatever you measured it at; 8-bit 60Hz is the
    // assumption if you did not say.
    baselineBitDepth: input.baselineBitDepth ?? 8,
    baselineHz: input.baselineHz ?? 60,
    sourceUrl: null,
    note: 'Your own figures.',
    custom: true,
  };
}
