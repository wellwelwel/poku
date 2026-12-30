const COMMA_RANK = 44;
const ORDER_AFTER_COMMA =
  './:;<=>?@[\\]^_`{|}~\x7f-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

const isDigit = (character: string): boolean =>
  character >= '0' && character <= '9';

const startsNumber = (character: string): boolean =>
  character >= '1' && character <= '9';

const countDigits = (text: string, start: number): number => {
  let end = start;

  while (end < text.length && isDigit(text[end])) end++;

  return end - start;
};

const rankOf = (character: string): number => {
  const position = ORDER_AFTER_COMMA.indexOf(character);

  return position === -1 ? character.charCodeAt(0) : COMMA_RANK + 1 + position;
};

export const compareNaturally = (left: string, right: string): number => {
  const shortest = Math.min(left.length, right.length);
  let index = 0;
  let isInsideNumber = false;

  while (index < shortest && left[index] === right[index]) {
    isInsideNumber = isInsideNumber
      ? isDigit(left[index])
      : startsNumber(left[index]);
    index++;
  }

  if (index === shortest) return left.length - right.length;

  if (
    isInsideNumber ||
    (startsNumber(left[index]) && startsNumber(right[index]))
  ) {
    const difference = countDigits(left, index) - countDigits(right, index);

    if (difference !== 0) return difference;
  }

  return rankOf(left[index]) - rankOf(right[index]);
};
