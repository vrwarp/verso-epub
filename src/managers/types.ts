/// <reference path="../types/marks-pane.d.ts" preserve="true" />
/** Types shared by the view managers, views and their helpers. */
import type Contents from "../contents";
import type Layout from "../layout";
import type Section from "../section";
import type Mapping from "../mapping";
import type Queue from "../utils/queue";
import type { EventEmitterMethods } from "../utils/types";
import type { Pane, Highlight, Underline } from "marks-pane";

/** Loader handed to `Section.render` */
export type RequestFunction = Parameters<Section["render"]>[0];

export interface SizeObject {
	width: number;
	height: number;
}

export interface ViewBounds extends SizeObject {
	top: number;
	left: number;
	right: number;
	bottom: number;
}

export interface ViewOffset {
	top: number;
	left: number;
}

/** Passed along when a view changes size */
export interface ViewSizeChange extends SizeObject {
	widthDelta: number;
	heightDelta: number;
}

export interface ViewSettings {
	ignoreClass?: string;
	axis?: string;
	direction?: string;
	flow?: string;
	layout: Layout;
	globalLayoutProperties?: object;
	method?: string;
	width: number;
	height: number;
	forceEvenPages?: boolean;
	forceRight?: boolean;
	allowScriptedContent?: boolean;
	allowPopups?: boolean;
}

export interface View extends EventEmitterMethods {
	settings: ViewSettings;
	section: Section;
	index: number;
	element: HTMLElement;
	displayed: boolean;
	expanded?: boolean;
	contents: Contents;
	iframe?: HTMLIFrameElement;
	pane?: Pane;

	create(): HTMLElement;
	render(request?: RequestFunction, show?: boolean): Promise<void>;
	size(width?: number, height?: number): void;
	load(contents: string): Promise<Contents>;
	setLayout(layout: Layout): void;
	display(request?: RequestFunction): Promise<View>;
	show(): void;
	hide(): void;
	offset(): ViewOffset;
	width(): number;
	height(): number;
	position(): DOMRect;
	locationOf(target: string): ViewOffset;
	onDisplayed(view: View): void;
	onResize(view: View, size?: ViewSizeChange): void;
	bounds(force?: boolean): SizeObject;

	highlight(cfiRange: string, data?: object, cb?: Function, className?: string, styles?: object): Highlight | undefined;
	underline(cfiRange: string, data?: object, cb?: Function, className?: string, styles?: object): Underline | undefined;
	mark(cfiRange: string, data?: object, cb?: Function): Node | HTMLElement | MarkItem | null | undefined;
	unhighlight(cfiRange: string): void;
	ununderline(cfiRange: string): void;
	unmark(cfiRange: string): void;

	destroy(): void;
}

export type ViewConstructor = new (section: Section, options: ViewSettings) => View;

/** A highlight or underline added to a view */
export interface PaneMarkItem {
	mark: Highlight;
	element: SVGElement;
	listeners: (Function | undefined)[];
}

/** A margin mark added to a view */
export interface MarkItem {
	element: HTMLAnchorElement;
	range: Range;
	listeners: (Function | undefined)[];
}

export interface SnapOptions {
	duration?: number;
	minVelocity?: number;
	minDistance?: number;
	easing?: (pos: number) => number;
}

export interface ManagerSettings {
	infinite?: boolean;
	hidden?: boolean;
	width?: number | string;
	height?: number | string;
	axis?: string;
	writingMode?: string;
	flow?: string;
	ignoreClass?: string;
	fullsize?: boolean;
	allowScriptedContent?: boolean;
	allowPopups?: boolean;
	overflow?: string;
	direction?: string;
	method?: string;
	gap?: number;
	offset?: number;
	offsetDelta?: number;
	snap?: boolean | SnapOptions;
	afterScrolledTimeout?: number;
	resizeOnOrientationChange?: boolean;
	size?: SizeObject;
	rtlScrollType?: string;
}

export interface ManagerOptions {
	settings: ManagerSettings;
	view: ViewConstructor;
	request: RequestFunction;
	queue?: Queue;
}

export interface ViewLocation {
	index: number;
	href: string;
	pages: number[];
	totalPages: number;
	mapping: ReturnType<Mapping["page"]>;
}
