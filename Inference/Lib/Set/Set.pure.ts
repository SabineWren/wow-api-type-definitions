export type Set<A> = globalThis.ReadonlySet<A>
export type Mut<A> = globalThis.Set<A>

export const Empty: Set<never> = new globalThis.Set<never>()
export const Empty_Mut = <A=never>(): Mut<A> => new globalThis.Set<A>()

export const Singleton = <A>(a: A): Mut<A> => new globalThis.Set<A>([a])
export const OfIterable = <A>(as: Iterable<A>): Mut<A> => new globalThis.Set<A>(as)

export const Append = <A>(as: Set<A>, a: A): Mut<A> =>
	new globalThis.Set([...as, a])
