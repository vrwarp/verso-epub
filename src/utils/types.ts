/** Shared, types-only declarations. */

/** Methods mixed into a class prototype by `event-emitter`. */
export interface EventEmitterMethods {
	on(type: string, listener: (...args: any[]) => void): this;
	once(type: string, listener: (...args: any[]) => void): this;
	off(type: string, listener: (...args: any[]) => void): this;
	emit(type: string, ...args: any[]): void;
}
