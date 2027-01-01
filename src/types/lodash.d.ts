/* Minimal declarations for the lodash functions used by the view managers. */
declare module "lodash/throttle" {
	export default function throttle<A extends unknown[]>(func: (...args: A) => unknown, wait?: number): (...args: A) => void;
}
declare module "lodash/debounce" {
	export default function debounce<A extends unknown[]>(func: (...args: A) => unknown, wait?: number): (...args: A) => void;
}
