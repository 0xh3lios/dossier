// Pool revision 1. Amounts are integer counts of an indivisible asset.
export class Pool {
  #locked;
  #free;
  #due;

  constructor({ grossLocked, reserved, free, due }) {
    if (![grossLocked, reserved, free, due].every(x => typeof x === "bigint" && x >= 0n)
        || reserved > grossLocked) throw new RangeError("Invalid pool balances");
    this.#locked = grossLocked - reserved;
    this.#free = free;
    this.#due = due;
  }

  balances() {
    return { locked: this.#locked, free: this.#free, due: this.#due };
  }

  release(amount) {
    if (typeof amount !== "bigint" || amount <= 0n || amount > this.#locked) return false;
    this.#locked -= amount;
    this.#free += amount;
    return true;
  }

  pay(amount) {
    if (typeof amount !== "bigint" || amount <= 0n || amount > this.#free || amount > this.#due) return false;
    this.#free -= amount;
    this.#due -= amount;
    return true;
  }

  contribute(amount) {
    if (typeof amount !== "bigint" || amount <= 0n) return false;
    this.#free += amount;
    return true;
  }
}
