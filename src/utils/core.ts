/**
 * Core Utilities and Helpers
 * @module Core
*/
import { DOMParser as XMLDOMParser } from "@xmldom/xmldom";

type AnimationFrameRequest = (callback: FrameRequestCallback) => number;

interface VendorWindow {
	requestAnimationFrame?: AnimationFrameRequest;
	mozRequestAnimationFrame?: AnimationFrameRequest;
	webkitRequestAnimationFrame?: AnimationFrameRequest;
	msRequestAnimationFrame?: AnimationFrameRequest;
	URL?: typeof URL;
	webkitURL?: typeof URL;
	mozURL?: typeof URL;
}

/** Compare function for the sorted-array helpers. */
export type CompareFunction<A, B = A> = (a: A, b: B) => number | undefined;

/**
 * Vendor prefixed requestAnimationFrame
 * @returns {function} requestAnimationFrame
 * @memberof Core
 */
export const requestAnimationFrame = (typeof window != "undefined") ? ((window as VendorWindow).requestAnimationFrame || (window as VendorWindow).mozRequestAnimationFrame || (window as VendorWindow).webkitRequestAnimationFrame || (window as VendorWindow).msRequestAnimationFrame) : false;
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const COMMENT_NODE = 8;
const DOCUMENT_NODE = 9;
const _URL = typeof URL != "undefined" ? URL : (typeof window != "undefined" ? ((window as VendorWindow).URL || (window as VendorWindow).webkitURL || (window as VendorWindow).mozURL) : undefined);

/**
 * Generates a UUID
 * based on: http://stackoverflow.com/questions/105034/how-to-create-a-guid-uuid-in-javascript
 * @returns {string} uuid
 * @memberof Core
 */
export function uuid() {
	var d = new Date().getTime();
	var uuid = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(c) {
		var r = (d + Math.random()*16)%16 | 0;
		d = Math.floor(d/16);
		return (c=="x" ? r : (r&0x7|0x8)).toString(16);
	});
	return uuid;
}

/**
 * Gets the height of a document
 * @returns {number} height
 * @memberof Core
 */
export function documentHeight() {
	return Math.max(
			document.documentElement.clientHeight,
			document.body.scrollHeight,
			document.documentElement.scrollHeight,
			document.body.offsetHeight,
			document.documentElement.offsetHeight
	);
}

/**
 * Checks if a node is an element
 * @param {object} obj
 * @returns {boolean}
 * @memberof Core
 */
export function isElement(obj: unknown): boolean {
	return !!(obj && (obj as Node).nodeType == 1);
}

/**
 * @param {any} n
 * @returns {boolean}
 * @memberof Core
 */
export function isNumber(n: unknown): boolean {
	return !isNaN(parseFloat(n as string)) && isFinite(n as number);
}

/**
 * @param {any} n
 * @returns {boolean}
 * @memberof Core
 */
export function isFloat(n: unknown): boolean {
	let f = parseFloat(n as string);

	if (isNumber(n) === false) {
		return false;
	}

	if (typeof n === "string" && n.indexOf(".") > -1) {
		return true;
	}

	return Math.floor(f) !== f;
}

/**
 * Get a prefixed css property
 * @param {string} unprefixed
 * @returns {string}
 * @memberof Core
 */
export function prefixed(unprefixed: string): string {
	var vendors = ["Webkit", "webkit", "Moz", "O", "ms" ];
	var prefixes = ["-webkit-", "-webkit-", "-moz-", "-o-", "-ms-"];
	var lower = unprefixed.toLowerCase();
	var length = vendors.length;

	if (typeof(document) === "undefined" || typeof((document.body.style as unknown as Record<string, unknown>)[lower]) != "undefined") {
		return unprefixed;
	}

	for (var i = 0; i < length; i++) {
		if (typeof((document.body.style as unknown as Record<string, unknown>)[prefixes[i] + lower]) != "undefined") {
			return prefixes[i] + lower;
		}
	}

	return unprefixed;
}

