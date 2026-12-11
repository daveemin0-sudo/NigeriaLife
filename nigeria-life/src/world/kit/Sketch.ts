/**
 * While a place is only being sketched (its walls, door and card worked out, nothing drawn), the
 * helpers that make costly drawn things (parked cars, lit signs) make nothing. Set and cleared
 * around one synchronous sketch by whoever sketches (see Roadside).
 */
export const sketch = { on: false };
