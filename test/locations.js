import assert from 'assert';
import Locations from '../src/locations';
import * as core from '../src/utils/core';

describe('Locations', function() {

	describe('#parse', function() {
		var chapter = require('./fixtures/locations.xhtml').default;

		it('parse locations from a document', function() {			
			var doc = core.parse(chapter, "application/xhtml+xml");
			var contents = doc.documentElement;
			var locations = new Locations();
			var result = locations.parse(contents, "/6/4[chap01ref]", 100);
			assert.equal(result.length, 15);

		});

		it('parse locations from xmldom', function() {
			var doc = core.parse(chapter, "application/xhtml+xml", true);
			var contents = doc.documentElement;

			var locations = new Locations();
			var result = locations.parse(contents, "/6/4[chap01ref]", 100);
			assert.equal(result.length, 15);

		});

		it('should start at the text, not the whitespace before it', function() {
			var doc = core.parse('<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>\n<p>One</p>\n</body></html>', "application/xhtml+xml");
			var result = new Locations().parse(doc.documentElement, "/6/4[chap01ref]", 100);
			assert.deepEqual(result, ["epubcfi(/6/4[chap01ref]!/4/2,/1:0,/1:3)"]);
		});

		it('should add one location for a section without text', function() {
			['<img src="a.jpg"/>', '\n<img src="a.jpg"/>\n'].forEach(function(content) {
				var doc = core.parse('<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' + content + '</body></html>', "application/xhtml+xml");
				var result = new Locations().parse(doc.documentElement, "/6/4[chap01ref]", 100);
				assert.deepEqual(result, ["epubcfi(/6/4[chap01ref]!/4)"]);
			});
		});

	});

});