/**
 * Apply defaults to an object
 * @param {object} obj
 * @returns {object}
 * @memberof Core
 */
export function defaults<T extends object>(obj: T): T;
export function defaults<T extends object, A>(obj: T, source: A): T & NonNullable<A>;
export function defaults<T extends object, A, B>(obj: T, source: A, source2: B): T & NonNullable<A> & NonNullable<B>;
export function defaults<T extends object>(obj: T, ...sources: unknown[]): T;
export function defaults(obj: Record<string, unknown>) {
	for (var i = 1, length = arguments.length; i < length; i++) {
		var source: Record<string, unknown> = arguments[i];
		for (var prop in source) {
			if (obj[prop] === void 0) obj[prop] = source[prop];
		}
	}
	return obj;
}

/**
 * Extend properties of an object
 * @param {object} target
 * @returns {object}
 * @memberof Core
 */
export function extend<T extends object>(target: T): T;
export function extend<T extends object, A>(target: T, source: A): T & NonNullable<A>;
export function extend<T extends object, A, B>(target: T, source: A, source2: B): T & NonNullable<A> & NonNullable<B>;
export function extend<T extends object>(target: T, ...sources: unknown[]): T;
export function extend(target: object) {
	var sources: (object | null | undefined)[] = ([] as unknown[]).slice.call(arguments, 1) as (object | null | undefined)[];
	sources.forEach(function (source) {
		if(!source) return;
		Object.getOwnPropertyNames(source).forEach(function(propName) {
			Object.defineProperty(target, propName, Object.getOwnPropertyDescriptor(source, propName)!);
		});
	});
	return target;
}

/**
 * Fast quicksort insert for sorted array -- based on:
 *  http://stackoverflow.com/questions/1344500/efficient-way-to-insert-a-number-into-a-sorted-array-of-numbers
 * @param {any} item
 * @param {array} array
 * @param {function} [compareFunction]
 * @returns {number} location (in array)
 * @memberof Core
 */
export function insert<T>(item: T, array: T[], compareFunction?: CompareFunction<T>): number {
	var location = locationOf(item, array, compareFunction);
	array.splice(location, 0, item);

	return location;
}

/**
 * Finds where something would fit into a sorted array
 * @param {any} item
 * @param {array} array
 * @param {function} [compareFunction]
 * @param {function} [_start]
 * @param {function} [_end]
 * @returns {number} location (in array)
 * @memberof Core
 */
export function locationOf<T, U = T>(item: U, array: ArrayLike<T>, compareFunction?: CompareFunction<T, U>, _start?: number, _end?: number): number {
	var start = _start || 0;
	var end = _end || array.length;
	var pivot = parseInt((start + (end - start) / 2) as unknown as string);
	var compared;
	if(!compareFunction){
		compareFunction = function(a: unknown, b: unknown) {
			if((a as number) > (b as number)) return 1;
			if((a as number) < (b as number)) return -1;
			if(a == b) return 0;
		};
	}
	if(end-start <= 0) {
		return pivot;
	}

	compared = compareFunction(array[pivot], item);
	if(end-start === 1) {
		return compared! >= 0 ? pivot : pivot + 1;
	}
	if(compared === 0) {
		return pivot;
	}
	if(compared === -1) {
		return locationOf(item, array, compareFunction, pivot, end);
	} else{
		return locationOf(item, array, compareFunction, start, pivot);
	}
}

/**
 * Finds index of something in a sorted array
 * Returns -1 if not found
 * @param {any} item
 * @param {array} array
 * @param {function} [compareFunction]
 * @param {function} [_start]
 * @param {function} [_end]
 * @returns {number} index (in array) or -1
 * @memberof Core
 */
