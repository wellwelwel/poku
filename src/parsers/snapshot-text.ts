const ESCAPED = /\\./g;
const READABLE: Record<string, string> = {
  '\\n': '\n',
  '\\t': '\t',
  '\\"': '"',
};

export const printLines = (text: string): string =>
  JSON.stringify(text).replace(
    ESCAPED,
    (escaped) => READABLE[escaped] ?? escaped
  );
