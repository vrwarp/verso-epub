import {extend, defer, requestAnimationFrame, prefixed} from "../../utils/core";
import { EVENTS, DOM_EVENTS } from "../../utils/constants";
import EventEmitter from "event-emitter";
import type Contents from "../../contents";
import type Layout from "../../layout";
import type DefaultViewManager from "../default";
import type { SnapOptions, View } from "../types";
import type { EventEmitterMethods } from "../../utils/types";

declare const DocumentTouch: { new (): unknown };

interface Snap extends EventEmitterMethods {}

// easing equations from https://github.com/danro/easing-js/blob/master/easing.js
const PI_D2 = (Math.PI / 2);
const EASING_EQUATIONS = {
		easeOutSine: function (pos: number) {
				return Math.sin(pos * PI_D2);
		},
		easeInOutSine: function (pos: number) {
				return (-0.5 * (Math.cos(Math.PI * pos) - 1));
		},
		easeInOutQuint: function (pos: number) {
				if ((pos /= 0.5) < 1) {
						return 0.5 * Math.pow(pos, 5);
				}
				return 0.5 * (Math.pow((pos - 2), 5) + 2);
		},
		easeInCubic: function(pos: number) {
			return Math.pow(pos, 3);
  	}
};

class Snap {
	declare settings: Required<SnapOptions>;
	declare manager: DefaultViewManager;
	declare layout: Layout;
	declare fullsize: boolean | undefined;
	declare element: HTMLElement;
	declare scroller: HTMLElement | Window;
	declare isVertical: boolean;
	declare touchCanceler: boolean;
	declare resizeCanceler: boolean;
	declare snapping: boolean;
	declare scrollLeft: number;
	declare scrollTop: number;
	declare startTouchX: number | undefined;
	declare startTouchY: number | undefined;
	declare startTime: number | undefined;
	declare endTouchX: number | undefined;
	declare endTouchY: number | undefined;
	declare endTime: number | undefined;
	declare _onResize: (e?: Event) => void;
	declare _onScroll: (e?: Event) => void;
	declare _onTouchStart: (e: TouchEvent) => void;
	declare _onTouchMove: (e: TouchEvent) => void;
	declare _onTouchEnd: (e?: TouchEvent) => void;
	declare _afterDisplayed: (view: View) => void;

	constructor(manager: DefaultViewManager, options?: SnapOptions | false) {

		this.settings = extend({
			duration: 80,
			minVelocity: 0.2,
			minDistance: 10,
			easing: EASING_EQUATIONS['easeInCubic']
		}, options || {}) as Required<SnapOptions>;

		// The result replaces the method of the same name: from here on it is a boolean
		(this as unknown as { supportsTouch: boolean }).supportsTouch = this.supportsTouch();

		if (this.supportsTouch as unknown as boolean) {
			this.setup(manager);
		}
	}

	setup(manager: DefaultViewManager) {
		this.manager = manager;

		this.layout = this.manager.layout;

		this.fullsize = this.manager.settings.fullsize;
		if (this.fullsize) {
			this.element = this.manager.stage.element;
			this.scroller = window;
			this.disableScroll();
		} else {
			this.element = this.manager.stage.container;
			this.scroller = this.element;
			(this.element.style as CSSStyleDeclaration & { WebkitOverflowScrolling?: string })["WebkitOverflowScrolling"] = "touch";
		}

		// this.overflow = this.manager.overflow;

		// set lookahead offset to page width
		this.manager.settings.offset = this.layout.width;
		this.manager.settings.afterScrolledTimeout = this.settings.duration * 2;

		this.isVertical = this.manager.settings.axis === "vertical";

		// disable snapping if not paginated or axis in not horizontal
		if (!this.manager.isPaginated || this.isVertical) {
			return;
		}

		this.touchCanceler = false;
		this.resizeCanceler = false;
		this.snapping = false;


		this.scrollLeft;
		this.scrollTop;

		this.startTouchX = undefined;
		this.startTouchY = undefined;
		this.startTime = undefined;
		this.endTouchX = undefined;
		this.endTouchY = undefined;
		this.endTime = undefined;

		this.addListeners();
	}

	supportsTouch() {
		if (('ontouchstart' in window) || (window as Window & { DocumentTouch?: unknown }).DocumentTouch && document instanceof DocumentTouch) {
			return true;
		}

		return false;
	}

	disableScroll() {
		this.element.style.overflow = "hidden";
	}

	enableScroll() {
		this.element.style.overflow = "";
	}

	addListeners() {
		this._onResize = this.onResize.bind(this);
		window.addEventListener('resize', this._onResize);

		this._onScroll = this.onScroll.bind(this);
		this.scroller.addEventListener('scroll', this._onScroll);

		this._onTouchStart = this.onTouchStart.bind(this);
		this.scroller.addEventListener('touchstart', this._onTouchStart as EventListener, { passive: true });
		this.on('touchstart', this._onTouchStart);

		this._onTouchMove = this.onTouchMove.bind(this);
		this.scroller.addEventListener('touchmove', this._onTouchMove as EventListener, { passive: true });
		this.on('touchmove', this._onTouchMove);

		this._onTouchEnd = this.onTouchEnd.bind(this);
		this.scroller.addEventListener('touchend', this._onTouchEnd as EventListener, { passive: true });
		this.on('touchend', this._onTouchEnd);

		this._afterDisplayed = this.afterDisplayed.bind(this);
		this.manager.on(EVENTS.MANAGERS.ADDED, this._afterDisplayed);
	}

