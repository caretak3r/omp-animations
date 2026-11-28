const CHARS_PER_TOKEN = 4;
const BUCKET_MS = 250;
const RATE_WINDOW_MS = 2_000;
const MAX_HISTORY = 16;
const MIN_TOKENS_FOR_RATE = 8;
const FRESH_OUTPUT_MS = 2_000;

interface Bucket {
	start: number;
	tokens: number;
}

export interface TokenThroughputSnapshot {
	readonly history: readonly number[];
	readonly rate: number | undefined;
	readonly average: number | undefined;
	readonly partial: boolean;
	readonly active: boolean;
}

export class TokenThroughputState {
	#characters = 0;
	#history: Bucket[] = [];
	#bucketStart: number | undefined;
	#bucketTokens = 0;
	#lastDelta: number | undefined;
	#lastObserved: number | undefined;
	#stopped = false;
	#average: number | undefined;
	#partial = false;

	reset(): void {
		this.#clearWindow();
		this.#lastObserved = undefined;
		this.#stopped = false;
		this.#average = undefined;
		this.#partial = false;
	}

	#clearWindow(): void {
		this.#characters = 0;
		this.#history = [];
		this.#bucketStart = undefined;
		this.#bucketTokens = 0;
		this.#lastDelta = undefined;
	}

	noteDelta(characterCount: number, now: number): void {
		if (this.#stopped || !Number.isSafeInteger(characterCount) || characterCount <= 0 || !Number.isFinite(now))
			return;
		this.advance(now);
		if (this.#bucketStart === undefined) this.#bucketStart = now;
		else this.#completeUntil(now);
		const previousTokens = Math.floor(this.#characters / CHARS_PER_TOKEN);
		this.#characters += characterCount;
		this.#bucketTokens += Math.floor(this.#characters / CHARS_PER_TOKEN) - previousTokens;
		this.#lastDelta = now;
	}

	advance(now: number): void {
		if (!Number.isFinite(now)) return;
		if (!this.#stopped && this.#lastObserved !== undefined && now < this.#lastObserved) this.#clearWindow();
		this.#lastObserved = now;
		if (this.#stopped || this.#lastDelta === undefined) return;
		// Silence freezes history; a new delta explicitly advances across the gap.
		this.#completeUntil(Math.min(now, this.#lastDelta + FRESH_OUTPUT_MS));
	}

	#completeUntil(now: number): void {
		if (this.#bucketStart === undefined) return;
		const count = Math.floor((now - this.#bucketStart) / BUCKET_MS);
		if (count <= 0) return;
		if (count > MAX_HISTORY) {
			this.#history = [];
			this.#bucketStart += (count - MAX_HISTORY) * BUCKET_MS;
			this.#bucketTokens = 0;
		}
		for (let i = 0; i < Math.min(count, MAX_HISTORY); i++) {
			if (this.#history.length === MAX_HISTORY) this.#history.shift();
			this.#history.push({ start: this.#bucketStart, tokens: this.#bucketTokens });
			this.#bucketStart += BUCKET_MS;
			this.#bucketTokens = 0;
		}
	}

	finish(now: number, average?: number, partial = false): void {
		this.stop(now);
		this.#average = average !== undefined && Number.isFinite(average) && average > 0 ? average : undefined;
		this.#partial = partial;
	}

	stop(now: number): void {
		this.advance(now);
		this.#stopped = true;
	}

	snapshot(now: number): TokenThroughputSnapshot | undefined {
		if (!Number.isFinite(now) || (this.#lastObserved !== undefined && now < this.#lastObserved)) return undefined;
		if (this.#lastDelta === undefined && this.#average === undefined) return undefined;
		const active = !this.#stopped && this.#lastDelta !== undefined && now - this.#lastDelta <= FRESH_OUTPUT_MS;
		let tokens = 0;
		let buckets = 0;
		if (active) {
			for (const bucket of this.#history) {
				if (bucket.start >= now - RATE_WINDOW_MS && bucket.start + BUCKET_MS <= now) {
					tokens += bucket.tokens;
					buckets++;
				}
			}
		}
		return {
			history: this.#history.map(bucket => (bucket.tokens * 1_000) / BUCKET_MS),
			rate: buckets > 0 && tokens >= MIN_TOKENS_FOR_RATE ? (tokens * 1_000) / (buckets * BUCKET_MS) : undefined,
			average: this.#average,
			partial: this.#partial,
			active,
		};
	}
}
