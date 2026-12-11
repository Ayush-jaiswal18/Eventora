const { createDefaultEsmPreset } = require("ts-jest");

const tsJestPreset = createDefaultEsmPreset();

/** @type {import("jest").Config} **/
module.exports = {
  ...tsJestPreset,
  testEnvironment: "node",
  testTimeout: 15000,
  testPathIgnorePatterns: ["/node_modules/", "/dist/"],
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
  },
};