export function indexOfSorted<T, U = T>(item: U, array: ArrayLike<T>, compareFunction?: CompareFunction<T, U>, _start?: number, _end?: number): number {
	var start = _start || 0;
	var end = _end || array.length;
	var pivot = parseInt((start + (end - start) / 2) as unknown as string);
	var compared;
	if(!compareFunction){
		compareFunction = function(a: unknown, b: unknown) {
			if((a as number) > (b as number)) return 1;
			if((a as number) < (b as number)) return -1;
			if(a == b) return 0;
		};
	}
	if(end-start <= 0) {
		return -1; // Not found
	}

	compared = compareFunction(array[pivot], item);
	if(end-start === 1) {
		return compared === 0 ? pivot : -1;
	}
	if(compared === 0) {
		return pivot; // Found
	}
	if(compared === -1) {
		return indexOfSorted(item, array, compareFunction, pivot, end);
	} else{
		return indexOfSorted(item, array, compareFunction, start, pivot);
	}
}
/**
 * Find the bounds of an element
 * taking padding and margin into account
 * @param {element} el
 * @returns {{ width: Number, height: Number}}
 * @memberof Core
 */
export function bounds(el: Element): { width: number; height: number } {

	var style = window.getComputedStyle(el);
	var widthProps = ["width", "paddingRight", "paddingLeft", "marginRight", "marginLeft", "borderRightWidth", "borderLeftWidth"] as const;
	var heightProps = ["height", "paddingTop", "paddingBottom", "marginTop", "marginBottom", "borderTopWidth", "borderBottomWidth"] as const;

	var width = 0;
	var height = 0;

	widthProps.forEach(function(prop){
		width += parseFloat(style[prop]) || 0;
	});

	heightProps.forEach(function(prop){
		height += parseFloat(style[prop]) || 0;
	});

	return {
		height: height,
		width: width
	};

}

/**
 * Find the bounds of an element
 * taking padding, margin and borders into account
 * @param {element} el
 * @returns {{ width: Number, height: Number}}
 * @memberof Core
 */
export function borders(el: Element): { width: number; height: number } {

	var style = window.getComputedStyle(el);
	var widthProps = ["paddingRight", "paddingLeft", "marginRight", "marginLeft", "borderRightWidth", "borderLeftWidth"] as const;
	var heightProps = ["paddingTop", "paddingBottom", "marginTop", "marginBottom", "borderTopWidth", "borderBottomWidth"] as const;

	var width = 0;
	var height = 0;

	widthProps.forEach(function(prop){
		width += parseFloat(style[prop]) || 0;
	});

	heightProps.forEach(function(prop){
		height += parseFloat(style[prop]) || 0;
	});

	return {
		height: height,
		width: width
	};

}

/**
 * Find the bounds of any node
 * allows for getting bounds of text nodes by wrapping them in a range
 * @param {node} node
 * @returns {BoundingClientRect}
 * @memberof Core
 */
export function nodeBounds(node: Node): DOMRect {
	let elPos;
	let doc = node.ownerDocument!;
	if(node.nodeType == Node.TEXT_NODE){
		let elRange = doc.createRange();
		elRange.selectNodeContents(node);
		elPos = elRange.getBoundingClientRect();
	} else {
		elPos = (node as Element).getBoundingClientRect();
	}
	return elPos;
}

/**
 * Find the equivalent of getBoundingClientRect of a browser window
 * @returns {{ width: Number, height: Number, top: Number, left: Number, right: Number, bottom: Number }}
 * @memberof Core
 */
export function windowBounds(): { width: number; height: number; top: number; left: number; right: number; bottom: number } {

	var width = window.innerWidth;
	var height = window.innerHeight;

	return {
		top: 0,
		left: 0,
		right: width,
		bottom: height,
		width: width,
		height: height
	};

}

/**
 * Gets the index of a node in its parent
 * @param {Node} node
 * @param {string} typeId
 * @return {number} index
 * @memberof Core
 */
export function indexOfNode(node: Node, typeId: number): number {
	var parent = node.parentNode!;
	var children = parent.childNodes;
	var sib;
	var index = -1;
	for (var i = 0; i < children.length; i++) {
		sib = children[i];
		if (sib.nodeType === typeId) {
			index++;
		}
		if (sib == node) break;
	}

	return index;
}

