export type Set<A> = globalThis.ReadonlySet<A>
export type Mut<A> = globalThis.Set<A>

export const Empty: Set<never> = new globalThis.Set<never>()
