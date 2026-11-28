import { describe, expect, it } from "bun:test";
import { TokenThroughputState } from "../src/signal-extras/token-throughput";

describe("TokenThroughputState", () => {
	it("waits for evidence and preserves fractional tokens across chunk partitions", () => {
		const split = new TokenThroughputState();
		const whole = new TokenThroughputState();
		expect(split.snapshot(0)).toBeUndefined();
		for (let i = 0; i < 100; i++) split.noteDelta(1, 0);
		whole.noteDelta(100, 0);
		split.advance(250);
		whole.advance(250);
		expect(split.snapshot(250)).toEqual(whole.snapshot(250));
		expect(split.snapshot(250)?.history).toEqual([100]);
		expect(split.snapshot(250)?.rate).toBe(100);
	});

	it("measures 100 tok/s and assigns a boundary delta to the next bucket", () => {
		const state = new TokenThroughputState();
		for (let t = 0; t < 2_000; t += 10) state.noteDelta(4, t);
		state.noteDelta(128, 2_000);
		expect(state.snapshot(2_000)?.rate).toBe(100);
		expect(state.snapshot(2_000)?.history).toEqual(Array(8).fill(100));
		state.advance(2_250);
		expect(state.snapshot(2_250)?.rate).toBe(103.5);
		expect(state.snapshot(2_250)?.history.at(-1)).toBe(128);
	});

	it("requires a completed bucket and eight tokens; empty deltas do not extend freshness", () => {
		const state = new TokenThroughputState();
		state.noteDelta(28, 0);
		state.advance(249);
		expect(state.snapshot(249)?.history).toEqual([]);
		state.advance(250);
		expect(state.snapshot(250)?.rate).toBeUndefined();
		state.noteDelta(4, 250);
		state.advance(500);
		expect(state.snapshot(500)?.rate).toBe(16);
		state.noteDelta(0, 2_000);
		state.advance(2_251);
		expect(state.snapshot(2_251)?.active).toBe(false);
		expect(state.snapshot(2_251)?.rate).toBeUndefined();
	});

	it("includes empty completed buckets in elapsed time", () => {
		const state = new TokenThroughputState();
		state.noteDelta(100, 0);
		state.advance(1_000);
		expect(state.snapshot(1_000)?.history).toEqual([100, 0, 0, 0]);
		expect(state.snapshot(1_000)?.rate).toBe(25);
	});

	it("freezes history at the silence cutoff, including after a large clock jump", () => {
		const state = new TokenThroughputState();
		state.noteDelta(100, 0);
		state.advance(2_000);
		const history = state.snapshot(2_000)?.history;
		state.advance(1e12);
		expect(state.snapshot(1e12)?.history).toEqual(history);
		expect(state.snapshot(1e12)?.rate).toBeUndefined();
		state.noteDelta(320, 1e12);
		state.advance(1e12 + 250);
		const resumed = state.snapshot(1e12 + 250)!;
		expect(resumed.history).toHaveLength(16);
		expect(resumed.history.slice(0, -1)).toEqual(Array(15).fill(0));
		expect(resumed.history.at(-1)).toBe(320);
		expect(resumed.rate).toBe(40);
	});

	it("freezes completed and stopped history, rejecting late deltas until reset", () => {
		for (const completed of [false, true]) {
			const state = new TokenThroughputState();
			state.noteDelta(100, 0);
			if (completed) state.finish(250, 250, true);
			else state.stop(250);
			const frozen = state.snapshot(250);
			state.advance(1e12);
			state.noteDelta(4_000, 1e12);
			expect(state.snapshot(1e12)).toEqual(frozen);
			expect(frozen?.active).toBe(false);
			expect(frozen?.rate).toBeUndefined();
			state.reset();
			expect(state.snapshot(1e12)).toBeUndefined();
			state.noteDelta(32, 1e12);
			state.advance(1e12 + 250);
			expect(state.snapshot(1e12 + 250)?.rate).toBe(32);
			expect(state.snapshot(1e12 + 250)?.average).toBeUndefined();
		}
	});

	it("clears the fractional remainder and window on a backward clock step", () => {
		const state = new TokenThroughputState();
		state.noteDelta(3, 1_000);
		state.advance(1_500);
		expect(state.snapshot(500)).toBeUndefined();
		state.noteDelta(1, 500);
		state.advance(750);
		expect(state.snapshot(750)?.history).toEqual([0]);
		state.noteDelta(31, 750);
		state.advance(1_000);
		expect(state.snapshot(1_000)?.history).toEqual([0, 32]);
	});

	it("bounds sustained-stream history to sixteen buckets", () => {
		const state = new TokenThroughputState();
		for (let i = 0; i < 100; i++) state.noteDelta(32, i * 250);
		state.advance(25_000);
		expect(state.snapshot(25_000)?.history).toEqual(Array(16).fill(32));
		expect(state.snapshot(25_000)?.rate).toBe(32);
	});

	it("allows provider-only completion but rejects invalid averages", () => {
		const state = new TokenThroughputState();
		for (const average of [undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
			state.reset();
			state.finish(0, average);
			expect(state.snapshot(0)).toBeUndefined();
		}
		state.reset();
		state.finish(0, 250);
		expect(state.snapshot(0)).toEqual({ history: [], rate: undefined, average: 250, partial: false, active: false });
	});
});
