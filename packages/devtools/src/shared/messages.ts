import type { ErrorPhase } from '@em/core/config';

/** One entry of the list of errors: text and numbers only, so it survives `structuredClone` (P11). */
export interface ErrorEntry {
  /** The number of the entry, the same for as long as it is in the list. */
  id: number;
  /** The name of the error, or `''` for a thrown value that is not an `Error`. */
  name: string;
  /** The message, or the thrown value as text. */
  message: string;
  /** The frames of the stack, one a line, without the header. */
  stack: string;
  /** How often it happened. */
  count: number;
  /** When it last happened, in milliseconds. */
  time: number;
  /** The tag of the element it came from. */
  tag?: string;
  /** Where the library called the code that threw. */
  phase?: ErrorPhase;
  /** The event, for the `event` phase. */
  event?: string;
  /** The code of an `HttpError`. */
  code?: string;
  /** The status of an `HttpError`. */
  status?: number;
}

/** What the agent tells the interface. */
export type AgentMessage =
  { type: 'copies'; versions: string[] } | { type: 'errors'; entries: ErrorEntry[] };

/** What the interface asks of the agent. */
export interface PanelMessage {
  /** Empties the list of errors and its count. */
  type: 'clear';
}

/** One connection of the interface to the agent. */
export interface Channel {
  /** Asks something of the agent. */
  send(message: PanelMessage): void;
  /** Ends the connection. */
  close(): void;
}

/** What the agent keeps on the object of the global for the interface of the overlay (7.1: a member of a tool's own). */
export interface Overlay {
  /** Connects a listener, which first gets all the agent has, and then each change in a later task. */
  connect(receive: (message: AgentMessage) => void): Channel;
}
