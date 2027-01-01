import {defer, requestAnimationFrame} from "./core";
import type { Defer } from "./core";

/** A function that can be queued; it may return a promise. */
export type QueueFunction = (...args: any[]) => unknown;

export interface QueuedTask {
	task?: QueueFunction;
	args?: ArrayLike<unknown>;
	deferred?: Defer<unknown>;
	promise: PromiseLike<unknown>;
}

/**
 * Queue for handling tasks one at a time
 * @class
 * @param {scope} context what this will resolve to in the tasks
 */
class Queue {
	declare _q: QueuedTask[];
	declare context: unknown;
	declare tick: (this: Window, callback: (time: number) => void) => unknown;
	declare running: boolean | PromiseLike<unknown> | undefined;
	declare paused: boolean;
	declare defered: Defer<void>;

	constructor(context?: unknown){
		this._q = [];
		this.context = context;
		this.tick = requestAnimationFrame as Queue["tick"];
		this.running = false;
		this.paused = false;
	}

	/**
	 * Add an item to the queue
	 * @return {Promise}
	 */
	enqueue<T>(task: (...args: any[]) => PromiseLike<T>, ...args: any[]): Promise<T>;
	// A synchronous return value is not passed through to the promise (see dequeue)
	enqueue(task: QueueFunction, ...args: any[]): Promise<unknown>;
	enqueue<T>(task: Promise<T>): Promise<T>;
	enqueue() {
		var deferred, promise;
		var queued: QueuedTask;
		var task = ([] as unknown[]).shift.call(arguments as unknown as unknown[]) as QueueFunction | PromiseLike<unknown> | undefined;
		var args = arguments;

		// Handle single args without context
		// if(args && !Array.isArray(args)) {
		//   args = [args];
		// }
		if(!task) {
			throw new Error("No Task Provided");
		}

		if(typeof task === "function"){

			deferred = new defer();
			promise = deferred.promise;

			queued = {
				"task" : task,
				"args"     : args,
				//"context"  : context,
				"deferred" : deferred,
				"promise" : promise
			};

		} else {
			// Task is a promise
			queued = {
				"promise" : task
			};

		}

		this._q.push(queued);

		// Wait to start queue flush
		if (this.paused == false && !this.running) {
			// setTimeout(this.flush.bind(this), 0);
			// this.tick.call(window, this.run.bind(this));
			this.run();
		}

		return queued.promise;
	}

	/**
	 * Run one item
	 * @return {Promise}
	 */
	dequeue(): PromiseLike<unknown> | undefined {
		var inwait: QueuedTask, task, result;

		if(this._q.length && !this.paused) {
			inwait = this._q.shift()!;
			task = inwait.task;
			if(task){
				// console.log(task)

				result = task.apply(this.context, inwait.args as unknown[]) as PromiseLike<unknown> | null | undefined;

				if(result && typeof result["then"] === "function") {
					// Task is a function that returns a promise
					return result.then(function(this: Queue){
						inwait.deferred!.resolve.apply(this.context, arguments as unknown as [unknown]);
					}.bind(this), function(this: Queue) {
						inwait.deferred!.reject.apply(this.context, arguments as unknown as [unknown]);
					}.bind(this));
				} else {
					// Task resolves immediately
					// TODO(types): apply() spreads `result` as an argument list, so the promise does not
					// resolve with the task's return value (and a primitive return throws)
					inwait.deferred!.resolve.apply(this.context, result as unknown as [unknown]);
					return inwait.promise;
				}



			} else if(inwait.promise) {
				// Task is a promise
				return inwait.promise;
			}

		} else {
			inwait = new defer() as unknown as QueuedTask;
			// TODO(types): a Defer has no `deferred` property, so this throws a TypeError
			inwait.deferred!.resolve();
			return inwait.promise;
		}

	}

	// Run All Immediately
	dump(): void {
		while(this._q.length) {
			this.dequeue();
		}
	}

	/**
	 * Run all tasks sequentially, at convince
	 * @return {Promise}
	 */
	run(): Promise<void> {

		if(!this.running){
			this.running = true;
			this.defered = new defer<void>();
		}

		this.tick.call(window, () => {

			if(this._q.length) {

				this.dequeue()!
					.then(function(this: Queue){
						this.run();
					}.bind(this));

			} else {
				this.defered.resolve();
				this.running = undefined;
			}

		});

		// Unpause
		if(this.paused == true) {
			this.paused = false;
		}

		return this.defered.promise;
	}

	/**
	 * Flush all, as quickly as possible
	 * @return {Promise}
	 */
	flush(): PromiseLike<unknown> | true | undefined {

		if(this.running){
			return this.running as PromiseLike<unknown> | true;
		}

		if(this._q.length) {
			this.running = this.dequeue()!
				.then(function(this: Queue): unknown {
					this.running = undefined;
					return this.flush();
				}.bind(this));

			return this.running;
		}

	}

	/**
	 * Clear all items in wait
	 */
	clear(): void {
		this._q = [];
	}

	/**
	 * Get the number of tasks in the queue
	 * @return {number} tasks
	 */
	length(): number {
		return this._q.length;
	}

	/**
	 * Pause a running queue
	 */
	pause(): void {
		this.paused = true;
	}

	/**
	 * End the queue
	 */
	stop(): void {
		this._q = [];
		this.running = false;
		this.paused = true;
	}
}


/**
 * Create a new task from a callback
 * @class
 * @private
 * @param {function} task
 * @param {array} args
 * @param {scope} context
 * @return {function} task
 */
class Task {
	constructor(task: QueueFunction, args?: unknown, context?: unknown){

		return function(this: unknown){
			var toApply = (arguments || []) as unknown as unknown[];

			return new Promise( (resolve, reject) => {
				var callback = function(value: unknown, err?: unknown){
					if (!value && err) {
						reject(err);
					} else {
						resolve(value);
					}
				};
				// Add the callback to the arguments list
				toApply.push(callback);

				// Apply all arguments to the functions
				task.apply(context || this, toApply);

			});

		};

	}
}


export default Queue;
export { Task };
