declare module "path-webpack" {
	interface ParsedPath {
		root: string;
		dir: string;
		base: string;
		ext: string;
		name: string;
	}
	const path: {
		resolve(...paths: string[]): string;
		normalize(path: string): string;
		isAbsolute(path: string): boolean;
		join(...paths: string[]): string;
		relative(from: string, to: string): string;
		dirname(path: string): string;
		basename(path: string, ext?: string): string;
		extname(path: string): string;
		parse(path: string): ParsedPath;
		sep: string;
		delimiter: string;
	};
	export default path;
}