/**
 * Gets the index of a text node in its parent
 * @param {node} textNode
 * @returns {number} index
 * @memberof Core
 */
export function indexOfTextNode(textNode: Node): number {
	return indexOfNode(textNode, TEXT_NODE);
}

/**
 * Gets the index of an element node in its parent
 * @param {element} elementNode
 * @returns {number} index
 * @memberof Core
 */
export function indexOfElementNode(elementNode: Node): number {
	return indexOfNode(elementNode, ELEMENT_NODE);
}

/**
 * Check if extension is xml
 * @param {string} ext
 * @returns {boolean}
 * @memberof Core
 */
export function isXml(ext: string): boolean {
	return ["xml", "opf", "ncx"].indexOf(ext) > -1;
}

/**
 * Create a new blob
 * @param {any} content
 * @param {string} mime
 * @returns {Blob}
 * @memberof Core
 */
export function createBlob(content: BlobPart, mime: string): Blob {
	return new Blob([content], {type : mime });
}

/**
 * Create a new blob url
 * @param {any} content
 * @param {string} mime
 * @returns {string} url
 * @memberof Core
 */
export function createBlobUrl(content: BlobPart, mime: string): string {
	var tempUrl;
	var blob = createBlob(content, mime);

	tempUrl = _URL!.createObjectURL(blob);

	return tempUrl;
}

/**
 * Remove a blob url
 * @param {string} url
 * @memberof Core
 */
export function revokeBlobUrl(url: string): void {
	return _URL!.revokeObjectURL(url);
}

/**
 * Create a new base64 encoded url
 * @param {any} content
 * @param {string} mime
 * @returns {string} url
 * @memberof Core
 */
export function createBase64Url(content: string, mime: string): string;
export function createBase64Url(content: unknown, mime: string): string | undefined;
export function createBase64Url(content: unknown, mime: string): string | undefined {
	var data;
	var datauri;

	if (typeof(content) !== "string") {
		// Only handles strings
		return;
	}

	data = btoa(content);

	datauri = "data:" + mime + ";base64," + data;

	return datauri;
}

/**
 * Get type of an object
 * @param {object} obj
 * @returns {string} type
 * @memberof Core
 */
export function type(obj: unknown): string {
	return Object.prototype.toString.call(obj).slice(8, -1);
}

/**
 * Parse xml (or html) markup
 * @param {string} markup
 * @param {string} mime
 * @param {boolean} forceXMLDom force using xmlDom to parse instead of native parser
 * @returns {document} document
 * @memberof Core
 */
