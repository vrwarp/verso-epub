import {defer, isXml, parse} from "./utils/core";
import request from "./utils/request";
import mime from "./utils/mime";
import Path from "./utils/path";
// @ts-expect-error -- the dist bundle ships without type declarations
import JSZip from "jszip/dist/jszip";

// Minimal local typing of JSZip: its own declarations pull in the Node typings.
export interface ZipEntry {
	name: string;
	async(type: "uint8array"): Promise<Uint8Array>;
	async(type: "string" | "base64"): Promise<string>;
}

export interface Zip {
	loadAsync(data: ArchiveInput, options?: { base64?: boolean }): Promise<Zip>;
	file(path: string): ZipEntry | null;
}

/** Data accepted by JSZip */
export type ArchiveInput = string | ArrayBuffer | Uint8Array | Blob;

/**
 * Handles Unzipping a requesting files from an Epub Archive
 * @class
 */
class Archive {
	declare zip: Zip;
	declare urlCache: Record<string, string>;

	constructor() {
		this.zip = undefined!;
		this.urlCache = {};

		this.checkRequirements();

	}

	/**
	 * Checks to see if JSZip exists in global namspace,
	 * Requires JSZip if it isn't there
	 * @private
	 */
	checkRequirements(): void {
		try {
			this.zip = new (JSZip as new () => Zip)();
		} catch (e) {
			throw new Error("JSZip lib not loaded");
		}
	}

	/**
	 * Open an archive
	 * @param  {binary} input
	 * @param  {boolean} [isBase64] tells JSZip if the input data is base64 encoded
	 * @return {Promise} zipfile
	 */
	open(input: ArchiveInput, isBase64?: boolean | string): Promise<Zip> {
		return this.zip.loadAsync(input, {"base64": isBase64 as boolean});
	}

	/**
	 * Load and Open an archive
	 * @param  {string} zipUrl
	 * @param  {boolean} [isBase64] tells JSZip if the input data is base64 encoded
	 * @return {Promise} zipfile
	 */
	openUrl(zipUrl: string, isBase64?: boolean): Promise<Zip> {
		return request(zipUrl, "binary")
			.then(function(this: Archive, data: unknown){
				return this.zip.loadAsync(data as ArchiveInput, {"base64": isBase64});
			}.bind(this));
	}

	/**
	 * Request a url from the archive
	 * @param  {string} url  a url to request from the archive
	 * @param  {string} [type] specify the type of the returned result
	 * @return {Promise<Blob | string | JSON | Document | XMLDocument>}
	 */
	request(url: string, type?: string | null): Promise<unknown> {
		var deferred = new defer<unknown>();
		var response: Promise<Blob | string> | undefined;
		var path = new Path(url);

		// If type isn't set, determine it from the file extension
		if(!type) {
			type = path.extension;
		}

		if(type == "blob"){
			response = this.getBlob(url);
		} else {
			response = this.getText(url);
		}

		if (response) {
			response.then(function (this: Archive, r: Blob | string) {
				let result = this.handleResponse(r, type!);
				deferred.resolve(result);
			}.bind(this));
		} else {
			deferred.reject({
				message : "File not found in the epub: " + url,
				stack : new Error().stack
			});
		}
		return deferred.promise;
	}

	/**
	 * Handle the response from request
	 * @private
	 * @param  {any} response
	 * @param  {string} [type]
	 * @return {any} the parsed result
	 */
	handleResponse(response: unknown, type?: string): unknown {
		var r;

		if(type == "json") {
			r = JSON.parse(response as string);
		}
		else
		if(isXml(type!)) {
			r = parse(response as string, "text/xml");
		}
		else
		if(type == "xhtml") {
			r = parse(response as string, "application/xhtml+xml");
		}
		else
		if(type == "html" || type == "htm") {
			r = parse(response as string, "text/html");
		 } else {
			 r = response;
		 }

		return r;
	}

	/**
	 * Get a Blob from Archive by Url
	 * @param  {string} url
	 * @param  {string} [mimeType]
	 * @return {Blob}
	 */
	getBlob(url: string, mimeType?: string): Promise<Blob> | undefined {
		var decodededUrl = window.decodeURIComponent(url.substr(1)); // Remove first slash
		var entry = this.zip.file(decodededUrl);

		if(entry) {
			mimeType = mimeType || mime.lookup(entry.name);
			return entry.async("uint8array").then(function(uint8array: Uint8Array) {
				return new Blob([uint8array as BlobPart], {type : mimeType});
			});
		}
	}

	/**
	 * Get Text from Archive by Url
	 * @param  {string} url
	 * @param  {string} [encoding]
	 * @return {string}
	 */
	getText(url: string, encoding?: string): Promise<string> | undefined {
		var decodededUrl = window.decodeURIComponent(url.substr(1)); // Remove first slash
		var entry = this.zip.file(decodededUrl);

		if(entry) {
			return entry.async("string").then(function(text: string) {
				return text;
			});
		}
	}

	/**
	 * Get a base64 encoded result from Archive by Url
	 * @param  {string} url
	 * @param  {string} [mimeType]
	 * @return {string} base64 encoded
	 */
	getBase64(url: string, mimeType?: string): Promise<string> | undefined {
		var decodededUrl = window.decodeURIComponent(url.substr(1)); // Remove first slash
		var entry = this.zip.file(decodededUrl);

		if(entry) {
			mimeType = mimeType || mime.lookup(entry.name);
			return entry.async("base64").then(function(data: string) {
				return "data:" + mimeType + ";base64," + data;
			});
		}
	}

	/**
	 * Create a Url from an unarchived item
	 * @param  {string} url
	 * @param  {object} [options.base64] use base64 encoding or blob url
	 * @return {Promise} url promise with Url string
	 */
	createUrl(url: string, options?: { base64?: boolean }): Promise<string> {
		var deferred = new defer<string>();
		var _URL = window.URL || window.webkitURL || (window as LegacyURLWindow).mozURL;
		var tempUrl;
		var response: Promise<unknown> | undefined;
		var useBase64 = options && options.base64;

		if(url in this.urlCache) {
			deferred.resolve(this.urlCache[url]);
			return deferred.promise;
		}

		if (useBase64) {
			response = this.getBase64(url);

			if (response) {
				(response as Promise<string>).then(function(this: Archive, tempUrl: string) {

					this.urlCache[url] = tempUrl;
					deferred.resolve(tempUrl);

				}.bind(this));

			}

		} else {

			response = this.getBlob(url);

			if (response) {
				(response as Promise<Blob>).then(function(this: Archive, blob: Blob) {

					tempUrl = _URL.createObjectURL(blob);
					this.urlCache[url] = tempUrl;
					deferred.resolve(tempUrl);

				}.bind(this));

			}
		}


		if (!response) {
			deferred.reject({
				message : "File not found in the epub: " + url,
				stack : new Error().stack
			});
		}

		return deferred.promise;
	}

	/**
	 * Revoke Temp Url for a archive item
	 * @param  {string} url url of the item in the archive
	 */
	revokeUrl(url: string): void {
		var _URL = window.URL || window.webkitURL || (window as LegacyURLWindow).mozURL;
		var fromCache = this.urlCache[url];
		if(fromCache) _URL.revokeObjectURL(fromCache);
	}

	destroy(): void {
		var _URL = window.URL || window.webkitURL || (window as LegacyURLWindow).mozURL;
		for (let fromCache in this.urlCache) {
			_URL.revokeObjectURL(fromCache);
		}
		this.zip = undefined!;
		this.urlCache = {};
	}
}

type LegacyURLWindow = Window & typeof globalThis & { mozURL?: typeof URL };

export default Archive;
