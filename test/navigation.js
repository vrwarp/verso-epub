import assert from 'assert';
import { resolveHref } from '../src/utils/path';
import { substitute } from '../src/utils/replacements';

describe('Navigation hrefs', function() {

	it('should resolve relative to the package', function() {
		assert.equal( resolveHref("../Text/one.xhtml#a", "nav/toc.xhtml"), "Text/one.xhtml#a" );
		assert.equal( resolveHref("two.xhtml", "nav/toc.xhtml"), "nav/two.xhtml" );
		assert.equal( resolveHref("a.xhtml#c/../d", "nav/toc.xhtml"), "nav/a.xhtml#c/../d" );
	});

	it('should be left alone when nothing needs resolving', function() {
		assert.equal( resolveHref("one.xhtml", "toc.xhtml"), "one.xhtml" );
		assert.equal( resolveHref("../one.xhtml"), "../one.xhtml" );
		assert.equal( resolveHref("https://example.com/a", "nav/toc.xhtml"), "https://example.com/a" );
		assert.equal( resolveHref("#toc", "nav/toc.xhtml"), "#toc" );
		assert.equal( resolveHref("", "nav/toc.xhtml"), "" );
	});

});

describe('Resource substitution', function() {

	it('should replace encoded and decoded names', function() {
		assert.equal( substitute("中.jpg %E4%B8%AD.jpg", ["%E4%B8%AD.jpg"], ["blob:1"]), "blob:1 blob:1" );
	});

	it('should handle names with special characters', function() {
		assert.equal( substitute("a(1.jpg", ["a%281.jpg"], ["blob:1"]), "blob:1" );
		assert.equal( substitute("100%.jpg b.jpg", ["100%.jpg", "b.jpg"], ["blob:1", "blob:2"]), "blob:1 blob:2" );
	});

});
