# Printed values

- An error thrown while printing what `toJSON()` returns is ignored on purpose, and the object itself is printed instead, so a failed assertion keeps its comparison whenever that object can be printed. Only the error about a serializer that does not return a string always goes through.
- After such an error, the objects that were being printed can stay marked as circular, on purpose. Releasing all of them makes nested objects print again at every level, and a failed assertion can hang.
- In one print, the `toJSON()` of an object is no longer called after it, or the printing of what it returns, fails 10 times, because nested objects would double the calls at each level. Stopping sooner is refused: a later call can show what an earlier one did not, and two different values could look the same.
- What a value overrides is printed as overridden, on purpose: `toISOString()` of a `Date`, `length` of a `Buffer`, `size` and the iterator of a `Set` or a `Map`, `href` of a `URL`, and `byteLength` of an `ArrayBuffer` or a `DataView`. A typed array with its own `length` of 0 is printed as empty.
