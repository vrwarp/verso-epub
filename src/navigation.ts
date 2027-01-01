import {qs, qsa, querySelectorByType, filterChildren, getParentByTagName} from "./utils/core";
import {resolveHref} from "./utils/path";

export interface NavItem {
	id: string;
	href: string;
	label: string;
	subitems: NavItem[];
	parent?: string;
}

export interface LandmarkItem {
	href?: string;
	label?: string;
	type?: string;
}

/** Navigation entry of a JSON manifest; `label` and `subitems` are filled in on load */
export interface NavItemJson extends Omit<NavItem, "label" | "subitems"> {
	title?: string;
	children?: NavItemJson[];
	label?: string;
	subitems?: NavItem[];
}

/**
 * Navigation Parser
 * @param {document} xml navigation html / xhtml / ncx
 * @param {string} [path] path of the navigation document, relative to the package
 */
class Navigation {
	declare path: string | undefined;
	declare toc: NavItem[];
	declare tocByHref: Record<string, number>;
	declare tocById: Record<string, number>;
	declare landmarks: LandmarkItem[];
	declare landmarksByType: Record<string, number>;
	declare length: number;

	constructor(xml?: Document | NavItemJson[], path?: string) {
		this.path = path;
		this.toc = [];
		this.tocByHref = {};
		this.tocById = {};

		this.landmarks = [];
		this.landmarksByType = {};

		this.length = 0;
		if (xml) {
			this.parse(xml);
		}
	}

	/**
	 * Parse out the navigation items
	 * @param {document} xml navigation html / xhtml / ncx
	 */
	parse(xml: Document | NavItemJson[]): void {
		let isXml = (xml as Document).nodeType;
		let html;
		let ncx;

		if (isXml) {
			html = qs(xml as Document, "html");
			ncx = qs(xml as Document, "ncx");
		}

		if (!isXml) {
			this.toc = this.load(xml as NavItemJson[]);
		} else if(html) {
			this.toc = this.parseNav(xml as Document);
			this.landmarks = this.parseLandmarks(xml as Document);
		} else if(ncx){
			this.toc = this.parseNcx(xml as Document);
		}

		this.length = 0;

		this.unpack(this.toc);
	}

	/**
	 * Unpack navigation items
	 * @private
	 * @param  {array} toc
	 */
	unpack(toc: NavItem[]): void {
		var item: NavItem;

		for (var i = 0; i < toc.length; i++) {
			item = toc[i];

			if (item.href) {
				this.tocByHref[item.href] = i;
			}

			if (item.id) {
				this.tocById[item.id] = i;
			}

			this.length++;

			if (item.subitems.length) {
				this.unpack(item.subitems);
			}
		}

	}

	/**
	 * Get an item from the navigation
	 * @param  {string} target
	 * @return {object} navItem
	 */
	get(): NavItem[];
	get(target: string): NavItem | undefined;
	get(target?: string): NavItem | NavItem[] | undefined {
		var index: number | undefined;

		if(!target) {
			return this.toc;
		}

		if(target.indexOf("#") === 0) {
			target = target.substring(1);
			index = this.tocById[target];
		} else if(target in this.tocByHref){
			index = this.tocByHref[target];
		}

		return this.getByIndex(target, index, this.toc);
	}

	/**
	 * Get an item from navigation subitems recursively by index
	 * @param  {string} target
	 * @param  {number} index
	 * @param  {array} navItems
	 * @return {object} navItem
	 */
	getByIndex(target: string, index: number | undefined, navItems: NavItem[]): NavItem | undefined {
		if (navItems.length === 0) {
			return;
		}

		const item = navItems[index!];
		if (item && (target === item.id || target === item.href)) {
			return item;
		} else {
			let result: NavItem | undefined;
			for (let i = 0; i < navItems.length; ++i) {
				result = this.getByIndex(target, index, navItems[i].subitems);
				if (result) {
					break;
				}
			}
			return result;
		}
	}

	/**
	 * Get a landmark by type
	 * List of types: https://idpf.github.io/epub-vocabs/structure/
	 * @param  {string} type
	 * @return {object} landmarkItem
	 */
	landmark(): LandmarkItem[];
	landmark(type: string): LandmarkItem | undefined;
	landmark(type?: string): LandmarkItem | LandmarkItem[] | undefined {
		var index: number;

		if(!type) {
			return this.landmarks;
		}

		index = this.landmarksByType[type];

		return this.landmarks[index];
	}

	/**
	 * Parse toc from a Epub > 3.0 Nav
	 * @private
	 * @param  {document} navHtml
	 * @return {array} navigation list
	 */
	parseNav(navHtml: Document): NavItem[] {
		var navElement = querySelectorByType(navHtml, "nav", "toc");
		var list: NavItem[] = [];

		if (!navElement) return list;

		let navList = filterChildren(navElement, "ol", true);
		if (!navList) return list;

		list = this.parseNavList(navList);
		return list;
	}

