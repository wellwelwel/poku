declare const Deno: {
  version: {
    deno: string;
  };
  permissions: {
    querySync: (descriptor: { name: 'read' | 'write'; path?: string }) => {
      state: 'granted' | 'prompt' | 'denied';
    };
  };
};

declare const Bun: {
  version: string;
};
