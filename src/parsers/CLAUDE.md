# Printed values

- An error thrown while printing what `toJSON()` returns is ignored on purpose, and the object itself is printed instead, so a failed assertion keeps its comparison whenever that object can be printed. Only the error about a serializer that does not return a string always goes through.
- After such an error, the objects that were being printed can stay marked as circular, on purpose. Releasing all of them makes nested objects print again at every level, and a failed assertion can hang.
