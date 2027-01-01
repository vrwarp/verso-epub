import path from "path-webpack";

/** Result of parsing a path string. */
export interface ParsedPath {
	root: string;
	dir: string;
	base: string;
	ext: string;
	name: string;
}

/**
 * Creates a Path object for parsing and manipulation of a path strings
 *
 * Uses a polyfill for Nodejs path: https://nodejs.org/api/path.html
 * @param	{string} pathString	a url string (relative or absolute)
 * @class
 */
class Path {
	declare path: string;
	declare directory: string;
	declare filename: string;
	declare extension: string;
	// TODO(types): never assigned, so splitPath() always throws
	declare splitPathRe: RegExp;

	constructor(pathString: string) {
		var protocol;
		var parsed;

		protocol = pathString.indexOf("://");
		if (protocol > -1) {
			pathString = new URL(pathString).pathname;
		}

		parsed = this.parse(pathString);

		this.path = pathString;

		if (this.isDirectory(pathString)) {
			this.directory = pathString;
		} else {
			this.directory = parsed.dir + "/";
		}

		this.filename = parsed.base;
		this.extension = parsed.ext.slice(1);

	}

	/**
	 * Parse the path: https://nodejs.org/api/path.html#path_path_parse_path
	 * @param	{string} what
	 * @returns {object}
	 */
	parse (what: string): ParsedPath {
		return path.parse(what);
	}

	/**
	 * @param	{string} what
	 * @returns {boolean}
	 */
	isAbsolute (what?: string): boolean {
		return path.isAbsolute(what || this.path);
	}

	/**
	 * Check if path ends with a directory
	 * @param	{string} what
	 * @returns {boolean}
	 */
	isDirectory (what: string): boolean {
		return (what.charAt(what.length-1) === "/");
	}

	/**
	 * Resolve a path against the directory of the Path
	 *
	 * https://nodejs.org/api/path.html#path_path_resolve_paths
	 * @param	{string} what
	 * @returns {string} resolved
	 */
	resolve (what: string): string {
		return path.resolve(this.directory, what);
	}

	/**
	 * Resolve a path relative to the directory of the Path
	 *
	 * https://nodejs.org/api/path.html#path_path_relative_from_to
	 * @param	{string} what
	 * @returns {string} relative
	 */
	relative (what: string): string {
		var isAbsolute = what && (what.indexOf("://") > -1);

		if (isAbsolute) {
			return what;
		}

		return path.relative(this.directory, what);
	}

	splitPath(filename: string): string[] {
		return this.splitPathRe.exec(filename)!.slice(1);
	}

	/**
	 * Return the path string
	 * @returns {string} path
	 */
	toString (): string {
		return this.path;
	}
}

/**
 * Resolve an href found in a document to be relative to the package,
 * given the path of that document relative to the package.
 * Absolute urls and fragment-only hrefs are returned unchanged.
 * @param	{string} href
 * @param	{string} [documentPath]
 * @returns {string} href
 */
export function resolveHref(href: string, documentPath?: string): string {
	var directory = documentPath ? documentPath.slice(0, documentPath.lastIndexOf("/") + 1) : "";

	if (!directory || !href || /^([a-z][a-z\d+.-]*:|\/|#|\?)/i.test(href)) {
		return href;
	}

	// Only the path should be normalized, not a query or fragment
	let end = href.search(/[?#]/);
	if (end === -1) {
		end = href.length;
	}

	return path.join(directory, href.slice(0, end)) + href.slice(end);
}

export default Path;
