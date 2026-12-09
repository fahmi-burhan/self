module.exports = function (api) {
  api.cache(true);
  return {
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
    // Migration Drizzle (.sql) dibundel sebagai string.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
