declare module "marks-pane" {
	export class Mark {
		element: SVGElement | null;
		container: HTMLElement;
		range?: Range;
		bind(element: SVGElement, container: HTMLElement): void;
		unbind(): SVGElement | null;
		render(): void;
		dispatchEvent(event: Event): void;
		getBoundingClientRect(): DOMRect;
		getClientRects(): DOMRect[];
		filteredRanges(): DOMRect[];
	}
	export class Highlight extends Mark {
		constructor(range: Range, className?: string, data?: object, attributes?: object);
		className?: string;
		data: Record<string, string>;
		attributes: Record<string, string>;
	}
	export class Underline extends Highlight {}
	export class Pane {
		constructor(target: Element, container?: Element);
		element: SVGSVGElement;
		marks: Mark[];
		addMark<T extends Mark>(mark: T): T;
		removeMark(mark: Mark): void;
		render(): void;
	}
}