	removeListeners() {
		window.removeEventListener('resize', this._onResize);
		this._onResize = undefined!;

		this.scroller.removeEventListener('scroll', this._onScroll);
		this._onScroll = undefined!;

		this.scroller.removeEventListener('touchstart', this._onTouchStart as EventListener, { passive: true } as EventListenerOptions);
		this.off('touchstart', this._onTouchStart);
		this._onTouchStart = undefined!;

		this.scroller.removeEventListener('touchmove', this._onTouchMove as EventListener, { passive: true } as EventListenerOptions);
		this.off('touchmove', this._onTouchMove);
		this._onTouchMove = undefined!;

		this.scroller.removeEventListener('touchend', this._onTouchEnd as EventListener, { passive: true } as EventListenerOptions);
		this.off('touchend', this._onTouchEnd);
		this._onTouchEnd = undefined!;

		this.manager.off(EVENTS.MANAGERS.ADDED, this._afterDisplayed);
		this._afterDisplayed = undefined!;
	}

	afterDisplayed(view: View) {
		let contents = view.contents;
		["touchstart", "touchmove", "touchend"].forEach((e) => {
			contents.on(e, (ev: Event) => this.triggerViewEvent(ev, contents));
		});
	}

	triggerViewEvent(e: Event, contents: Contents){
		this.emit(e.type, e, contents);
	}

	onScroll(e?: Event) {
		this.scrollLeft = this.fullsize ? window.scrollX : (this.scroller as HTMLElement).scrollLeft;
		this.scrollTop = this.fullsize ? window.scrollY : (this.scroller as HTMLElement).scrollTop;
	}

	onResize(e?: Event) {
		this.resizeCanceler = true;
	}

	onTouchStart(e: TouchEvent) {
		let { screenX, screenY } = e.touches[0];

		if (this.fullsize) {
			this.enableScroll();
		}

		this.touchCanceler = true;

		if (!this.startTouchX) {
			this.startTouchX = screenX;
			this.startTouchY = screenY;
			this.startTime = this.now();
		}

		this.endTouchX = screenX;
		this.endTouchY = screenY;
		this.endTime = this.now();
	}

	onTouchMove(e: TouchEvent) {
		let { screenX, screenY } = e.touches[0];
		let deltaY = Math.abs(screenY - this.endTouchY!);

		this.touchCanceler = true;


		if (!this.fullsize && deltaY < 10) {
			this.element.scrollLeft -= screenX - this.endTouchX!;
		}

		this.endTouchX = screenX;
		this.endTouchY = screenY;
		this.endTime = this.now();
	}

	onTouchEnd(e?: TouchEvent) {
		if (this.fullsize) {
			this.disableScroll();
		}

		this.touchCanceler = false;

		let swipped = this.wasSwiped();

		if (swipped !== 0) {
			this.snap(swipped);
		} else {
			this.snap();
		}

		this.startTouchX = undefined;
		this.startTouchY = undefined;
		this.startTime = undefined;
		this.endTouchX = undefined;
		this.endTouchY = undefined;
		this.endTime = undefined;
	}

	wasSwiped() {
		let snapWidth = this.layout.pageWidth * this.layout.divisor;
		let distance = (this.endTouchX! - this.startTouchX!);
		let absolute = Math.abs(distance);
		let time = this.endTime! - this.startTime!;
		let velocity = (distance / time);
		let minVelocity = this.settings.minVelocity;

		if (absolute <= this.settings.minDistance || absolute >= snapWidth) {
			return 0;
		}

		if (velocity > minVelocity) {
			// previous
			return -1;
		} else if (velocity < -minVelocity) {
			// next
			return 1;
		}
	}

	needsSnap() {
		let left = this.scrollLeft;
		let snapWidth = this.layout.pageWidth * this.layout.divisor;
		return (left % snapWidth) !== 0;
	}

	snap(howMany=0) {
		let left = this.scrollLeft;
		let snapWidth = this.layout.pageWidth * this.layout.divisor;
		let snapTo = Math.round(left / snapWidth) * snapWidth;

		if (howMany) {
			snapTo += (howMany * snapWidth);
		}

		return this.smoothScrollTo(snapTo);
	}

	smoothScrollTo(destination: number) {
		const deferred = new defer<void>();
		const start = this.scrollLeft;
		const startTime = this.now();

		const duration = this.settings.duration;
		const easing = this.settings.easing;

		this.snapping = true;

		// add animation loop
		function tick(this: Snap) {
			const now = this.now();
			const time = Math.min(1, ((now - startTime) / duration));
			const timeFunction = easing(time);


			if (this.touchCanceler || this.resizeCanceler) {
				this.resizeCanceler = false;
				this.snapping = false;
				deferred.resolve();
				return;
			}

			if (time < 1) {
					window.requestAnimationFrame(tick.bind(this));
					this.scrollTo(start + ((destination - start) * time), 0);
			} else {
					this.scrollTo(destination, 0);
					this.snapping = false;
					deferred.resolve();
			}
		}

		tick.call(this);

		return deferred.promise;
	}

	scrollTo(left=0, top=0) {
		if (this.fullsize) {
			window.scroll(left, top);
		} else {
			(this.scroller as HTMLElement).scrollLeft = left;
			(this.scroller as HTMLElement).scrollTop = top;
		}
	}

	now() {
		return ('now' in window.performance) ? performance.now() : new Date().getTime();
	}

	destroy() {
		if (!this.scroller) {
			return;
		}

		if (this.fullsize) {
			this.enableScroll();
		}

		this.removeListeners();

		this.scroller = undefined!;
	}
}

EventEmitter(Snap.prototype);

export default Snap;