	/**
	 * Parses lists in the toc
	 * @param  {document} navListHtml
	 * @param  {string} parent id
	 * @return {array} navigation list
	 */
	parseNavList(navListHtml: Element, parent?: string): NavItem[] {
		const result: NavItem[] = [];

		if (!navListHtml) return result;
		if (!navListHtml.children) return result;
		
		for (let i = 0; i < navListHtml.children.length; i++) {
			const item = this.navItem(navListHtml.children[i], parent);

			if (item) {
				result.push(item);
			}
		}

		return result;
	}

	/**
	 * Create a navItem
	 * @private
	 * @param  {element} item
	 * @return {object} navItem
	 */
	navItem(item: Element, parent?: string): NavItem | undefined {
		let id = item.getAttribute("id") || undefined;
		let content = filterChildren(item, "a", true)
			|| filterChildren(item, "span", true);

		if (!content) {
			return;
		}

		let src = resolveHref(content.getAttribute("href") || "", this.path);
		
		if (!id) {
			id = src;
		}
		let text = content.textContent || "";

		let subitems: NavItem[] = [];
		let nested = filterChildren(item, "ol", true);
		if (nested) {
			subitems = 	this.parseNavList(nested, id);
		}

		return {
			"id": id,
			"href": src,
			"label": text,
			"subitems" : subitems,
			"parent" : parent
		};
	}

	/**
	 * Parse landmarks from a Epub > 3.0 Nav
	 * @private
	 * @param  {document} navHtml
	 * @return {array} landmarks list
	 */
	parseLandmarks(navHtml: Document): LandmarkItem[] {
		var navElement = querySelectorByType(navHtml, "nav", "landmarks");
		var navItems = navElement ? qsa(navElement, "li") : [];
		var length = navItems.length;
		var i;
		var list: LandmarkItem[] = [];
		var item;

		if(!navItems || length === 0) return list;

		for (i = 0; i < length; ++i) {
			item = this.landmarkItem(navItems[i]);
			if (item) {
				list.push(item);
				this.landmarksByType[item.type!] = i;
			}
		}

		return list;
	}

	/**
	 * Create a landmarkItem
	 * @private
	 * @param  {element} item
	 * @return {object} landmarkItem
	 */
	landmarkItem(item: Element): LandmarkItem | undefined {
		let content = filterChildren(item, "a", true);

		if (!content) {
			return;
		}

		let type = content.getAttributeNS("http://www.idpf.org/2007/ops", "type") || undefined;
		let href = resolveHref(content.getAttribute("href") || "", this.path);
		let text = content.textContent || "";

		return {
			"href": href,
			"label": text,
			"type" : type
		};
	}

	/**
	 * Parse from a Epub > 3.0 NC
	 * @private
	 * @param  {document} navHtml
	 * @return {array} navigation list
	 */
	parseNcx(tocXml: Document): NavItem[] {
		var navPoints = qsa(tocXml, "navPoint");
		var length = navPoints.length;
		var i;
		var toc: Record<string, NavItem> = {};
		var list: NavItem[] = [];
		var item: NavItem, parent: NavItem;

		if(!navPoints || length === 0) return list;

		for (i = 0; i < length; ++i) {
			item = this.ncxItem(navPoints[i]);
			toc[item.id] = item;
			if(!item.parent) {
				list.push(item);
			} else {
				parent = toc[item.parent];
				parent.subitems.push(item);
			}
		}

		return list;
	}

	/**
	 * Create a ncxItem
	 * @private
	 * @param  {element} item
	 * @return {object} ncxItem
	 */
	ncxItem(item: Element): NavItem {
		// id is `false` at runtime when the navPoint has no id
		var id = (item.getAttribute("id") || false) as string,
				content = qs(item, "content")!,
				src = resolveHref(content.getAttribute("src")!, this.path),
				navLabel = qs(item, "navLabel")!,
				text = navLabel.textContent ? navLabel.textContent : "",
				subitems: NavItem[] = [],
				parentNode = item.parentNode as Element | null,
				parent: string | undefined;

		if(parentNode && (parentNode.nodeName === "navPoint" || parentNode.nodeName.split(':').slice(-1)[0] === "navPoint")) {
			parent = parentNode.getAttribute("id")!;
		}


		return {
			"id": id,
			"href": src,
			"label": text,
			"subitems" : subitems,
			"parent" : parent
		};
	}

	/**
	 * Load Spine Items
	 * @param  {object} json the items to be loaded
	 * @return {Array} navItems
	 */
	load(json: NavItemJson[]): NavItem[] {
		return json.map((item: NavItemJson) => {
			item.label = item.title!;
			item.subitems = item.children ? this.load(item.children) : [];
			return item as NavItem;
		});
	}

	/**
	 * forEach pass through
	 * @param  {Function} fn function to run on each item
	 * @return {method} forEach loop
	 */
	forEach(fn: (item: NavItem, index: number, array: NavItem[]) => void): void {
		return this.toc.forEach(fn);
	}
}

export default Navigation;
