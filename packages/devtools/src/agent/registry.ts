/** The owner of a source that a store, a router or a resource handed out. */
export interface Owner {
  /** What the owner is. */
  kind: 'store' | 'router' | 'resource';
  /** The name it has, or its kind and a number. */
  name: string;
  /** Which of its signals the source is. */
  member: string;
}

/** What is kept of one owner: the owner itself only weakly. */
interface Entry {
  /** Its number among its kind, from one. */
  id: number;
  /** The owner. */
  ref: WeakRef<object>;
  /** The name the library gave. */
  given: string | undefined;
  /** Whether it was disposed. */
  disposed: boolean;
}

/**
 * The records of the stores, the routers or the resources of a page, held weakly (PO21, N03).
 *
 * @param kind - What the registry holds.
 * @returns The registry.
 */
export const createRegistry = (kind: Owner['kind']) => {
  const owners = new WeakMap<object, Entry>();
  const members = new WeakMap<object, { entry: Entry; member: string }>();
  let count = 0;
  return {
    /**
     * Records an owner and the signals it handed out.
     *
     * @param owner - The store, the router or the resource.
     * @param signals - Its signals by their names.
     * @param given - The name the library gave it.
     */
    add(owner: object, signals: object, given?: string): void {
      count += 1;
      const entry = { id: count, ref: new WeakRef(owner), given, disposed: false };
      owners.set(owner, entry);
      for (const [member, source] of Object.entries(signals)) {
        members.set(source as object, { entry, member });
      }
    },
    /**
     * Forgets an owner that was disposed.
     *
     * @param owner - The router.
     */
    remove(owner: object): void {
      const entry = owners.get(owner);
      if (entry) entry.disposed = true;
    },
    /**
     * The owner a source belongs to.
     *
     * @param source - A source.
     * @param nameOf - The name the transform gave an object, asked late: the mark arrives after the record.
     * @returns The owner with its name, or nothing for a source that no owner of this kind handed out.
     */
    ownerOf(source: object, nameOf: (owner: object) => string | undefined): Owner | undefined {
      const found = members.get(source);
      if (!found || found.entry.disposed) return undefined;
      const { id, ref, given } = found.entry;
      const owner = ref.deref();
      const name = given ?? (owner && nameOf(owner)) ?? `${kind} #${id}`;
      return { kind, name, member: found.member };
    },
  };
};
