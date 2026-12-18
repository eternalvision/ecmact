/** The part of `pngjs` that the brand test reads: it ships no types and the project adds no type package. */
declare module 'pngjs' {
  /** A decoded PNG. */
  export interface DecodedPng {
    /** The width in pixels. */
    width: number;
    /** The height in pixels. */
    height: number;
    /** The pixels as RGBA bytes. */
    data: Uint8Array;
  }
  /** The PNG codec. */
  export const PNG: {
    sync: {
      /** Decodes a PNG file. */
      read: (bytes: Uint8Array) => DecodedPng;
    };
  };
}
