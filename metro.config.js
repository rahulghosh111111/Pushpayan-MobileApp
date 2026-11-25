// Metro (the app's bundler) settings.
// website/ is the linked website repo (git submodule): the backend and the Next.js
// site. It is not part of the app, so Metro must not scan or bundle it.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Matches any file under <this project>/website/ on Windows, macOS and Linux
const websiteDir = path.join(__dirname, 'website').replace(/[\\/]/g, '[\\\\/]');
const ignoreWebsite = new RegExp(`^${websiteDir.replace(/[.*+?^${}()|]/g, '\\$&')}[\\\\/].*`);

const existing = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
  ignoreWebsite,
];

module.exports = config;