export function parse(markup: string, mime: string, forceXMLDom?: boolean): Document {
	var doc;
	var Parser: typeof DOMParser;

	if (typeof DOMParser === "undefined" || forceXMLDom) {
		Parser = XMLDOMParser as unknown as typeof DOMParser;
	} else {
		Parser = DOMParser;
	}

	// Remove byte order mark before parsing
	// https://www.w3.org/International/questions/qa-byte-order-mark
	if(markup.charCodeAt(0) === 0xFEFF) {
		markup = markup.slice(1);
	}

	// Chromium's Rust XML parser rejects a root name followed directly by the
	// internal subset ("<!DOCTYPE html[]>"), which is well-formed XML.
	// Insert the optional whitespace so those documents still parse. Only the
	// prolog DOCTYPE is touched: a literal one in CDATA or a comment stays as is.
	markup = markup.replace(/^(\s*(?:<\?(?:(?!\?>)[\s\S])*\?>\s*|<!--(?:(?!-->)[\s\S])*-->\s*)*<!DOCTYPE\s+[^\s[>]+)\[/, "$1 [");

	doc = new Parser().parseFromString(markup, mime as DOMParserSupportedType);

	return doc;
}

/**
 * querySelector polyfill
 * @param {element} el
 * @param {string} sel selector string
 * @returns {element} element
 * @memberof Core
 */
export function qs<E extends Element = Element>(el: ParentNode, sel: string): E | null | undefined {
	var elements;
	if (!el) {
		throw new Error("No Element Provided");
	}

	if (typeof el.querySelector != "undefined") {
		return el.querySelector<E>(sel);
	} else {
		elements = (el as Element).getElementsByTagName(sel);
		if (elements.length) {
			return elements[0] as E;
		}
	}
}

/**
 * querySelectorAll polyfill
 * @param {element} el
 * @param {string} sel selector string
 * @returns {element[]} elements
 * @memberof Core
 */
export function qsa<E extends Element = Element>(el: ParentNode, sel: string): NodeListOf<E> | HTMLCollectionOf<E> {

	if (typeof el.querySelector != "undefined") {
		return el.querySelectorAll<E>(sel);
	} else {
		return (el as Element).getElementsByTagName(sel) as HTMLCollectionOf<E>;
	}
}

/**
 * querySelector by property
 * @param {element} el
 * @param {string} sel selector string
 * @param {object[]} props
 * @returns {element[]} elements
 * @memberof Core
 */
export function qsp(el: ParentNode, sel: string, props: Record<string, string>): Element | null | undefined {
	var q, filtered;
	if (typeof el.querySelector != "undefined") {
		sel += "[";
		for (var prop in props) {
			sel += prop + "~='" + props[prop] + "'";
		}
		sel += "]";
		return el.querySelector(sel);
	} else {
		q = (el as Element).getElementsByTagName(sel);
		filtered = (Array.prototype.slice.call(q, 0) as Element[]).filter(function(el) {
			for (var prop in props) {
				if(el.getAttribute(prop) === props[prop]){
					return true;
				}
			}
			return false;
		});

		if (filtered) {
			return filtered[0];
		}
	}
}

/**
 * Sprint through all text nodes in a document
 * @memberof Core
 * @param  {element} root element to start with
 * @param  {function} func function to run on each element
 */
export function sprint(root: Node, func: (node: Text) => void): void {
	var doc = (root.ownerDocument || root) as Document;
	if (typeof(doc.createTreeWalker) !== "undefined") {
		treeWalker(root, func, NodeFilter.SHOW_TEXT);
	} else {
		walk(root, function(node: Node) {
			if (node && node.nodeType === 3) { // Node.TEXT_NODE
				func(node as Text);
			}
		// @ts-expect-error walk() takes two arguments; the extra one is ignored at runtime
		}, true);
	}
}

/**
 * Create a treeWalker
 * @memberof Core
 * @param  {element} root element to start with
 * @param  {function} func function to run on each element
 * @param  {function | object} filter function or object to filter with
 */
export function treeWalker<N extends Node = Node>(root: Node, func: (node: N) => void, filter: number): void {
	var treeWalker = (document as {
		createTreeWalker(root: Node, whatToShow?: number, filter?: NodeFilter | null, expandEntityReferences?: boolean): TreeWalker;
	}).createTreeWalker(root, filter, null, false);
	let node;
	while ((node = treeWalker.nextNode())) {
		func(node as N);
	}
}

/**
 * @memberof Core
 * @param {node} node
 * @param {callback} return false for continue,true for break inside callback
 */
export function walk(node: Node, callback: (node: Node) => unknown): true | undefined {
	if(callback(node)){
		return true;
	}
	node = node.firstChild!;
	if(node){
		do{
			let walked = walk(node,callback);
			if(walked){
				return true;
			}
			node = node.nextSibling!;
		} while(node);
	}
}

/**
 * Convert a blob to a base64 encoded string
 * @param {Blog} blob
 * @returns {string}
 * @memberof Core
 */
export function blob2base64(blob: Blob): Promise<string> {
	return new Promise<string>(function(resolve, reject) {
		var reader = new FileReader();
		reader.readAsDataURL(blob);
		reader.onloadend = function() {
			resolve(reader.result as string);
		};
	});
}


/** Instance type of `new defer<T>()`. */
export type Defer<T = unknown> = defer<T>;

/** Construct side of the `defer` function below (erased at compile time). */
declare class defer<T = unknown> {
	readonly resolve: (value?: T | PromiseLike<T>) => void;
	readonly reject: (reason?: unknown) => void;
	readonly id: string;
	readonly promise: Promise<T>;
}

/**
 * Creates a new pending promise and provides methods to resolve or reject it.
 * From: https://developer.mozilla.org/en-US/docs/Mozilla/JavaScript_code_modules/Promise.jsm/Deferred#backwards_forwards_compatible
 * @memberof Core
 */
function defer(this: any) {
	/* A method to resolve the associated Promise with the value passed.
	 * If the promise is already settled it does nothing.
	 *
	 * @param {anything} value : This value is used to resolve the promise
	 * If the value is a Promise then the associated promise assumes the state
	 * of Promise passed as value.
	 */
	this.resolve = null;

	/* A method to reject the associated Promise with the value passed.
	 * If the promise is already settled it does nothing.
	 *
	 * @param {anything} reason: The reason for the rejection of the Promise.
	 * Generally its an Error object. If however a Promise is passed, then the Promise
	 * itself will be the reason for rejection no matter the state of the Promise.
	 */
	this.reject = null;

	this.id = uuid();

	/* A newly created Pomise object.
	 * Initially in pending state.
	 */
	this.promise = new Promise<unknown>((resolve, reject) => {
		this.resolve = resolve;
		this.reject = reject;
	});
	Object.freeze(this);
}
// Exported separately: the ambient class above can only merge with a local function
export { defer };

/**
 * querySelector with filter by epub type
 * @param {element} html
 * @param {string} element element type to find
 * @param {string} type epub type to find
 * @returns {element[]} elements
 * @memberof Core
 */
export function querySelectorByType(html: ParentNode, element: string, type: string): Element | undefined {
	var query: Element | ArrayLike<Element> | null | undefined;
	if (typeof html.querySelector != "undefined") {
		query = html.querySelector(`${element}[*|type="${type}"]`);
	}
	// Handle IE not supporting namespaced epub:type in querySelector
	if(!query || (query as ArrayLike<Element>).length === 0) {
		query = qsa(html, element);
		for (var i = 0; i < (query as ArrayLike<Element>).length; i++) {
			if((query as ArrayLike<Element>)[i].getAttributeNS("http://www.idpf.org/2007/ops", "type") === type ||
				 (query as ArrayLike<Element>)[i].getAttribute("epub:type") === type) {
				return (query as ArrayLike<Element>)[i];
			}
		}
	} else {
		return query as Element;
	}
}

/**
 * Find direct descendents of an element
 * @param {element} el
 * @returns {element[]} children
 * @memberof Core
 */
export function findChildren(el: Node): Element[] {
	var result: Element[] = [];
	var childNodes = el.childNodes;
	for (var i = 0; i < childNodes.length; i++) {
		let node = childNodes[i];
		if (node.nodeType === 1) {
			result.push(node as Element);
		}
	}
	return result;
}

/**
 * Find all parents (ancestors) of an element
 * @param {element} node
 * @returns {element[]} parents
 * @memberof Core
 */
export function parents(node: Node): Node[] {
	var nodes = [node];
	for (; node; node = node.parentNode!) {
		nodes.unshift(node);
	}
	return nodes
}

/**
 * Find all direct descendents of a specific type
 * @param {element} el
 * @param {string} nodeName
 * @param {boolean} [single]
 * @returns {element[]} children
 * @memberof Core
 */
export function filterChildren(el: Node, nodeName: string, single: true): Element | undefined;
export function filterChildren(el: Node, nodeName: string, single?: false): Element[];
export function filterChildren(el: Node, nodeName: string, single?: boolean): Element | Element[] | undefined;
export function filterChildren(el: Node, nodeName: string, single?: boolean): Element | Element[] | undefined {
	var result: Element[] = [];
	var childNodes = el.childNodes;
	for (var i = 0; i < childNodes.length; i++) {
		let node = childNodes[i];
		if (node.nodeType === 1 && node.nodeName.toLowerCase() === nodeName) {
			if (single) {
				return node as Element;
			} else {
				result.push(node as Element);
			}
		}
	}
	if (!single) {
		return result;
	}
}

/**
 * Filter all parents (ancestors) with tag name
 * @param {element} node
 * @param {string} tagname
 * @returns {element[]} parents
 * @memberof Core
 */
export function getParentByTagName(node: Node, tagname: string): Element | undefined {
	let parent: Element;
	if (node === null || tagname === '') return;
	parent = node.parentNode as Element;
	while (parent.nodeType === 1) {
		if (parent.tagName.toLowerCase() === tagname) {
			return parent;
		}
		parent = parent.parentNode as Element;
	}
}

/**
 * Lightweight Polyfill for DOM Range
 * @class
 * @memberof Core
 */
export class RangeObject {
	declare collapsed: boolean;
	declare commonAncestorContainer: Node;
	declare endContainer: Node;
	declare endOffset: number;
	declare startContainer: Node;
	declare startOffset: number;

	constructor() {
		this.collapsed = false;
		this.commonAncestorContainer = undefined!;
		this.endContainer = undefined!;
		this.endOffset = undefined!;
		this.startContainer = undefined!;
		this.startOffset = undefined!;
	}

	setStart(startNode: Node, startOffset: number): void {
		this.startContainer = startNode;
		this.startOffset = startOffset;

		if (!this.endContainer) {
			this.collapse(true);
		} else {
			this.commonAncestorContainer = this._commonAncestorContainer()!;
		}

		this._checkCollapsed();
	}

	setEnd(endNode: Node, endOffset: number): void {
		this.endContainer = endNode;
		this.endOffset = endOffset;

		if (!this.startContainer) {
			this.collapse(false);
		} else {
			this.collapsed = false;
			this.commonAncestorContainer = this._commonAncestorContainer()!;
		}

		this._checkCollapsed();
	}

	collapse(toStart?: boolean): void {
		this.collapsed = true;
		if (toStart) {
			this.endContainer = this.startContainer;
			this.endOffset = this.startOffset;
			this.commonAncestorContainer = this.startContainer.parentNode!;
		} else {
			this.startContainer = this.endContainer;
			this.startOffset = this.endOffset;
			// TODO(types): endOffset is a number, so this is always undefined; endContainer.parentNode was likely intended
			this.commonAncestorContainer = (this.endOffset as unknown as Node).parentNode!;
		}
	}

	selectNode(referenceNode: Node): void {
		let parent = referenceNode.parentNode!;
		let index = Array.prototype.indexOf.call(parent.childNodes, referenceNode);
		this.setStart(parent, index);
		this.setEnd(parent, index + 1);
	}

	selectNodeContents(referenceNode: Node): void {
		// TODO(types): NodeList - 1 is NaN, so `end` is always undefined (and unused)
		let end = referenceNode.childNodes[(referenceNode.childNodes as unknown as number) - 1];
		// TODO(types): `parent` is the global window.parent here, so non-text nodes throw; referenceNode was likely intended
		let endIndex = (referenceNode.nodeType === 3) ?
				referenceNode.textContent!.length : (parent as unknown as Node).childNodes.length;
		this.setStart(referenceNode, 0);
		this.setEnd(referenceNode, endIndex);
	}

	_commonAncestorContainer(startContainer?: Node, endContainer?: Node): Node | undefined {
		var startParents = parents(startContainer || this.startContainer);
		var endParents = parents(endContainer || this.endContainer);

		if (startParents[0] != endParents[0]) return undefined;

		for (var i = 0; i < startParents.length; i++) {
			if (startParents[i] != endParents[i]) {
				return startParents[i - 1];
			}
		}
	}

	_checkCollapsed(): void {
		if (this.startContainer === this.endContainer &&
				this.startOffset === this.endOffset) {
			this.collapsed = true;
		} else {
			this.collapsed = false;
		}
	}

	toString(): string | void {
		// TODO: implement walking between start and end to find text
	}
}
