import assert from 'assert';
import ePub from '../src/epub';
import Queue from '../src/utils/queue';
import { RangeObject } from '../src/utils/core';
import Annotations from '../src/annotations';
import Themes from '../src/themes';
import Mapping from '../src/mapping';
import Contents from '../src/contents';
import Section from '../src/section';
import Navigation from '../src/navigation';
import ContinuousViewManager from '../src/managers/continuous';

const timeout = (promise, ms = 1000) => Promise.race([
	promise,
	new Promise((resolve, reject) => setTimeout(() => reject(new Error("timed out")), ms))
]);

describe('Regressions', function() {
	let added = [];
	const attach = (element) => {
		document.body.appendChild(element);
		added.push(element);
		return element;
	};
	const frame = () => {
		const iframe = attach(document.createElement("iframe"));
		const doc = iframe.contentDocument;
		doc.open();
		doc.write("<html><head></head><body><p>one two three</p></body></html>");
		doc.close();
		return doc;
	};
	afterEach(() => {
		added.forEach((element) => element.remove());
		added = [];
	});

	describe('Queue#dequeue', function() {
		it('resolves when there is nothing to run', function() {
			return new Queue().dequeue();
		});

		it('resolves a synchronous task with its return value', async function() {
			const queue = new Queue();
			assert.strictEqual(await timeout(queue.enqueue(() => 5)), 5);
			const value = { a: 1 };
			assert.strictEqual(await timeout(queue.enqueue(() => value)), value);
		});
	});

	describe('RangeObject', function() {
		it('collapses to the end', function() {
			const p = attach(document.createElement("p"));
			p.textContent = "text";
			const range = new RangeObject();
			range.setStart(p.firstChild, 0);
			range.setEnd(p.firstChild, 2);
			range.collapse(false);
			assert.strictEqual(range.commonAncestorContainer, p);
		});

		it('selects the contents of an element', function() {
			const p = attach(document.createElement("p"));
			p.append(document.createElement("b"), document.createElement("i"));
			const range = new RangeObject();
			range.selectNodeContents(p);
			assert.strictEqual(range.endContainer, p);
			assert.strictEqual(range.endOffset, 2);
		});
	});

	describe('Annotations#each', function() {
		it('visits every annotation', function() {
			const hook = { register() {} };
			const annotations = new Annotations({ hooks: { render: hook, unloaded: hook }, views: () => [] });
			annotations.highlight("epubcfi(/6/4!/4/2,/1:0,/1:3)");
			annotations.underline("epubcfi(/6/4!/4/2,/1:4,/1:7)");
			const types = [];
			annotations.each((annotation) => types.push(annotation.type));
			assert.deepStrictEqual(types, ["highlight", "underline"]);
		});
	});

	describe('Annotations#remove', function() {
		it('updates the section index when no view is mounted', function() {
			const hook = { register() {} };
			const annotations = new Annotations({ hooks: { render: hook, unloaded: hook }, views: () => [] });
			const cfi = "epubcfi(/6/4!/4/2,/1:0,/1:3)";
			const { sectionIndex } = annotations.highlight(cfi);
			annotations.remove(cfi, "highlight");
			assert.deepStrictEqual(annotations._annotationsBySectionIndex[sectionIndex], []);
		});
	});

	describe('Themes', function() {
		const setup = () => {
			const added = [];
			const contents = {
				addClass() {},
				removeClass() {},
				addStylesheetRules: (rules, key) => added.push(key)
			};
			const themes = new Themes({
				hooks: { content: { register() {} } },
				getContents: () => [contents]
			});
			return { themes, added, contents };
		};

		it('updates the selected theme when it is registered again', function() {
			const { themes, added, contents } = setup();
			themes.registerRules("dark", { body: { color: "#000" } });
			themes.select("dark");
			themes.inject(contents);
			added.length = 0;
			themes.registerRules("dark", { body: { color: "#fff" } });
			assert.deepStrictEqual(added, ["dark"]);
		});

		it('does not apply a theme that is no longer selected', function() {
			const { themes, added, contents } = setup();
			themes.registerRules("dark", { body: { color: "#000" } });
			themes.select("dark");
			themes.inject(contents);
			themes.select("light");
			added.length = 0;
			themes.registerRules("dark", { body: { color: "#fff" } });
			assert.deepStrictEqual(added, []);
		});
	});

	describe('Book#store', function() {
		it('keeps base64 replacements', async function() {
			const book = ePub("/fixtures/alice/OPS/package.opf", { replacements: "base64" });
			await book.ready;
			book.resources.replacements = () => Promise.resolve([]);
			book.resources.replaceCss = () => Promise.resolve([]);
			book.store("regression-store");
			await book.opened;
			await Promise.resolve();
			assert.strictEqual(book.resources.settings.replacements, "base64");
		});
	});

	describe('Mapping#section', function() {
		it('maps the columns of a view', function() {
			const doc = frame();
			const layout = { columnWidth: 400, gap: 0, spreadWidth: 400, divisor: 1 };
			const contents = { document: doc, scrollWidth: () => 400 };
			const mapping = new Mapping(layout, "ltr", "horizontal");
			const pages = mapping.section({ document: doc, contents, section: { cfiBase: "/6/4" } });
			assert.strictEqual(pages.length, 1);
		});
	});

	describe('Contents', function() {
		const create = () => {
			const doc = frame();
			return new Contents(doc, doc.body, "/6/4", 0);
		};

		it('maps the columns of its document', function() {
			const contents = create();
			const pages = contents.map({ columnWidth: 400, gap: 0, spreadWidth: 400, divisor: 1 });
			assert.ok(pages.length > 0);
			contents.destroy();
		});

		it('writes the maximum scale of the viewport', function() {
			const contents = create();
			contents.viewport({ width: 100, scale: 1, scalable: "yes", minimum: "1", maximum: "3" });
			const meta = contents.document.querySelector("meta[name='viewport']").getAttribute("content");
			assert.ok(meta.includes("maximum-scale=3"), meta);
			assert.ok(meta.includes("minimum-scale=1"), meta);
			contents.destroy();
		});
	});

	describe('Section#render', function() {
		it('serializes without a native XMLSerializer', async function() {
			const Native = window.XMLSerializer;
			const section = new Section({ url: "/x.xhtml", href: "x.xhtml", properties: [] });
			const doc = new DOMParser().parseFromString('<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body><p>x</p></body></html>', "application/xhtml+xml");
			const { DOMParser: XmlDomParser } = require("@xmldom/xmldom");
			const xml = new XmlDomParser().parseFromString(new Native().serializeToString(doc), "application/xhtml+xml");
			window.XMLSerializer = undefined;
			try {
				section.contents = xml.documentElement;
				const output = await timeout(section.render(() => Promise.resolve(xml)));
				assert.ok(output.includes("<p>x</p>"), output);
			} finally {
				window.XMLSerializer = Native;
			}
		});
	});

	describe('Navigation', function() {
		it('gives an NCX entry without an id an empty one', function() {
			const ncx = new DOMParser().parseFromString('<ncx><navMap><navPoint><navLabel><text>A</text></navLabel><content src="a.xhtml"/></navPoint></navMap></ncx>', "application/xml");
			assert.strictEqual(new Navigation(ncx).toc[0].id, "");
		});
	});

	describe('Rendition#display', function() {
		it('rejects when the section cannot be loaded', async function() {
			const book = ePub("/fixtures/alice/OPS/package.opf");
			await book.ready;
			const element = attach(document.createElement("div"));
			const rendition = book.renderTo(element, { width: 400, height: 400 });
			const section = book.spine.get(1);
			section.url = "/fixtures/missing.xhtml";
			let announced = false;
			rendition.on("displayerror", () => announced = true);
			const error = await timeout(rendition.display(section.href), 3000).then(() => null, (e) => e);
			assert.ok(error, "display resolved");
			assert.notStrictEqual(error.message, "timed out");
			assert.ok(announced);
			book.destroy();
		});
	});

	describe('Paginated width', function() {
		const pageWidth = 400;
		const open = async (css) => {
			const book = ePub("/fixtures/alice/OPS/package.opf");
			await book.ready;
			book.spine.hooks.serialize.register((output, section) => {
				section.output = section.output.replace("</head>", `<style>${css}</style></head>`);
			});
			const element = attach(document.createElement("div"));
			const rendition = book.renderTo(element, { width: pageWidth, height: 400, flow: "paginated", spread: "none" });
			await rendition.display(book.spine.get(3).href);
			const [view] = rendition.views().all();
			const range = view.contents.document.createRange();
			range.selectNodeContents(view.contents.document.body);
			return { book, pages: view.width() / pageWidth, pagesWithText: Math.ceil(range.getBoundingClientRect().right / pageWidth) };
		};

		[
			["ordinary text", ""],
			["text with margins and padding", "body{margin:0 5%;padding:0 2em}"],
			["text that hangs out to the left", "body>*{margin-left:-80px!important;position:relative}"]
		].forEach(([name, css]) => {
			it(`adds no blank page after ${name}`, async function() {
				const { book, pages, pagesWithText } = await open(css);
				assert.ok(pagesWithText > 1);
				assert.strictEqual(pages, pagesWithText);
				book.destroy();
			});
		});
	});

	describe('IframeView layout', function() {
		it('sizes scrolled vertical writing by its height, also after a resize', async function() {
			const book = ePub("/fixtures/alice/OPS/package.opf");
			await book.ready;
			book.spine.hooks.serialize.register((output, section) => {
				section.output = output.replace("</head>", "<style>html{writing-mode:vertical-rl}</style></head>");
			});
			const element = attach(document.createElement("div"));
			const rendition = book.renderTo(element, { width: 400, height: 400, flow: "scrolled-doc" });
			await rendition.display(book.spine.get(3).href);
			const [view] = rendition.views().all();
			const heights = [];
			const size = view.contents.size.bind(view.contents);
			view.contents.size = (width, height) => {
				heights.push([width, height]);
				size(width, height);
			};
			view.setLayout(view.layout);
			assert.deepStrictEqual(heights, [[null, view.layout.height]]);
			assert.ok(view.contents.document.body.offsetWidth > 400);
			book.destroy();
		});
	});

	describe('ContinuousViewManager', function() {
		const create = (options = {}) => new ContinuousViewManager(Object.assign({ view: function() {}, settings: {} }, options));

		it('can be created without settings', function() {
			create({ settings: undefined });
		});

		it('keeps its scrolled() method after scrolling', function() {
			const manager = create();
			manager.container = { scrollLeft: 0, scrollTop: 0 };
			manager.scrollTo(0, 10, true);
			manager.scrollBy(0, 10, true);
			assert.strictEqual(typeof manager.scrolled, "function");
		});

		it('hides the view that failed to display', async function() {
			const manager = create();
			const hidden = [];
			const view = (name, display) => ({
				displayed: false, display, show() {}, hide: () => hidden.push(name)
			});
			const views = [
				view("fails", () => Promise.reject(new Error("no"))),
				view("works", () => Promise.resolve({ show() {} }))
			];
			manager.bounds = () => ({});
			manager.isVisible = () => true;
			manager.views = { all: () => views };
			await manager.update(0);
			assert.deepStrictEqual(hidden, ["fails"]);
		});
	});
});
